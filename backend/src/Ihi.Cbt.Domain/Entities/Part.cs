using Ihi.Cbt.Domain.Common;

namespace Ihi.Cbt.Domain.Entities;

/// <summary>A physical component, for example "Fan Blade". Used to pick step part names.</summary>
public class Part : AuditableEntity
{
    public int Id { get; set; }

    public int FamilyId { get; set; }

    public PartFamily Family { get; set; } = null!;

    public string Name { get; set; } = string.Empty;

    public bool IsEnabled { get; set; } = true;
}
