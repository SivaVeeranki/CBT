using Ihi.Cbt.Application.Assets;
using Ihi.Cbt.Domain.Entities;

namespace Ihi.Cbt.Application.Trainings;

/// <summary>Entity to DTO mapping for trainings and steps.</summary>
internal static class TrainingMappings
{
    public static TrainingSummaryDto ToDto(this TrainingSummaryView view) => new(
        view.TrainingId,
        view.EngineId,
        view.EngineName,
        view.Title,
        view.Description,
        view.VersionNo,
        view.IsEnabled,
        view.IsPublished,
        view.ThumbnailAssetId,
        view.ModelAssetId,
        new StepCounts(view.PartIdStepCount, view.AssemblyStepCount, view.DisassemblyStepCount));

    public static TrainingDetailDto ToDetailDto(this Training training, IEnumerable<TrainingStep> steps) => new(
        training.Id,
        training.EngineId,
        training.Engine.Name,
        training.Title,
        training.Description,
        training.VersionNo,
        training.IsEnabled,
        training.IsPublished,
        training.ThumbnailAssetId,
        training.ModelAsset is null ? null : AssetDto.From(training.ModelAsset),
        steps.OrderBy(s => s.Mode).ThenBy(s => s.SequenceNo).Select(ToDto).ToList());

    public static StepDto ToDto(this TrainingStep step) => new(
        step.Id,
        step.Mode,
        step.SequenceNo,
        step.PartId,
        step.PartName,
        step.Description,
        step.PartLocation,
        step.ProcedureHtml,
        step.Annotation,
        step.ModelNodeName,
        step.ModelAsset is null ? null : AssetDto.From(step.ModelAsset),
        step.IsEnabled,
        step.Attachments
            .OrderBy(a => a.SortOrder)
            .Select(a => new AttachmentDto(a.Id, a.AssetId, a.Title, a.Asset.OriginalFileName, a.Asset.ContentType, a.Asset.SizeBytes))
            .ToList());
}
