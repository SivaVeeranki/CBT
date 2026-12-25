using System.Data;
using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Oracle.ManagedDataAccess.Client;
using Oracle.ManagedDataAccess.Types;

namespace Ihi.Cbt.Infrastructure.Persistence;

/// <summary>
/// Calls CBT_TRAINING_PKG through ODP.NET. The commands run on the context's
/// connection, so they take part in whatever transaction the caller started.
/// </summary>
internal sealed class OracleTrainingWorkflow(CbtDbContext db, ICurrentUser currentUser, DatabaseOptions databaseOptions)
    : ITrainingWorkflow
{
    // Application error numbers raised by the package (see cbt_training_pkg.pks).
    private const int ErrorNotFound = 20001;
    private const int ErrorBusinessRule = 20010;

    // The package lives in the configured schema (already validated as a plain identifier).
    private readonly string package = databaseOptions.NormalizedOracleSchema is { } schema
        ? $"{schema}.CBT_TRAINING_PKG"
        : "CBT_TRAINING_PKG";

    public async Task<int> BumpVersionAsync(int trainingId, string summary, CancellationToken cancellationToken)
    {
        var version = OutputNumber("o_version_no");
        await ExecuteAsync(
            $"BEGIN {package}.bump_version(:p_training_id, :p_changed_by, :p_summary, :o_version_no); END;",
            trainingId,
            cancellationToken,
            new OracleParameter("p_training_id", trainingId),
            new OracleParameter("p_changed_by", currentUser.LoginId),
            new OracleParameter("p_summary", summary),
            version);
        return ToInt32(version.Value);
    }

    public async Task<int> PublishAsync(int trainingId, CancellationToken cancellationToken)
    {
        var version = OutputNumber("o_version_no");
        await ExecuteAsync(
            $"BEGIN {package}.publish_training(:p_training_id, :p_changed_by, :o_version_no); END;",
            trainingId,
            cancellationToken,
            new OracleParameter("p_training_id", trainingId),
            new OracleParameter("p_changed_by", currentUser.LoginId),
            version);
        return ToInt32(version.Value);
    }

    public Task RecordCompletionAsync(int userId, int trainingId, TrainingMode mode, CancellationToken cancellationToken) =>
        ExecuteAsync(
            $"BEGIN {package}.record_completion(:p_user_id, :p_training_id, :p_mode_code); END;",
            trainingId,
            cancellationToken,
            new OracleParameter("p_user_id", userId),
            new OracleParameter("p_training_id", trainingId),
            new OracleParameter("p_mode_code", TrainingModeCodes.ToCode(mode)));

    /// <summary>Runs an anonymous PL/SQL block and translates package errors into application exceptions.</summary>
    private async Task ExecuteAsync(string plsql, int trainingId, CancellationToken cancellationToken, params OracleParameter[] parameters)
    {
        try
        {
            await db.Database.ExecuteSqlRawAsync(plsql, parameters, cancellationToken);
        }
        catch (OracleException ex) when (ex.Number == ErrorNotFound)
        {
            throw new NotFoundException("Training", trainingId);
        }
        catch (OracleException ex) when (ex.Number == ErrorBusinessRule)
        {
            throw new ConflictException(ApplicationErrorText(ex));
        }
    }

    private static OracleParameter OutputNumber(string name) =>
        new(name, OracleDbType.Int32) { Direction = ParameterDirection.Output };

    private static int ToInt32(object? value) => value switch
    {
        OracleDecimal number => number.ToInt32(),
        int number => number,
        _ => Convert.ToInt32(value, System.Globalization.CultureInfo.InvariantCulture),
    };

    /// <summary>"ORA-20010: Add steps ...\nORA-06512: at ..." -> "Add steps ...".</summary>
    private static string ApplicationErrorText(OracleException ex)
    {
        var firstLine = ex.Message.Split('\n')[0];
        var separator = firstLine.IndexOf(": ", StringComparison.Ordinal);
        return separator >= 0 ? firstLine[(separator + 2)..].Trim() : firstLine.Trim();
    }
}
