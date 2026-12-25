using Ihi.Cbt.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Ihi.Cbt.Infrastructure.Persistence.Configurations;

internal sealed class EngineConfiguration : IEntityTypeConfiguration<Engine>
{
    public void Configure(EntityTypeBuilder<Engine> builder)
    {
        builder.ToTable("CBT_ENGINE");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).HasColumnName("ENGINE_ID");
        builder.Property(e => e.Name).HasColumnName("ENGINE_NAME").HasMaxLength(100).IsRequired();
        builder.ConfigureAudit();
    }
}

internal sealed class PartFamilyConfiguration : IEntityTypeConfiguration<PartFamily>
{
    public void Configure(EntityTypeBuilder<PartFamily> builder)
    {
        builder.ToTable("CBT_PART_FAMILY");
        builder.HasKey(f => f.Id);
        builder.Property(f => f.Id).HasColumnName("FAMILY_ID");
        builder.Property(f => f.Name).HasColumnName("FAMILY_NAME").HasMaxLength(150).IsRequired();
        builder.HasOne(f => f.Engine).WithMany(e => e.Families).HasForeignKey(f => f.EngineId);
        builder.ConfigureAudit();
    }
}

internal sealed class PartConfiguration : IEntityTypeConfiguration<Part>
{
    public void Configure(EntityTypeBuilder<Part> builder)
    {
        builder.ToTable("CBT_PART");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).HasColumnName("PART_ID");
        builder.Property(p => p.Name).HasColumnName("PART_NAME").HasMaxLength(200).IsRequired();
        builder.HasOne(p => p.Family).WithMany(f => f.Parts).HasForeignKey(p => p.FamilyId);
        builder.ConfigureAudit();
    }
}
