namespace Ihi.Cbt.Domain.Entities;

/// <summary>
/// Read model backed by the CBT_TRAINING_SUMMARY_V view. Used by the training
/// library, where only headline data and step counts are needed.
/// </summary>
public class TrainingSummaryView
{
    public int TrainingId { get; set; }

    public int EngineId { get; set; }

    public string EngineName { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    public string? Description { get; set; }

    public int VersionNo { get; set; }

    public bool IsEnabled { get; set; }

    public bool IsPublished { get; set; }

    public int? ModelAssetId { get; set; }

    public int? ThumbnailAssetId { get; set; }

    public DateTime LastChangedAt { get; set; }

    public int PartIdStepCount { get; set; }

    public int AssemblyStepCount { get; set; }

    public int DisassemblyStepCount { get; set; }
}
