using System.Text.RegularExpressions;

namespace Ihi.Cbt.Infrastructure.Persistence;

/// <summary>Which database the API talks to ("Database" section of appsettings).</summary>
public sealed partial class DatabaseOptions
{
    public const string SectionName = "Database";

    public const string SqlServer = "SqlServer";
    public const string Oracle = "Oracle";

    /// <summary>"SqlServer" (default, uses ConnectionStrings:CbtDatabase) or "Oracle" (uses ConnectionStrings:OracleConnection).</summary>
    public string Provider { get; set; } = SqlServer;

    /// <summary>Oracle schema (owner) of the CBT objects. Optional; empty means the connected user's own schema.</summary>
    public string? OracleSchema { get; set; }

    public bool IsOracle => string.Equals(Provider, Oracle, StringComparison.OrdinalIgnoreCase);

    public bool IsSqlServer => string.Equals(Provider, SqlServer, StringComparison.OrdinalIgnoreCase);

    /// <summary>Name of the connection string that belongs to the selected provider.</summary>
    public string ConnectionStringName => IsOracle ? "OracleConnection" : "CbtDatabase";

    /// <summary>The Oracle schema in the form Oracle stores unquoted identifiers (upper case), or null.</summary>
    public string? NormalizedOracleSchema =>
        string.IsNullOrWhiteSpace(OracleSchema) ? null : OracleSchema.Trim().ToUpperInvariant();

    /// <summary>Returns an error message when the settings are unusable, otherwise null.</summary>
    public string? Validate()
    {
        if (!IsSqlServer && !IsOracle)
        {
            return $"Database:Provider must be '{SqlServer}' or '{Oracle}' (was '{Provider}').";
        }

        if (NormalizedOracleSchema is { } schema && !SchemaNamePattern().IsMatch(schema))
        {
            return "Database:OracleSchema may only contain letters, digits, '_', '$' and '#'.";
        }

        return null;
    }

    [GeneratedRegex(@"^[A-Z][A-Z0-9_$#]{0,127}$")]
    private static partial Regex SchemaNamePattern();
}
