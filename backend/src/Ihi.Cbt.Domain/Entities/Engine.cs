using Ihi.Cbt.Domain.Common;

namespace Ihi.Cbt.Domain.Entities;

/// <summary>Engine model master data, for example "1100G".</summary>
public class Engine : AuditableEntity
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public bool IsEnabled { get; set; } = true;

    public ICollection<PartFamily> Families { get; set; } = new List<PartFamily>();
}
