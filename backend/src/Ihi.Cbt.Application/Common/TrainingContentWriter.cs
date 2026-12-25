using Ihi.Cbt.Application.Abstractions;

namespace Ihi.Cbt.Application.Common;

/// <summary>
/// Saves pending EF Core changes and bumps the training version in one
/// transaction. Every use case that changes training content goes through
/// here so that the version history can never drift from the data.
/// </summary>
public sealed class TrainingContentWriter(ICbtDbContext db, ITrainingWorkflow workflow)
{
    /// <summary>Commits the tracked changes and returns the new training version.</summary>
    public async Task<int> SaveAsync(int trainingId, string summary, CancellationToken cancellationToken)
    {
        await using var transaction = await db.BeginTransactionAsync(cancellationToken);

        await db.SaveChangesAsync(cancellationToken);
        var version = await workflow.BumpVersionAsync(trainingId, summary, cancellationToken);

        await transaction.CommitAsync(cancellationToken);
        return version;
    }
}
