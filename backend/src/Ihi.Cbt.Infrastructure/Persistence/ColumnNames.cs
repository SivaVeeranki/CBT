using System.Text;

namespace Ihi.Cbt.Infrastructure.Persistence;

/// <summary>Column naming shared by the Oracle and SQL Server mappings.</summary>
internal static class ColumnNames
{
    /// <summary>Converts "PartIdStepCount" to "PART_ID_STEP_COUNT".</summary>
    internal static string ToUpperSnakeCase(string name)
    {
        var builder = new StringBuilder(name.Length + 8);
        for (var i = 0; i < name.Length; i++)
        {
            var current = name[i];
            if (i > 0 && char.IsUpper(current) && (char.IsLower(name[i - 1]) || char.IsDigit(name[i - 1])))
            {
                builder.Append('_');
            }

            builder.Append(char.ToUpperInvariant(current));
        }

        return builder.ToString();
    }
}
