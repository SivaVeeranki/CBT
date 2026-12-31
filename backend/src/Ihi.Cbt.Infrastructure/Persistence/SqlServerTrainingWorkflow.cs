using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Domain.Enums;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Ihi.Cbt.Infrastructure.Persistence;

/// <summary>
/// Versioning, publishing and completion rules for trainings, run as T-SQL on the context's
/// connection so they take part in whatever transaction the caller started.
/// </summary>
internal sealed class SqlServerTrainingWorkflow(
    CbtDbContext db,
    ICurrentUser currentUser,
    TimeProvider clock,
    DatabaseOptions databaseOptions)
    : ITrainingWorkflow
{
    private const int MaxHistorySummaryLength = 500;

    // The schema comes from settings and was validated as a plain identifier, so bracket-quoting
    // it into the statement text is safe. Values are always passed as parameters.
    private readonly string schema = databaseOptions.EffectiveSchema ?? DatabaseOptions.DefaultSqlServerSchema;

    private string Table(string name) => $"[{schema}].[{name}]";

    public async Task<int> BumpVersionAsync(int trainingId, string summary, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var changedBy = currentUser.LoginId;

        var updated = await db.Database.ExecuteSqlRawAsync(
            $"""
             UPDATE {Table("CBT_TRAINING")}
                SET VERSION_NO = VERSION_NO + 1,
                    UPDATED_AT = @now,
                    UPDATED_BY = @changedBy
              WHERE TRAINING_ID = @trainingId
             """,
            [P("now", now), P("changedBy", changedBy), P("trainingId", trainingId)],
            cancellationToken);
        if (updated == 0)
        {
            throw new NotFoundException("Training", trainingId);
        }

        var version = await ReadVersionAsync(trainingId, cancellationToken);
        await WriteHistoryAsync(trainingId, version, "CONTENT_UPDATED", summary, changedBy, now, cancellationToken);
        return version;
    }

    public async Task<int> PublishAsync(int trainingId, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var changedBy = currentUser.LoginId;

        // Lock the row so two administrators cannot publish the same version twice.
        var published = await db.Database.SqlQueryRaw<bool>(
                $"SELECT IS_PUBLISHED AS [Value] FROM {Table("CBT_TRAINING")} WITH (UPDLOCK, ROWLOCK) WHERE TRAINING_ID = @trainingId",
                P("trainingId", trainingId))
            .ToListAsync(cancellationToken);
        if (published.Count == 0)
        {
            throw new NotFoundException("Training", trainingId);
        }

        var assemblySteps = await CountEnabledStepsAsync(trainingId, TrainingModeCodes.Assembly, cancellationToken);
        var disassemblySteps = await CountEnabledStepsAsync(trainingId, TrainingModeCodes.Disassembly, cancellationToken);
        if (assemblySteps == 0 || disassemblySteps == 0)
        {
            throw new ConflictException("Add steps to both procedures before publishing.");
        }

        var version = await ReadVersionAsync(trainingId, cancellationToken);
        if (published[0])
        {
            version++;
        }

        await db.Database.ExecuteSqlRawAsync(
            $"""
             UPDATE {Table("CBT_TRAINING")}
                SET IS_PUBLISHED = 1,
                    PUBLISHED_AT = @now,
                    VERSION_NO = @version,
                    UPDATED_AT = @now,
                    UPDATED_BY = @changedBy
              WHERE TRAINING_ID = @trainingId
             """,
            [P("now", now), P("version", version), P("changedBy", changedBy), P("trainingId", trainingId)],
            cancellationToken);

        await WriteHistoryAsync(trainingId, version, "PUBLISHED", "Training published", changedBy, now, cancellationToken);
        return version;
    }

    public async Task RecordCompletionAsync(int userId, int trainingId, TrainingMode mode, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var modeCode = TrainingModeCodes.ToCode(mode);
        var version = await ReadVersionAsync(trainingId, cancellationToken);

        await db.Database.ExecuteSqlRawAsync(
            $"""
             MERGE {Table("CBT_TRAINING_COMPLETION")} AS c
             USING (SELECT @userId AS USER_ID, @trainingId AS TRAINING_ID, @modeCode AS MODE_CODE) AS src
                ON c.USER_ID = src.USER_ID AND c.TRAINING_ID = src.TRAINING_ID AND c.MODE_CODE = src.MODE_CODE
             WHEN MATCHED THEN
                 UPDATE SET TRAINING_VERSION = @version, COMPLETED_AT = @now
             WHEN NOT MATCHED THEN
                 INSERT (USER_ID, TRAINING_ID, MODE_CODE, TRAINING_VERSION, COMPLETED_AT)
                 VALUES (src.USER_ID, src.TRAINING_ID, src.MODE_CODE, @version, @now);
             """,
            [P("userId", userId), P("trainingId", trainingId), P("modeCode", modeCode), P("version", version), P("now", now)],
            cancellationToken);
    }

    private async Task<int> ReadVersionAsync(int trainingId, CancellationToken cancellationToken)
    {
        var versions = await db.Database.SqlQueryRaw<long>(
                $"SELECT VERSION_NO AS [Value] FROM {Table("CBT_TRAINING")} WHERE TRAINING_ID = @trainingId",
                P("trainingId", trainingId))
            .ToListAsync(cancellationToken);
        if (versions.Count == 0)
        {
            throw new NotFoundException("Training", trainingId);
        }

        return checked((int)versions[0]);
    }

    private Task<int> CountEnabledStepsAsync(int trainingId, string modeCode, CancellationToken cancellationToken) =>
        db.Database.SqlQueryRaw<int>(
                $"""
                 SELECT COUNT(*) AS [Value]
                   FROM {Table("CBT_TRAINING_STEP")}
                  WHERE TRAINING_ID = @trainingId
                    AND MODE_CODE = @modeCode
                    AND IS_ENABLED = 1
                 """,
                P("trainingId", trainingId),
                P("modeCode", modeCode))
            .SingleAsync(cancellationToken);

    /// <summary>Writes one history row. The summary is cut to 500 characters, as the PL/SQL did.</summary>
    private Task WriteHistoryAsync(
        int trainingId,
        int version,
        string actionCode,
        string summary,
        string changedBy,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var trimmed = summary.Length > MaxHistorySummaryLength ? summary[..MaxHistorySummaryLength] : summary;
        return db.Database.ExecuteSqlRawAsync(
            $"""
             INSERT INTO {Table("CBT_TRAINING_HISTORY")} (TRAINING_ID, VERSION_NO, ACTION_CODE, SUMMARY, CHANGED_BY, CHANGED_AT)
             VALUES (@trainingId, @version, @actionCode, @summary, @changedBy, @now)
             """,
            [P("trainingId", trainingId), P("version", version), P("actionCode", actionCode), P("summary", trimmed), P("changedBy", changedBy), P("now", now)],
            cancellationToken);
    }

    private static SqlParameter P(string name, object? value) => new(name, value ?? DBNull.Value);
}
