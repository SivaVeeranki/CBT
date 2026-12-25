using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Ihi.Cbt.Infrastructure.Persistence;

/// <summary>
/// Maps C# PascalCase property names to the UPPER_SNAKE_CASE column names used
/// by the Oracle schema (VersionNo -> VERSION_NO, ChecksumSha256 -> CHECKSUM_SHA256),
/// and applies the type rules shared by every table (VARCHAR2 strings, CLOB for
/// unbounded text, NUMBER(1) booleans, UTC timestamps).
/// Explicit HasColumnName calls in the entity configurations win over this.
/// </summary>
internal static class OracleNamingConvention
{
    private static readonly ValueConverter<DateTime, DateTime> UtcConverter =
        new(v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    private static readonly ValueConverter<DateTime?, DateTime?> NullableUtcConverter =
        new(v => v, v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v);

    public static void Apply(ModelBuilder modelBuilder)
    {
        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        {
            foreach (var property in entity.GetProperties())
            {
                if (property.GetColumnName() == property.Name)
                {
                    property.SetColumnName(ColumnNames.ToUpperSnakeCase(property.Name));
                }

                var clrType = property.ClrType;
                var storesString = clrType == typeof(string) || property.GetValueConverter()?.ProviderClrType == typeof(string);
                if (storesString && property.GetColumnType() is null)
                {
                    if (property.GetMaxLength() is null)
                    {
                        // Unbounded text (the step procedure HTML) is a CLOB in the Oracle schema.
                        property.SetColumnType("CLOB");
                    }
                    else
                    {
                        // The schema uses VARCHAR2 (AL32UTF8). NVARCHAR2 bind parameters against
                        // VARCHAR2 columns force implicit conversions and can bypass indexes.
                        property.SetIsUnicode(false);
                    }
                }
                else if (clrType == typeof(bool))
                {
                    property.SetColumnType("NUMBER(1)");
                }
                else if (clrType == typeof(DateTime))
                {
                    // Oracle TIMESTAMP has no time zone; every value we store is UTC.
                    property.SetValueConverter(UtcConverter);
                    property.SetColumnType("TIMESTAMP(6)");
                }
                else if (clrType == typeof(DateTime?))
                {
                    property.SetValueConverter(NullableUtcConverter);
                    property.SetColumnType("TIMESTAMP(6)");
                }
            }
        }
    }
}
