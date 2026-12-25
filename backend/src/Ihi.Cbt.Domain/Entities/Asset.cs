using Ihi.Cbt.Domain.Common;
using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Domain.Entities;

/// <summary>
/// Metadata of a file stored on the Windows shared folder. The bytes never go
/// into the database; <see cref="StoragePath"/> is relative to the storage root.
/// </summary>
public class Asset : AuditableEntity
{
    public int Id { get; set; }

    public int TrainingId { get; set; }

    public AssetKind Kind { get; set; }

    public string OriginalFileName { get; set; } = string.Empty;

    public string StoragePath { get; set; } = string.Empty;

    public string ContentType { get; set; } = string.Empty;

    public long SizeBytes { get; set; }

    public string ChecksumSha256 { get; set; } = string.Empty;
}
