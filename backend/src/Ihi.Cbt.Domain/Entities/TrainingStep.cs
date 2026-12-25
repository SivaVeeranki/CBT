using Ihi.Cbt.Domain.Common;
using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Domain.Entities;

/// <summary>
/// One part / step of a training in a given mode. <see cref="SequenceNo"/> is the
/// assembly order for every mode; disassembly is presented in reverse by the UI.
/// </summary>
public class TrainingStep : AuditableEntity
{
    public int Id { get; set; }

    public int TrainingId { get; set; }

    public Training Training { get; set; } = null!;

    public TrainingMode Mode { get; set; }

    public int SequenceNo { get; set; }

    public int? PartId { get; set; }

    public Part? Part { get; set; }

    /// <summary>Display name of the part. Copied from master data when the step is created.</summary>
    public string PartName { get; set; } = string.Empty;

    /// <summary>Plain-text description (Part Identification).</summary>
    public string? Description { get; set; }

    /// <summary>Plain-text location of the part in the module (Part Identification).</summary>
    public string? PartLocation { get; set; }

    /// <summary>Sanitised rich-text procedure document (Assembly / Disassembly).</summary>
    public string? ProcedureHtml { get; set; }

    /// <summary>Optional hotspot label shown next to the part in the 3D view.</summary>
    public string? Annotation { get; set; }

    /// <summary>Mesh / group name inside the GLB that represents this part.</summary>
    public string? ModelNodeName { get; set; }

    /// <summary>Optional model that replaces the training model for this step.</summary>
    public int? ModelAssetId { get; set; }

    public Asset? ModelAsset { get; set; }

    public bool IsEnabled { get; set; } = true;

    public ICollection<StepAttachment> Attachments { get; set; } = new List<StepAttachment>();
}
