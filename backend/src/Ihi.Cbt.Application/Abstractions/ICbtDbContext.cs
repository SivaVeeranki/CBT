using Ihi.Cbt.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Ihi.Cbt.Application.Abstractions;

/// <summary>
/// The parts of the EF Core context the use cases need. Implemented by
/// CbtDbContext (SQL Server) in the Infrastructure project.
/// </summary>
public interface ICbtDbContext
{
    DbSet<AppUser> Users { get; }

    DbSet<PasswordResetToken> PasswordResetTokens { get; }

    DbSet<Engine> Engines { get; }

    DbSet<PartFamily> PartFamilies { get; }

    DbSet<Part> Parts { get; }

    DbSet<Training> Trainings { get; }

    DbSet<TrainingStep> TrainingSteps { get; }

    DbSet<StepAttachment> StepAttachments { get; }

    DbSet<Asset> Assets { get; }

    DbSet<TrainingCompletion> TrainingCompletions { get; }

    DbSet<TrainingSummaryView> TrainingSummaries { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);

    Task<IDbContextTransaction> BeginTransactionAsync(CancellationToken cancellationToken = default);
}
