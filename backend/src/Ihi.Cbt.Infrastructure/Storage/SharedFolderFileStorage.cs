using System.Security.Cryptography;
using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Assets;
using Microsoft.Extensions.Options;

namespace Ihi.Cbt.Infrastructure.Storage;

/// <summary>
/// Stores files on a Windows shared folder (UNC path) or any local directory.
/// Files get a random name so uploads never overwrite each other, and every
/// path is resolved under the configured root to block path traversal.
/// </summary>
internal sealed class SharedFolderFileStorage(IOptions<StorageOptions> options) : IFileStorage
{
    private const int CopyBufferSize = 81920;

    private string Root { get; } = Path.GetFullPath(options.Value.RootPath);

    public async Task<StoredFile> SaveAsync(Stream content, string relativeDirectory, string fileExtension, CancellationToken cancellationToken)
    {
        var extension = fileExtension.StartsWith('.') ? fileExtension.ToLowerInvariant() : "." + fileExtension.ToLowerInvariant();
        var relativePath = $"{relativeDirectory.Trim('/')}/{Guid.NewGuid():N}{extension}";
        var physicalPath = GetPhysicalPath(relativePath);

        Directory.CreateDirectory(Path.GetDirectoryName(physicalPath)!);

        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        long size = 0;

        try
        {
            await using var target = new FileStream(physicalPath, FileMode.CreateNew, FileAccess.Write, FileShare.None, CopyBufferSize, useAsync: true);
            var buffer = new byte[CopyBufferSize];
            int read;
            while ((read = await content.ReadAsync(buffer, cancellationToken)) > 0)
            {
                hash.AppendData(buffer, 0, read);
                await target.WriteAsync(buffer.AsMemory(0, read), cancellationToken);
                size += read;
            }
        }
        catch
        {
            // Never leave half-written files behind.
            File.Delete(physicalPath);
            throw;
        }

        return new StoredFile(relativePath, size, Convert.ToHexStringLower(hash.GetHashAndReset()));
    }

    public string GetPhysicalPath(string relativePath)
    {
        var combined = Path.GetFullPath(Path.Combine(Root, relativePath.Replace('/', Path.DirectorySeparatorChar)));
        var rootWithSeparator = Root.EndsWith(Path.DirectorySeparatorChar) ? Root : Root + Path.DirectorySeparatorChar;

        if (!combined.StartsWith(rootWithSeparator, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException($"The path '{relativePath}' resolves outside the storage root.");
        }

        return combined;
    }

    public bool Exists(string relativePath) => File.Exists(GetPhysicalPath(relativePath));

    public void Delete(string relativePath)
    {
        var path = GetPhysicalPath(relativePath);
        if (File.Exists(path))
        {
            File.Delete(path);
        }
    }
}
