using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Application.Common;

/// <summary>Translation between <see cref="TrainingMode"/> and the MODE_CODE column values.</summary>
public static class TrainingModeCodes
{
    public const string PartIdentification = "PART_ID";
    public const string Assembly = "ASSEMBLY";
    public const string Disassembly = "DISASSEMBLY";

    public static string ToCode(TrainingMode mode) => mode switch
    {
        TrainingMode.PartIdentification => PartIdentification,
        TrainingMode.Assembly => Assembly,
        TrainingMode.Disassembly => Disassembly,
        _ => throw new ArgumentOutOfRangeException(nameof(mode), mode, "Unknown training mode."),
    };

    public static TrainingMode FromCode(string code) => code switch
    {
        PartIdentification => TrainingMode.PartIdentification,
        Assembly => TrainingMode.Assembly,
        Disassembly => TrainingMode.Disassembly,
        _ => throw new ArgumentOutOfRangeException(nameof(code), code, "Unknown training mode code."),
    };
}
