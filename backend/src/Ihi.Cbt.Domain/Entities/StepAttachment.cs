using Ihi.Cbt.Domain.Common;

namespace Ihi.Cbt.Domain.Entities;

/// <summary>A titled reference document linked to a step.</summary>
public class StepAttachment : AuditableEntity
{
    public int Id { get; set; }

    public int StepId { get; set; }

    public TrainingStep Step { get; set; } = null!;

    public int AssetId { get; set; }

    public Asset Asset { get; set; } = null!;

    public string Title { get; set; } = string.Empty;

    public int SortOrder { get; set; }
}
