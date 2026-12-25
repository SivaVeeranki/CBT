using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Application.MasterData;
using Ihi.Cbt.Application.Trainings;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Ihi.Cbt.Api.Controllers;

/// <summary>Engine models, part families and parts.</summary>
[ApiController]
[Route("api/master-data")]
public sealed class MasterDataController(MasterDataService masterData) : ControllerBase
{
    // ---------------------------------------------------------------- Engines

    /// <summary>All engine models.</summary>
    [HttpGet("engines")]
    public Task<IReadOnlyList<EngineDto>> Engines(CancellationToken cancellationToken) =>
        masterData.ListEnginesAsync(cancellationToken);

    [HttpPost("engines")]
    [Authorize(Policy = Policies.Administrator)]
    public Task<EngineDto> CreateEngine(SaveEngineRequest request, CancellationToken cancellationToken) =>
        masterData.SaveEngineAsync(null, request, cancellationToken);

    [HttpPut("engines/{id:int}")]
    [Authorize(Policy = Policies.Administrator)]
    public Task<EngineDto> UpdateEngine(int id, SaveEngineRequest request, CancellationToken cancellationToken) =>
        masterData.SaveEngineAsync(id, request, cancellationToken);

    [HttpPut("engines/{id:int}/availability")]
    [Authorize(Policy = Policies.Administrator)]
    public async Task<IActionResult> SetEngineAvailability(int id, AvailabilityRequest request, CancellationToken cancellationToken)
    {
        await masterData.SetEngineAvailabilityAsync(id, request.IsEnabled, cancellationToken);
        return NoContent();
    }

    // ---------------------------------------------------------- Part families

    /// <summary>Part families, optionally for one engine.</summary>
    [HttpGet("part-families")]
    public Task<IReadOnlyList<PartFamilyDto>> Families([FromQuery] int? engineId, CancellationToken cancellationToken) =>
        masterData.ListFamiliesAsync(engineId, cancellationToken);

    [HttpPost("part-families")]
    [Authorize(Policy = Policies.Administrator)]
    public Task<PartFamilyDto> CreateFamily(SavePartFamilyRequest request, CancellationToken cancellationToken) =>
        masterData.SaveFamilyAsync(null, request, cancellationToken);

    [HttpPut("part-families/{id:int}")]
    [Authorize(Policy = Policies.Administrator)]
    public Task<PartFamilyDto> UpdateFamily(int id, SavePartFamilyRequest request, CancellationToken cancellationToken) =>
        masterData.SaveFamilyAsync(id, request, cancellationToken);

    [HttpPut("part-families/{id:int}/availability")]
    [Authorize(Policy = Policies.Administrator)]
    public async Task<IActionResult> SetFamilyAvailability(int id, AvailabilityRequest request, CancellationToken cancellationToken)
    {
        await masterData.SetFamilyAvailabilityAsync(id, request.IsEnabled, cancellationToken);
        return NoContent();
    }

    // ------------------------------------------------------------------ Parts

    /// <summary>Parts, optionally for one engine.</summary>
    [HttpGet("parts")]
    public Task<IReadOnlyList<PartDto>> Parts([FromQuery] int? engineId, CancellationToken cancellationToken) =>
        masterData.ListPartsAsync(engineId, cancellationToken);

    [HttpPost("parts")]
    [Authorize(Policy = Policies.Administrator)]
    public Task<PartDto> CreatePart(SavePartRequest request, CancellationToken cancellationToken) =>
        masterData.SavePartAsync(null, request, cancellationToken);

    [HttpPut("parts/{id:int}")]
    [Authorize(Policy = Policies.Administrator)]
    public Task<PartDto> UpdatePart(int id, SavePartRequest request, CancellationToken cancellationToken) =>
        masterData.SavePartAsync(id, request, cancellationToken);

    [HttpPut("parts/{id:int}/availability")]
    [Authorize(Policy = Policies.Administrator)]
    public async Task<IActionResult> SetPartAvailability(int id, AvailabilityRequest request, CancellationToken cancellationToken)
    {
        await masterData.SetPartAvailabilityAsync(id, request.IsEnabled, cancellationToken);
        return NoContent();
    }
}
