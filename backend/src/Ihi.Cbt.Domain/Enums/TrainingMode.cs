namespace Ihi.Cbt.Domain.Enums;

/// <summary>
/// The three ways a learner works through a training module.
/// Stored in MODE_CODE as PART_ID / ASSEMBLY / DISASSEMBLY.
/// </summary>
public enum TrainingMode
{
    /// <summary>Learn what each part is and where it sits in the module.</summary>
    PartIdentification,

    /// <summary>Step-based guided assembly.</summary>
    Assembly,

    /// <summary>Assembly sequence played in reverse.</summary>
    Disassembly,
}
