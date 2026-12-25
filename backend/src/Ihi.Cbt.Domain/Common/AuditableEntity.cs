namespace Ihi.Cbt.Domain.Common;

/// <summary>
/// Base class for tables that carry the standard CREATED_* / UPDATED_* audit columns.
/// The values are stamped automatically by the DbContext when changes are saved.
/// </summary>
public abstract class AuditableEntity
{
    public DateTime CreatedAt { get; set; }

    public string CreatedBy { get; set; } = string.Empty;

    public DateTime? UpdatedAt { get; set; }

    public string? UpdatedBy { get; set; }
}
