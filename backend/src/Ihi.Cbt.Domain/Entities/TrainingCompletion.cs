using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Domain.Entities;

/// <summary>Records that a learner finished one mode of a training. Written by the training workflow.</summary>
public class TrainingCompletion
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public int TrainingId { get; set; }

    public TrainingMode Mode { get; set; }

    public int TrainingVersion { get; set; }

    public DateTime CompletedAt { get; set; }
}
