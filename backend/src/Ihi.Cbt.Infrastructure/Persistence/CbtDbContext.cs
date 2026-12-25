using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Domain.Common;
using Ihi.Cbt.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Ihi.Cbt.Infrastructure.Persistence;

/// <summary>
/// EF Core context over the SQL Server CBT schema. The schema itself is owned by
/// the SQL scripts in /database (database-first); this context only maps it.
/// </summary>
public sealed class CbtDbContext(DbContextOptions<CbtDbContext> options, ICurrentUser currentUser, TimeProvider clock)
    : DbContext(options), ICbtDbContext
{
    /// <summary>SQL Server schema that holds the CBT_* tables and views.</summary>
    public const string CbtSchema = "CBT";

    public DbSet<AppUser> Users => Set<AppUser>();

    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();

    public DbSet<Engine> Engines => Set<Engine>();

    public DbSet<PartFamily> PartFamilies => Set<PartFamily>();

    public DbSet<Part> Parts => Set<Part>();

    public DbSet<Training> Trainings => Set<Training>();

    public DbSet<TrainingStep> TrainingSteps => Set<TrainingStep>();

    public DbSet<StepAttachment> StepAttachments => Set<StepAttachment>();

    public DbSet<Asset> Assets => Set<Asset>();

    public DbSet<TrainingCompletion> TrainingCompletions => Set<TrainingCompletion>();

    public DbSet<TrainingSummaryView> TrainingSummaries => Set<TrainingSummaryView>();

    public Task<IDbContextTransaction> BeginTransactionAsync(CancellationToken cancellationToken = default) =>
        Database.BeginTransactionAsync(cancellationToken);

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        StampAuditColumns();
        return base.SaveChangesAsync(cancellationToken);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(CbtSchema);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(CbtDbContext).Assembly);
        SqlServerNamingConvention.Apply(modelBuilder);
    }

    /// <summary>Fills CREATED_* / UPDATED_* for every new or changed auditable row.</summary>
    private void StampAuditColumns()
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var user = currentUser.LoginId;

        foreach (var entry in ChangeTracker.Entries<AuditableEntity>())
        {
            switch (entry.State)
            {
                case EntityState.Added:
                    entry.Entity.CreatedAt = now;
                    entry.Entity.CreatedBy = user;
                    break;
                case EntityState.Modified:
                    entry.Entity.UpdatedAt = now;
                    entry.Entity.UpdatedBy = user;
                    break;
            }
        }
    }
}
