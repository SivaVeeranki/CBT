using System.ComponentModel.DataAnnotations;
using Ihi.Cbt.Application.Assets;
using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Application.Trainings;

/// <summary>Number of enabled steps per mode.</summary>
public sealed record StepCounts(int PartIdentification, int Assembly, int Disassembly);

/// <summary>Training card / list row in the library.</summary>
public sealed record TrainingSummaryDto(
    int Id,
    int EngineId,
    string EngineName,
    string Title,
    string? Description,
    int Version,
    bool IsEnabled,
    bool IsPublished,
    int? ThumbnailAssetId,
    int? ModelAssetId,
    StepCounts StepCounts);

/// <summary>A document attached to a step.</summary>
public sealed record AttachmentDto(int Id, int AssetId, string Title, string FileName, string ContentType, long SizeBytes);

/// <summary>A training step with everything the viewer and the editor need.</summary>
public sealed record StepDto(
    int Id,
    TrainingMode Mode,
    int SequenceNo,
    int? PartId,
    string PartName,
    string? Description,
    string? PartLocation,
    string? ProcedureHtml,
    string? Annotation,
    string? ModelNodeName,
    AssetDto? ModelAsset,
    bool IsEnabled,
    IReadOnlyList<AttachmentDto> Attachments);

/// <summary>Full training used by the viewer and the management screen.</summary>
public sealed record TrainingDetailDto(
    int Id,
    int EngineId,
    string EngineName,
    string Title,
    string? Description,
    int Version,
    bool IsEnabled,
    bool IsPublished,
    int? ThumbnailAssetId,
    AssetDto? ModelAsset,
    IReadOnlyList<StepDto> Steps);

/// <summary>Create a new training (administrators).</summary>
public sealed record CreateTrainingRequest(
    [Range(1, int.MaxValue)] int EngineId,
    [Required, StringLength(200)] string Title,
    [StringLength(2000)] string? Description);

/// <summary>Edit the training header (managers and administrators).</summary>
public sealed record UpdateTrainingRequest(
    [Range(1, int.MaxValue)] int EngineId,
    [Required, StringLength(200)] string Title,
    [StringLength(2000)] string? Description);

/// <summary>Enable or disable a record.</summary>
public sealed record AvailabilityRequest(bool IsEnabled);

/// <summary>The training version after a change.</summary>
public sealed record VersionResult(int Version);
