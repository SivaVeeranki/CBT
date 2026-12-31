using Ihi.Cbt.Domain.Enums;
using Ihi.Cbt.Infrastructure.Persistence;
using Ihi.Cbt.Tests.Support;
using Microsoft.EntityFrameworkCore;

namespace Ihi.Cbt.Tests;

/// <summary>
/// The Oracle schema is owned by /database/*.sql. These tests generate the DDL EF Core
/// would expect when Database:Provider is "Oracle" and check it against the names used
/// in those scripts, so a mapping mistake shows up here instead of as an ORA-00904 at runtime.
/// </summary>
public sealed class OracleModelTests
{
    private static string GenerateExpectedDdl(DatabaseOptions? databaseOptions = null)
    {
        // Oracle with no schema (tables unqualified) unless a test passes its own settings.
        databaseOptions ??= new DatabaseOptions { Provider = DatabaseOptions.Oracle };

        // EF caches the model per context type and provider. The schema comes from the settings
        // (fixed per process in production), so these tests must not share a cached model.
        var options = new DbContextOptionsBuilder<CbtDbContext>()
            .UseOracle("User Id=x;Password=x;Data Source=//localhost:1521/none")
            .EnableServiceProviderCaching(false)
            .Options;
        using var context = new CbtDbContext(options, new FakeCurrentUser(UserRole.Admin), TimeProvider.System, databaseOptions);

        // Collapse whitespace so assertions do not depend on the provider's formatting.
        return System.Text.RegularExpressions.Regex.Replace(context.Database.GenerateCreateScript(), @"\s+", " ");
    }

    [Theory]
    [InlineData("CBT_USER", "USER_ID", "LOGIN_ID", "ROLE_CODE", "EMAIL", "PASSWORD_HASH", "LAST_LOGIN_AT")]
    [InlineData("CBT_PASSWORD_RESET", "RESET_ID", "USER_ID", "TOKEN_HASH", "EXPIRES_AT", "USED_AT", "REQUESTED_FROM")]
    [InlineData("CBT_ENGINE", "ENGINE_ID", "ENGINE_NAME", "IS_ENABLED")]
    [InlineData("CBT_PART_FAMILY", "FAMILY_ID", "FAMILY_NAME", "ENGINE_ID")]
    [InlineData("CBT_PART", "PART_ID", "PART_NAME", "FAMILY_ID")]
    [InlineData("CBT_TRAINING", "TRAINING_ID", "VERSION_NO", "IS_PUBLISHED", "MODEL_ASSET_ID", "THUMBNAIL_ASSET_ID")]
    [InlineData("CBT_TRAINING_STEP", "STEP_ID", "MODE_CODE", "SEQUENCE_NO", "PROCEDURE_HTML", "MODEL_NODE_NAME", "PART_LOCATION")]
    [InlineData("CBT_STEP_ATTACHMENT", "ATTACHMENT_ID", "STEP_ID", "ASSET_ID", "SORT_ORDER")]
    [InlineData("CBT_ASSET", "ASSET_ID", "ASSET_KIND", "ORIGINAL_FILE_NAME", "STORAGE_PATH", "CHECKSUM_SHA256")]
    [InlineData("CBT_TRAINING_COMPLETION", "COMPLETION_ID", "TRAINING_VERSION", "COMPLETED_AT")]
    public void Entity_columns_match_the_sql_schema(string table, params string[] columns)
    {
        var ddl = GenerateExpectedDdl();

        var start = ddl.IndexOf($"CREATE TABLE \"{table}\"", StringComparison.Ordinal);
        Assert.True(start >= 0, $"Table {table} is not mapped.");
        var end = ddl.IndexOf(';', start);
        var tableDdl = ddl[start..end];

        foreach (var column in columns)
        {
            Assert.Contains($"\"{column}\"", tableDdl, StringComparison.Ordinal);
        }
    }

    [Fact]
    public void Booleans_are_number1_and_procedure_is_clob()
    {
        var ddl = GenerateExpectedDdl();

        Assert.Contains("\"IS_ENABLED\" NUMBER(1)", ddl, StringComparison.Ordinal);
        Assert.Contains("\"PROCEDURE_HTML\" CLOB", ddl, StringComparison.Ordinal);
    }

    [Fact]
    public void Strings_are_varchar2_like_the_schema()
    {
        var ddl = GenerateExpectedDdl();

        Assert.DoesNotContain("NVARCHAR2", ddl, StringComparison.Ordinal);
        Assert.Contains("\"LOGIN_ID\" VARCHAR2(100)", ddl, StringComparison.Ordinal);
    }

    [Fact]
    public void Summary_view_is_mapped_but_not_created()
    {
        Assert.DoesNotContain("CBT_TRAINING_SUMMARY_V", GenerateExpectedDdl(), StringComparison.Ordinal);
    }

    [Fact]
    public void Configured_schema_prefixes_every_table_in_upper_case()
    {
        var ddl = GenerateExpectedDdl(new DatabaseOptions { Provider = DatabaseOptions.Oracle, Schema = "cbt" });

        Assert.Contains("CREATE TABLE \"CBT\".\"CBT_USER\"", ddl, StringComparison.Ordinal);
    }

    [Fact]
    public void Without_a_schema_tables_are_unqualified()
    {
        Assert.Contains("CREATE TABLE \"CBT_USER\"", GenerateExpectedDdl(), StringComparison.Ordinal);
    }
}
