using System.Text.RegularExpressions;

namespace Ihi.Cbt.Infrastructure.Persistence;

/// <summary>Which database the API talks to ("Database" section of appsettings).</summary>
public sealed partial class DatabaseOptions
{
    public const string SectionName = "Database";

    public const string SqlServer = "SqlServer";
    public const string Oracle = "Oracle";

    /// <summary>SQL Server schema used when Database:Schema is not set. The live CARWIN_Test database uses it.</summary>
    public const string DefaultSqlServerSchema = "CBT";

    /// <summary>"SqlServer" (default, uses ConnectionStrings:CbtDatabase) or "Oracle" (uses ConnectionStrings:OracleConnection).</summary>
    public string Provider { get; set; } = SqlServer;

    /// <summary>
    /// Schema (SQL Server) or owner (Oracle) of the CBT objects. For SQL Server it defaults to "CBT";
    /// for Oracle, empty means the connected user's own schema.
    /// </summary>
    public string? Schema { get; set; }

    public bool IsOracle => string.Equals(Provider, Oracle, StringComparison.OrdinalIgnoreCase);

    public bool IsSqlServer => string.Equals(Provider, SqlServer, StringComparison.OrdinalIgnoreCase);

    /// <summary>Name of the connection string that belongs to the selected provider.</summary>
    public string ConnectionStringName => IsOracle ? "OracleConnection" : "CbtDatabase";

    /// <summary>
    /// The schema the CBT objects live in, or null when none should be applied (Oracle with no schema set).
    /// Oracle stores unquoted identifiers in upper case, so its value is upper-cased.
    /// </summary>
    public string? EffectiveSchema
    {
        get
        {
            var configured = string.IsNullOrWhiteSpace(Schema) ? null : Schema.Trim();
            if (IsOracle)
            {
                return configured?.ToUpperInvariant();
            }

            return configured ?? DefaultSqlServerSchema;
        }
    }

    /// <summary>Returns an error message when the settings are unusable, otherwise null.</summary>
    public string? Validate()
    {
        if (!IsSqlServer && !IsOracle)
        {
            return $"Database:Provider must be '{SqlServer}' or '{Oracle}' (was '{Provider}').";
        }

        if (EffectiveSchema is { } schema && !SchemaNamePattern().IsMatch(schema))
        {
            return "Database:Schema may only contain letters, digits, '_', '$' and '#', and must start with a letter.";
        }

        return null;
    }

    [GeneratedRegex(@"^[A-Za-z][A-Za-z0-9_$#]{0,127}$")]
    private static partial Regex SchemaNamePattern();
}
