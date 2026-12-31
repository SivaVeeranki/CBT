using Ihi.Cbt.Infrastructure.Persistence;

namespace Ihi.Cbt.Tests;

/// <summary>The Database:Provider switch: defaults, connection string choice and validation.</summary>
public sealed class DatabaseOptionsTests
{
    [Fact]
    public void Defaults_to_sql_server_and_the_cbt_database_connection()
    {
        var options = new DatabaseOptions();

        Assert.True(options.IsSqlServer);
        Assert.False(options.IsOracle);
        Assert.Equal("CbtDatabase", options.ConnectionStringName);
        Assert.Null(options.Validate());
    }

    [Theory]
    [InlineData("Oracle")]
    [InlineData("oracle")]
    [InlineData("ORACLE")]
    public void Oracle_uses_the_oracle_connection_case_insensitively(string provider)
    {
        var options = new DatabaseOptions { Provider = provider };

        Assert.True(options.IsOracle);
        Assert.Equal("OracleConnection", options.ConnectionStringName);
        Assert.Null(options.Validate());
    }

    [Theory]
    [InlineData("")]
    [InlineData("MySql")]
    public void Unknown_providers_are_rejected(string provider)
    {
        Assert.NotNull(new DatabaseOptions { Provider = provider }.Validate());
    }

    [Theory]
    [InlineData("cbt", "CBT")]
    [InlineData(" Cbt_App ", "CBT_APP")]
    [InlineData(null, null)]
    [InlineData("  ", null)]
    public void Oracle_schema_is_normalized_to_upper_case(string? configured, string? expected)
    {
        Assert.Equal(expected, new DatabaseOptions { Provider = "Oracle", Schema = configured }.EffectiveSchema);
    }

    [Theory]
    [InlineData(null, "CBT")]
    [InlineData("  ", "CBT")]
    [InlineData("cbt", "cbt")]
    [InlineData("Reporting", "Reporting")]
    public void Sql_server_schema_defaults_to_cbt_and_keeps_its_case(string? configured, string expected)
    {
        Assert.Equal(expected, new DatabaseOptions { Provider = "SqlServer", Schema = configured }.EffectiveSchema);
    }

    [Theory]
    [InlineData("cbt; DROP TABLE x")]
    [InlineData("1cbt")]
    [InlineData("a.b")]
    public void Unsafe_schema_names_are_rejected(string schema)
    {
        Assert.NotNull(new DatabaseOptions { Provider = "Oracle", Schema = schema }.Validate());
        Assert.NotNull(new DatabaseOptions { Provider = "SqlServer", Schema = schema }.Validate());
    }
}
