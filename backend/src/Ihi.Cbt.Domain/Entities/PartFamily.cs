using Ihi.Cbt.Domain.Common;

namespace Ihi.Cbt.Domain.Entities;

/// <summary>Group of parts that belong to one engine module, for example "Fan Module".</summary>
public class PartFamily : AuditableEntity
{
    public int Id { get; set; }

    public int EngineId { get; set; }

    public Engine Engine { get; set; } = null!;

    public string Name { get; set; } = string.Empty;

    public bool IsEnabled { get; set; } = true;

    public ICollection<Part> Parts { get; set; } = new List<Part>();
}
