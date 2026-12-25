namespace Ihi.Cbt.Application.Abstractions;

/// <summary>Result of writing a file to storage.</summary>
/// <param name="RelativePath">Path relative to the storage root, using forward slashes.</param>
/// <param name="SizeBytes">Number of bytes written.</param>
/// <param name="ChecksumSha256">Lower-case hex SHA-256 of the content.</param>
public sealed record StoredFile(string RelativePath, long SizeBytes, string ChecksumSha256);

/// <summary>Binary storage for models and documents (a Windows shared folder in production).</summary>
public interface IFileStorage
{
    /// <summary>Writes <paramref name="content"/> under <paramref name="relativeDirectory"/> using a generated file name.</summary>
    Task<StoredFile> SaveAsync(Stream content, string relativeDirectory, string fileExtension, CancellationToken cancellationToken);

    /// <summary>Resolves a stored relative path to a physical path, guarding against path traversal.</summary>
    string GetPhysicalPath(string relativePath);

    bool Exists(string relativePath);

    void Delete(string relativePath);
}
