using Ihi.Cbt.Domain.Entities;
using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Application.Assets;

/// <summary>A file received from the client, independent of ASP.NET Core types.</summary>
/// <param name="Content">Readable, seekable stream with the file bytes.</param>
/// <param name="FileName">Original file name.</param>
/// <param name="Length">Length in bytes as reported by the client.</param>
public sealed record UploadedFile(Stream Content, string FileName, long Length);

/// <summary>Asset metadata returned to the client.</summary>
public sealed record AssetDto(int Id, AssetKind Kind, string FileName, string ContentType, long SizeBytes)
{
    public static AssetDto From(Asset asset) =>
        new(asset.Id, asset.Kind, asset.OriginalFileName, asset.ContentType, asset.SizeBytes);
}

/// <summary>Everything the API needs to stream an asset back to the client.</summary>
public sealed record AssetDownload(string PhysicalPath, string ContentType, string FileName, string ChecksumSha256);
