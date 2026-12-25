using Ihi.Cbt.Domain.Common;

namespace Ihi.Cbt.Domain.Entities;

/// <summary>A training module (for example "Fan Module") with its steps for every mode.</summary>
public class Training : AuditableEntity
{
    public int Id { get; set; }

    public int EngineId { get; set; }

    public Engine Engine { get; set; } = null!;

    public string Title { get; set; } = string.Empty;

    public string? Description { get; set; }

    /// <summary>Content version. Owned by the training workflow; never incremented in the service layer.</summary>
    public int VersionNo { get; set; } = 1;

    public bool IsEnabled { get; set; } = true;

    public bool IsPublished { get; set; }

    public DateTime? PublishedAt { get; set; }

    /// <summary>Main GLB model of the module.</summary>
    public int? ModelAssetId { get; set; }

    public Asset? ModelAsset { get; set; }

    public int? ThumbnailAssetId { get; set; }

    public Asset? ThumbnailAsset { get; set; }

    public ICollection<TrainingStep> Steps { get; set; } = new List<TrainingStep>();

    /// <summary>True when learners (engineers) are allowed to see the training.</summary>
    public bool IsVisibleToLearners => IsEnabled && IsPublished;
}
