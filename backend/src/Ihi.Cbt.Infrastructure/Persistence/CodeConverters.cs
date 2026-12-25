using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Domain.Enums;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Ihi.Cbt.Infrastructure.Persistence;

/// <summary>Converters between enums and the nvarchar code columns.</summary>
internal static class CodeConverters
{
    public static readonly ValueConverter<TrainingMode, string> TrainingMode =
        new(v => TrainingModeCodes.ToCode(v), v => TrainingModeCodes.FromCode(v));

    // ENGINEER / MANAGER / ADMIN
    public static readonly ValueConverter<UserRole, string> UserRole =
        new(v => v.ToString().ToUpperInvariant(), v => Enum.Parse<UserRole>(v, true));

    // MODEL / DOCUMENT / IMAGE
    public static readonly ValueConverter<AssetKind, string> AssetKind =
        new(v => v.ToString().ToUpperInvariant(), v => Enum.Parse<AssetKind>(v, true));
}
