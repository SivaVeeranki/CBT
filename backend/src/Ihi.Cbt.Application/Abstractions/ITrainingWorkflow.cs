using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Application.Abstractions;

/// <summary>
/// Training versioning, publishing and completion rules. The calls join the
/// ambient EF Core transaction, so they commit or roll back with it.
/// </summary>
public interface ITrainingWorkflow
{
    /// <summary>Increments the training version and records the change. Returns the new version.</summary>
    Task<int> BumpVersionAsync(int trainingId, string summary, CancellationToken cancellationToken);

    /// <summary>Publishes the training (business rules enforced in the workflow). Returns the published version.</summary>
    Task<int> PublishAsync(int trainingId, CancellationToken cancellationToken);

    /// <summary>Records or refreshes the completion of one mode by a learner.</summary>
    Task RecordCompletionAsync(int userId, int trainingId, TrainingMode mode, CancellationToken cancellationToken);
}
