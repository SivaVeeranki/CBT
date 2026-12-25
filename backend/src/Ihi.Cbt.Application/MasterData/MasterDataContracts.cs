using System.ComponentModel.DataAnnotations;

namespace Ihi.Cbt.Application.MasterData;

public sealed record EngineDto(int Id, string Name, bool IsEnabled);

public sealed record PartFamilyDto(int Id, string Name, int EngineId, string EngineName, bool IsEnabled);

public sealed record PartDto(int Id, string Name, int FamilyId, string FamilyName, int EngineId, string EngineName, bool IsEnabled);

public sealed record SaveEngineRequest([Required, StringLength(100)] string Name);

public sealed record SavePartFamilyRequest(
    [Range(1, int.MaxValue)] int EngineId,
    [Required, StringLength(150)] string Name);

public sealed record SavePartRequest(
    [Range(1, int.MaxValue)] int FamilyId,
    [Required, StringLength(200)] string Name);
