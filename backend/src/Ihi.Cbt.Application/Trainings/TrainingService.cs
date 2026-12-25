using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Assets;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Domain.Entities;
using Ihi.Cbt.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Ihi.Cbt.Application.Trainings;

/// <summary>Training library and training header use cases.</summary>
public sealed class TrainingService(
    ICbtDbContext db,
    ICurrentUser currentUser,
    ITrainingWorkflow workflow,
    TrainingContentWriter contentWriter,
    AssetService assets)
{
    /// <summary>
    /// Lists the trainings the current user may open. Administrators see every
    /// training; everyone else only sees enabled, published ones.
    /// </summary>
    public async Task<IReadOnlyList<TrainingSummaryDto>> ListAsync(string? search, CancellationToken cancellationToken)
    {
        var query = db.TrainingSummaries.AsNoTracking();

        if (!currentUser.IsAdmin)
        {
            query = query.Where(t => t.IsEnabled && t.IsPublished);
        }

        // Every word of the search must appear in the title (same behaviour as the prototype).
        foreach (var word in SplitWords(search))
        {
            var upper = word.ToUpperInvariant();
            query = query.Where(t => t.Title.ToUpper().Contains(upper));
        }

        var rows = await query.OrderBy(t => t.Title).ToListAsync(cancellationToken);
        return rows.Select(r => r.ToDto()).ToList();
    }

    /// <summary>Loads a training with its steps. Disabled steps are only returned to administrators.</summary>
    public async Task<TrainingDetailDto> GetAsync(int trainingId, CancellationToken cancellationToken)
    {
        var training = await db.Trainings
            .AsNoTracking()
            .Include(t => t.Engine)
            .Include(t => t.ModelAsset)
            .FirstOrDefaultAsync(t => t.Id == trainingId, cancellationToken);

        if (training is null || (!currentUser.IsAdmin && !training.IsVisibleToLearners))
        {
            throw new NotFoundException("Training", trainingId);
        }

        var stepQuery = db.TrainingSteps
            .AsNoTracking()
            .Include(s => s.ModelAsset)
            .Include(s => s.Attachments).ThenInclude(a => a.Asset)
            .Where(s => s.TrainingId == trainingId);

        if (!currentUser.IsAdmin)
        {
            stepQuery = stepQuery.Where(s => s.IsEnabled);
        }

        var steps = await stepQuery.AsSplitQuery().ToListAsync(cancellationToken);
        return training.ToDetailDto(steps);
    }

    /// <summary>Creates an unpublished training at version 1.</summary>
    public async Task<TrainingDetailDto> CreateAsync(CreateTrainingRequest request, CancellationToken cancellationToken)
    {
        RequireAdmin();
        var title = request.Title.Trim();
        await ValidateHeaderAsync(request.EngineId, title, excludeTrainingId: null, cancellationToken);

        var training = new Training
        {
            EngineId = request.EngineId,
            Title = title,
            Description = Normalize(request.Description),
            VersionNo = 1,
            IsEnabled = true,
            IsPublished = false,
        };
        db.Trainings.Add(training);
        await db.SaveChangesAsync(cancellationToken);

        return await GetAsync(training.Id, cancellationToken);
    }

    /// <summary>Updates title, description and engine. Starts a new content version.</summary>
    public async Task<VersionResult> UpdateAsync(int trainingId, UpdateTrainingRequest request, CancellationToken cancellationToken)
    {
        RequireEditor();
        var training = await FindEditableAsync(trainingId, cancellationToken);
        var title = request.Title.Trim();
        await ValidateHeaderAsync(request.EngineId, title, trainingId, cancellationToken);

        training.EngineId = request.EngineId;
        training.Title = title;
        training.Description = Normalize(request.Description);

        var version = await contentWriter.SaveAsync(trainingId, "Training details updated", cancellationToken);
        return new VersionResult(version);
    }

    /// <summary>Enables or disables a training for learners.</summary>
    public async Task SetAvailabilityAsync(int trainingId, bool isEnabled, CancellationToken cancellationToken)
    {
        RequireAdmin();
        var training = await db.Trainings.FirstOrDefaultAsync(t => t.Id == trainingId, cancellationToken)
                       ?? throw new NotFoundException("Training", trainingId);

        training.IsEnabled = isEnabled;
        await db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>Publishes the training. The rules live in ITrainingWorkflow.</summary>
    public async Task<VersionResult> PublishAsync(int trainingId, CancellationToken cancellationToken)
    {
        RequireAdmin();
        await using var transaction = await db.BeginTransactionAsync(cancellationToken);
        var version = await workflow.PublishAsync(trainingId, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return new VersionResult(version);
    }

    /// <summary>Uploads the main GLB model of the training.</summary>
    public async Task<VersionResult> ReplaceModelAsync(int trainingId, UploadedFile file, CancellationToken cancellationToken)
    {
        RequireAdmin();
        var training = await FindEditableAsync(trainingId, cancellationToken);

        var asset = await assets.StageUploadAsync(trainingId, AssetKind.Model, file, cancellationToken);
        training.ModelAsset = asset;

        var version = await contentWriter.SaveAsync(trainingId, $"3D model replaced ({asset.OriginalFileName})", cancellationToken);
        return new VersionResult(version);
    }

    /// <summary>Uploads the image shown on the training card.</summary>
    public async Task<AssetDto> ReplaceThumbnailAsync(int trainingId, UploadedFile file, CancellationToken cancellationToken)
    {
        RequireAdmin();
        var training = await FindEditableAsync(trainingId, cancellationToken);

        var asset = await assets.StageUploadAsync(trainingId, AssetKind.Image, file, cancellationToken);
        training.ThumbnailAsset = asset;
        await db.SaveChangesAsync(cancellationToken);

        return AssetDto.From(asset);
    }

    private async Task<Training> FindEditableAsync(int trainingId, CancellationToken cancellationToken)
    {
        var training = await db.Trainings.FirstOrDefaultAsync(t => t.Id == trainingId, cancellationToken);

        // Managers work on what learners see; hidden trainings are an administrator concern.
        if (training is null || (!currentUser.IsAdmin && !training.IsVisibleToLearners))
        {
            throw new NotFoundException("Training", trainingId);
        }

        return training;
    }

    private async Task ValidateHeaderAsync(int engineId, string title, int? excludeTrainingId, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(title))
        {
            throw new RequestValidationException("title", "Enter a training title.");
        }

        var engine = await db.Engines.AsNoTracking().FirstOrDefaultAsync(e => e.Id == engineId, cancellationToken);
        if (engine is null)
        {
            throw new RequestValidationException("engineId", "Select an engine model.");
        }

        var upperTitle = title.ToUpperInvariant();
        var duplicate = await db.Trainings.AnyAsync(
            t => t.EngineId == engineId && t.Title.ToUpper() == upperTitle && t.Id != excludeTrainingId,
            cancellationToken);

        if (duplicate)
        {
            throw new ConflictException("A training with this title already exists for the selected engine.");
        }
    }

    private void RequireAdmin()
    {
        if (!currentUser.IsAdmin)
        {
            throw new ForbiddenException();
        }
    }

    private void RequireEditor()
    {
        if (!currentUser.CanEditContent)
        {
            throw new ForbiddenException();
        }
    }

    private static string? Normalize(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    private static IEnumerable<string> SplitWords(string? search) =>
        (search ?? string.Empty).Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}
