using Ihi.Cbt.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Ihi.Cbt.Infrastructure.Persistence.Configurations;

internal sealed class TrainingConfiguration : IEntityTypeConfiguration<Training>
{
    public void Configure(EntityTypeBuilder<Training> builder)
    {
        builder.ToTable("CBT_TRAINING");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.Id).HasColumnName("TRAINING_ID");
        builder.Property(t => t.Title).HasMaxLength(200).IsRequired();
        builder.Property(t => t.Description).HasMaxLength(2000);

        builder.HasOne(t => t.Engine).WithMany().HasForeignKey(t => t.EngineId);
        builder.HasOne(t => t.ModelAsset).WithMany().HasForeignKey(t => t.ModelAssetId);
        builder.HasOne(t => t.ThumbnailAsset).WithMany().HasForeignKey(t => t.ThumbnailAssetId);
        builder.HasMany(t => t.Steps).WithOne(s => s.Training).HasForeignKey(s => s.TrainingId);

        builder.Ignore(t => t.IsVisibleToLearners);
        builder.ConfigureAudit();
    }
}

internal sealed class TrainingStepConfiguration : IEntityTypeConfiguration<TrainingStep>
{
    public void Configure(EntityTypeBuilder<TrainingStep> builder)
    {
        builder.ToTable("CBT_TRAINING_STEP");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).HasColumnName("STEP_ID");
        builder.Property(s => s.Mode).HasColumnName("MODE_CODE").HasMaxLength(20).HasConversion(CodeConverters.TrainingMode);
        builder.Property(s => s.PartName).HasMaxLength(200).IsRequired();
        builder.Property(s => s.Description).HasMaxLength(4000);
        builder.Property(s => s.PartLocation).HasMaxLength(2000);
        builder.Property(s => s.ProcedureHtml);
        builder.Property(s => s.Annotation).HasMaxLength(500);
        builder.Property(s => s.ModelNodeName).HasMaxLength(200);
        // CBT_TRAINING_STEP.SEQUENCE_NO is INT on SQL Server; keep it int (see SqlServerNamingConvention).
        builder.Property(s => s.SequenceNo).HasConversion(new ValueConverter<int, int>(v => v, v => v));

        builder.HasOne(s => s.Part).WithMany().HasForeignKey(s => s.PartId);
        builder.HasOne(s => s.ModelAsset).WithMany().HasForeignKey(s => s.ModelAssetId);
        builder.HasMany(s => s.Attachments).WithOne(a => a.Step).HasForeignKey(a => a.StepId).OnDelete(DeleteBehavior.Cascade);
        builder.ConfigureAudit();
    }
}

internal sealed class StepAttachmentConfiguration : IEntityTypeConfiguration<StepAttachment>
{
    public void Configure(EntityTypeBuilder<StepAttachment> builder)
    {
        builder.ToTable("CBT_STEP_ATTACHMENT");
        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).HasColumnName("ATTACHMENT_ID");
        builder.Property(a => a.Title).HasMaxLength(200).IsRequired();
        // CBT_STEP_ATTACHMENT.SORT_ORDER is INT on SQL Server; keep it int (see SqlServerNamingConvention).
        builder.Property(a => a.SortOrder).HasConversion(new ValueConverter<int, int>(v => v, v => v));
        builder.HasOne(a => a.Asset).WithMany().HasForeignKey(a => a.AssetId);
        builder.ConfigureAudit();
    }
}

internal sealed class AssetConfiguration : IEntityTypeConfiguration<Asset>
{
    public void Configure(EntityTypeBuilder<Asset> builder)
    {
        builder.ToTable("CBT_ASSET");
        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).HasColumnName("ASSET_ID");
        builder.Property(a => a.Kind).HasColumnName("ASSET_KIND").HasMaxLength(20).HasConversion(CodeConverters.AssetKind);
        builder.Property(a => a.OriginalFileName).HasMaxLength(260).IsRequired();
        builder.Property(a => a.StoragePath).HasMaxLength(500).IsRequired();
        builder.Property(a => a.ContentType).HasMaxLength(150).IsRequired();
        builder.Property(a => a.ChecksumSha256).HasMaxLength(64).IsRequired();
        builder.HasOne<Training>().WithMany().HasForeignKey(a => a.TrainingId);
        builder.ConfigureAudit();
    }
}

internal sealed class TrainingCompletionConfiguration : IEntityTypeConfiguration<TrainingCompletion>
{
    public void Configure(EntityTypeBuilder<TrainingCompletion> builder)
    {
        builder.ToTable("CBT_TRAINING_COMPLETION");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).HasColumnName("COMPLETION_ID");
        builder.Property(c => c.Mode).HasColumnName("MODE_CODE").HasMaxLength(20).HasConversion(CodeConverters.TrainingMode);
    }
}

internal sealed class TrainingSummaryViewConfiguration : IEntityTypeConfiguration<TrainingSummaryView>
{
    public void Configure(EntityTypeBuilder<TrainingSummaryView> builder)
    {
        builder.ToView("CBT_TRAINING_SUMMARY_V");
        builder.HasNoKey();

        // COUNT(...) returns INT on SQL Server, while the table id columns are BIGINT. The
        // shared int-to-long convention would read these counts as Int64 and fail, so they
        // keep an explicit (identity) converter, which the convention leaves alone.
        IntAsIs(builder.Property(v => v.PartIdStepCount));
        IntAsIs(builder.Property(v => v.AssemblyStepCount));
        IntAsIs(builder.Property(v => v.DisassemblyStepCount));
    }

    private static void IntAsIs(PropertyBuilder<int> property) =>
        property.HasConversion(new ValueConverter<int, int>(v => v, v => v));
}
