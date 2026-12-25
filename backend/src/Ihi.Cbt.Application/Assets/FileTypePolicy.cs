using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Application.Assets;

/// <summary>
/// Decides which files may be uploaded for each <see cref="AssetKind"/>.
/// The extension must be on the allow-list and the leading bytes must match
/// the expected file signature, so a renamed executable is rejected.
/// The content type is derived here and never taken from the client.
/// </summary>
public static class FileTypePolicy
{
    private sealed record FileType(string ContentType, params byte[][] Signatures);

    private static readonly byte[] Pdf = "%PDF"u8.ToArray();
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF];
    private static readonly byte[] Gif = "GIF8"u8.ToArray();
    private static readonly byte[] Riff = "RIFF"u8.ToArray();
    private static readonly byte[] Zip = [0x50, 0x4B, 0x03, 0x04];
    private static readonly byte[] OleCompound = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
    private static readonly byte[] Glb = "glTF"u8.ToArray();

    private static readonly Dictionary<string, FileType> Images = new(StringComparer.OrdinalIgnoreCase)
    {
        [".png"] = new("image/png", Png),
        [".jpg"] = new("image/jpeg", Jpeg),
        [".jpeg"] = new("image/jpeg", Jpeg),
        [".gif"] = new("image/gif", Gif),
        [".webp"] = new("image/webp", Riff),
    };

    private static readonly Dictionary<string, FileType> Documents = new(StringComparer.OrdinalIgnoreCase)
    {
        [".pdf"] = new("application/pdf", Pdf),
        [".doc"] = new("application/msword", OleCompound),
        [".docx"] = new("application/vnd.openxmlformats-officedocument.wordprocessingml.document", Zip),
    };

    private static readonly Dictionary<string, FileType> Models = new(StringComparer.OrdinalIgnoreCase)
    {
        [".glb"] = new("model/gltf-binary", Glb),
    };

    /// <summary>File extensions accepted for the given kind, for error messages and the UI.</summary>
    public static IReadOnlyCollection<string> AllowedExtensions(AssetKind kind) => Lookup(kind).Keys;

    /// <summary>
    /// Validates a file and returns its content type.
    /// </summary>
    /// <param name="kind">Target asset kind.</param>
    /// <param name="fileName">Original file name (only the extension is used).</param>
    /// <param name="header">The first bytes of the file (16 are enough).</param>
    /// <param name="contentType">Content type to store and serve the file with.</param>
    /// <returns>An error message, or null when the file is acceptable.</returns>
    public static string? Validate(AssetKind kind, string fileName, ReadOnlySpan<byte> header, out string contentType)
    {
        contentType = string.Empty;
        var extension = Path.GetExtension(fileName);
        var table = Lookup(kind);

        if (string.IsNullOrEmpty(extension) || !table.TryGetValue(extension, out var type))
        {
            return $"Only {string.Join(", ", table.Keys)} files are accepted.";
        }

        var signatureMatches = false;
        foreach (var signature in type.Signatures)
        {
            if (header.StartsWith(signature))
            {
                signatureMatches = true;
                break;
            }
        }

        if (!signatureMatches)
        {
            return $"The file content does not look like a valid {extension} file.";
        }

        contentType = type.ContentType;
        return null;
    }

    private static Dictionary<string, FileType> Lookup(AssetKind kind) => kind switch
    {
        AssetKind.Model => Models,
        AssetKind.Image => Images,
        // Documents may also be images (scanned pages, drawings).
        AssetKind.Document => DocumentsAndImages.Value,
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, null),
    };

    private static readonly Lazy<Dictionary<string, FileType>> DocumentsAndImages = new(() =>
        Documents.Concat(Images).ToDictionary(x => x.Key, x => x.Value, StringComparer.OrdinalIgnoreCase));
}
