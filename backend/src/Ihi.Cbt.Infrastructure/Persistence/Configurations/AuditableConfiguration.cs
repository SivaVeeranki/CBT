using Ihi.Cbt.Domain.Common;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Ihi.Cbt.Infrastructure.Persistence.Configurations;

/// <summary>Shared mapping of the audit columns.</summary>
internal static class AuditableConfiguration
{
    public static void ConfigureAudit<T>(this EntityTypeBuilder<T> builder) where T : AuditableEntity
    {
        builder.Property(e => e.CreatedBy).HasMaxLength(100).IsRequired();
        builder.Property(e => e.UpdatedBy).HasMaxLength(100);
    }
}
