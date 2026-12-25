using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Domain.Entities;
using Ihi.Cbt.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ihi.Cbt.Application.Assets;

/// <summary>Uploads files to the shared folder and serves them back with access checks.</summary>
public sealed class AssetService(
    ICbtDbContext db,
    IFileStorage storage,
    ICurrentUser currentUser,
    IOptions<StorageOptions> options,
    ILogger<AssetService> logger)
{
    private const int HeaderLength = 16;

    /// <summary>
    /// Validates and stores a file for a training. The asset row is added to the
    /// context but not saved: the caller saves it together with whatever links
    /// to it (a step, the training model, ...).
    /// </summary>
    public async Task<Asset> StageUploadAsync(int trainingId, AssetKind kind, UploadedFile file, CancellationToken cancellationToken)
    {
        EnsureMayUpload(kind);

        if (!await db.Trainings.AnyAsync(t => t.Id == trainingId, cancellationToken))
        {
            throw new NotFoundException("Training", trainingId);
        }

        ValidateSize(kind, file.Length);
        var contentType = await ValidateContentAsync(kind, file, cancellationToken);

        var directory = $"trainings/{trainingId}/{kind.ToString().ToLowerInvariant()}s";
        var stored = await storage.SaveAsync(file.Content, directory, Path.GetExtension(file.FileName), cancellationToken);

        logger.LogInformation("Stored {Kind} '{FileName}' ({Size} bytes) for training {TrainingId} at {Path}",
            kind, file.FileName, stored.SizeBytes, trainingId, stored.RelativePath);

        var asset = new Asset
        {
            TrainingId = trainingId,
            Kind = kind,
            OriginalFileName = Path.GetFileName(file.FileName),
            StoragePath = stored.RelativePath,
            ContentType = contentType,
            SizeBytes = stored.SizeBytes,
            ChecksumSha256 = stored.ChecksumSha256,
        };
        db.Assets.Add(asset);
        return asset;
    }

    /// <summary>Uploads a file and saves the asset row immediately (used by the editor before saving a step).</summary>
    public async Task<AssetDto> UploadAsync(int trainingId, AssetKind kind, UploadedFile file, CancellationToken cancellationToken)
    {
        var asset = await StageUploadAsync(trainingId, kind, file, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return AssetDto.From(asset);
    }

    /// <summary>Resolves an asset for download, enforcing the same visibility rules as the training itself.</summary>
    public async Task<AssetDownload> GetDownloadAsync(int assetId, CancellationToken cancellationToken)
    {
        var asset = await db.Assets.AsNoTracking().FirstOrDefaultAsync(a => a.Id == assetId, cancellationToken)
                    ?? throw new NotFoundException("Asset", assetId);

        if (!currentUser.IsAdmin)
        {
            var visible = await db.Trainings.AnyAsync(
                t => t.Id == asset.TrainingId && t.IsEnabled && t.IsPublished, cancellationToken);
            if (!visible)
            {
                throw new NotFoundException("Asset", assetId);
            }
        }

        if (!storage.Exists(asset.StoragePath))
        {
            logger.LogError("Asset {AssetId} is registered but missing from storage at {Path}", asset.Id, asset.StoragePath);
            throw new NotFoundException("Asset file", assetId);
        }

        return new AssetDownload(storage.GetPhysicalPath(asset.StoragePath), asset.ContentType, asset.OriginalFileName, asset.ChecksumSha256);
    }

    private void EnsureMayUpload(AssetKind kind)
    {
        var allowed = kind == AssetKind.Document ? currentUser.CanEditContent : currentUser.IsAdmin;
        if (!allowed)
        {
            throw new ForbiddenException();
        }
    }

    private void ValidateSize(AssetKind kind, long length)
    {
        var limitMb = kind switch
        {
            AssetKind.Model => options.Value.MaxModelSizeMb,
            AssetKind.Image => options.Value.MaxImageSizeMb,
            _ => options.Value.MaxDocumentSizeMb,
        };

        if (length <= 0)
        {
            throw new RequestValidationException("file", "The file is empty.");
        }

        if (length > limitMb * 1024L * 1024L)
        {
            throw new RequestValidationException("file", $"The file exceeds the {limitMb} MB limit.");
        }
    }

    private static async Task<string> ValidateContentAsync(AssetKind kind, UploadedFile file, CancellationToken cancellationToken)
    {
        if (!file.Content.CanSeek)
        {
            throw new InvalidOperationException("Uploaded file streams must be seekable.");
        }

        var header = new byte[HeaderLength];
        var read = await file.Content.ReadAtLeastAsync(header, HeaderLength, throwOnEndOfStream: false, cancellationToken);
        file.Content.Position = 0;

        var error = FileTypePolicy.Validate(kind, file.FileName, header.AsSpan(0, read), out var contentType);
        return error is null ? contentType : throw new RequestValidationException("file", error);
    }
}
