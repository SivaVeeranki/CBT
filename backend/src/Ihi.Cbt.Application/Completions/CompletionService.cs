using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Ihi.Cbt.Application.Completions;

/// <summary>A completed training mode.</summary>
public sealed record CompletionDto(TrainingMode Mode, int TrainingVersion, DateTime CompletedAt);

/// <summary>Records and reports learner progress.</summary>
public sealed class CompletionService(ICbtDbContext db, ICurrentUser currentUser, ITrainingWorkflow workflow)
{
    /// <summary>Marks one mode of a training as completed by the current user.</summary>
    public async Task RecordAsync(int trainingId, TrainingMode mode, CancellationToken cancellationToken)
    {
        var visible = await db.Trainings.AnyAsync(t => t.Id == trainingId && t.IsEnabled && t.IsPublished, cancellationToken);
        if (!visible)
        {
            throw new NotFoundException("Training", trainingId);
        }

        await using var transaction = await db.BeginTransactionAsync(cancellationToken);
        await workflow.RecordCompletionAsync(currentUser.UserId, trainingId, mode, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    /// <summary>The modes of a training that the current user has completed.</summary>
    public async Task<IReadOnlyList<CompletionDto>> GetMineAsync(int trainingId, CancellationToken cancellationToken) =>
        await db.TrainingCompletions.AsNoTracking()
            .Where(c => c.UserId == currentUser.UserId && c.TrainingId == trainingId)
            .Select(c => new CompletionDto(c.Mode, c.TrainingVersion, c.CompletedAt))
            .ToListAsync(cancellationToken);
}
