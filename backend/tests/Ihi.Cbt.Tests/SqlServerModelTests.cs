using Ihi.Cbt.Domain.Enums;
using Ihi.Cbt.Infrastructure.Persistence;
using Ihi.Cbt.Tests.Support;
using Microsoft.EntityFrameworkCore;

namespace Ihi.Cbt.Tests;

/// <summary>
/// The schema is owned by /database/*.sql and the live CARWIN_Test database. These tests
/// generate the DDL EF Core would expect and check it against the names used there, so a
/// mapping mistake shows up here instead of as an "Invalid column name" error at runtime.
/// </summary>
public sealed class SqlServerModelTests
{
    private static string GenerateExpectedDdl()
    {
        var options = new DbContextOptionsBuilder<CbtDbContext>()
            .UseSqlServer("Server=localhost;Database=none;Encrypt=False;")
            .Options;
        using var context = new CbtDbContext(options, new FakeCurrentUser(UserRole.Admin), TimeProvider.System);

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

        var start = ddl.IndexOf($"CREATE TABLE [{DatabaseOptions.DefaultSqlServerSchema}].[{table}]", StringComparison.Ordinal);
        Assert.True(start >= 0, $"Table {table} is not mapped.");
        var end = ddl.IndexOf(";", start, StringComparison.Ordinal);
        var tableDdl = ddl[start..end];

        foreach (var column in columns)
        {
            Assert.Contains($"[{column}]", tableDdl, StringComparison.Ordinal);
        }
    }

    [Fact]
    public void Booleans_are_bit_and_procedure_html_is_nvarchar_max()
    {
        var ddl = GenerateExpectedDdl();

        Assert.Contains("[IS_ENABLED] bit", ddl, StringComparison.Ordinal);
        Assert.Contains("[PROCEDURE_HTML] nvarchar(max)", ddl, StringComparison.Ordinal);
    }

    [Fact]
    public void Strings_are_nvarchar_with_the_schema_lengths()
    {
        var ddl = GenerateExpectedDdl();

        Assert.Contains("[LOGIN_ID] nvarchar(100)", ddl, StringComparison.Ordinal);
        Assert.DoesNotContain("VARCHAR2", ddl, StringComparison.Ordinal);
        Assert.DoesNotContain("CLOB", ddl, StringComparison.Ordinal);
    }

    [Fact]
    public void Summary_view_is_mapped_but_not_created()
    {
        Assert.DoesNotContain("CBT_TRAINING_SUMMARY_V", GenerateExpectedDdl(), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("VersionNo", "VERSION_NO")]
    [InlineData("ChecksumSha256", "CHECKSUM_SHA256")]
    [InlineData("PartIdStepCount", "PART_ID_STEP_COUNT")]
    [InlineData("Id", "ID")]
    public void Property_names_become_upper_snake_case(string property, string column) =>
        Assert.Equal(column, ColumnNames.ToUpperSnakeCase(property));
}
