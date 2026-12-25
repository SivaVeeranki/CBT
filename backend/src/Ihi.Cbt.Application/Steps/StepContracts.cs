using System.ComponentModel.DataAnnotations;

namespace Ihi.Cbt.Application.Steps;

/// <summary>
/// An attachment as the editor wants it to be after saving. Existing
/// attachments are identified by <see cref="AttachmentId"/>; new ones only carry
/// the id of an asset uploaded beforehand through the assets endpoint.
/// </summary>
public sealed record AttachmentInput(
    int? AttachmentId,
    [Range(1, int.MaxValue)] int AssetId,
    [Required, StringLength(200)] string Title);

/// <summary>
/// Create or update a step. Fields that do not apply to the step's mode are
/// ignored. Managers cannot change the part, hotspot or 3D model fields; those
/// values are silently kept as they are.
/// </summary>
public sealed record SaveStepRequest(
    int? PartId,
    [Required, StringLength(200)] string PartName,
    [StringLength(900)] string? Description,
    [StringLength(2000)] string? PartLocation,
    string? ProcedureHtml,
    [StringLength(500)] string? Annotation,
    [StringLength(200)] string? ModelNodeName,
    int? ModelAssetId,
    IReadOnlyList<AttachmentInput>? Attachments);

/// <summary>Result of saving a step: the step itself and the new training version.</summary>
public sealed record SaveStepResult(Trainings.StepDto Step, int Version);
