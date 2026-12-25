using Ihi.Cbt.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Ihi.Cbt.Infrastructure.Persistence.Configurations;

internal sealed class UserConfiguration : IEntityTypeConfiguration<AppUser>
{
    public void Configure(EntityTypeBuilder<AppUser> builder)
    {
        builder.ToTable("CBT_USER");
        builder.HasKey(u => u.Id);
        builder.Property(u => u.Id).HasColumnName("USER_ID");
        builder.Property(u => u.LoginId).HasMaxLength(100).IsRequired();
        builder.Property(u => u.DisplayName).HasMaxLength(150).IsRequired();
        builder.Property(u => u.Role).HasColumnName("ROLE_CODE").HasMaxLength(20).HasConversion(CodeConverters.UserRole);
        builder.Property(u => u.Organization).HasMaxLength(100);
        builder.Property(u => u.Email).HasMaxLength(254);
        builder.Property(u => u.PasswordHash).HasMaxLength(500);
        builder.HasIndex(u => u.LoginId).IsUnique();
        builder.ConfigureAudit();
    }
}

internal sealed class PasswordResetTokenConfiguration : IEntityTypeConfiguration<PasswordResetToken>
{
    public void Configure(EntityTypeBuilder<PasswordResetToken> builder)
    {
        builder.ToTable("CBT_PASSWORD_RESET");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.Id).HasColumnName("RESET_ID");
        builder.Property(t => t.TokenHash).HasMaxLength(64).IsRequired();
        builder.Property(t => t.RequestedFrom).HasMaxLength(45);
        builder.HasIndex(t => t.TokenHash).IsUnique();
        builder.HasOne(t => t.User).WithMany().HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}
