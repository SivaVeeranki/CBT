using Ihi.Cbt.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Ihi.Cbt.Infrastructure.Persistence;

/// <summary>
/// Maps C# PascalCase property names to the UPPER_SNAKE_CASE column names used
/// by the CBT schema (VersionNo -> VERSION_NO, ChecksumSha256 -> CHECKSUM_SHA256),
/// and keeps every stored DateTime in UTC.
/// Column types use the SQL Server defaults (nvarchar, bit, datetime2), which match
/// the existing tables. Explicit HasColumnName calls in the entity configurations win over this.
/// </summary>
internal static class SqlServerNamingConvention
{
    private static readonly ValueConverter<DateTime, DateTime> UtcConverter =
        new(v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    private static readonly ValueConverter<DateTime?, DateTime?> NullableUtcConverter =
        new(v => v, v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v);

    // The live CARWIN_Test schema stores ids, foreign keys and counters as bigint. Reading an
    // identity value into int fails ("Int64 to Int32"), so the provider side is long and the
    // C# side stays int.
    private static readonly ValueConverter<int, long> IntAsLongConverter =
        new(v => v, v => checked((int)v));

    private static readonly ValueConverter<int?, long?> NullableIntAsLongConverter =
        new(v => v, v => v.HasValue ? checked((int)v.Value) : null);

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

                if (property.ClrType == typeof(DateTime))
                {
                    property.SetValueConverter(UtcConverter);
                }
                else if (property.ClrType == typeof(DateTime?))
                {
                    property.SetValueConverter(NullableUtcConverter);
                }
                else if (property.GetValueConverter() is not null)
                {
                    // Explicit converters from the entity configurations win.
                }
                else if (property.ClrType == typeof(int))
                {
                    property.SetValueConverter(IntAsLongConverter);
                }
                else if (property.ClrType == typeof(int?))
                {
                    property.SetValueConverter(NullableIntAsLongConverter);
                }
            }
        }
    }
}
