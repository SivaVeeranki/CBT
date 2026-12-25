using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Application.Steps;
using Ihi.Cbt.Application.Trainings;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Ihi.Cbt.Api.Controllers;

/// <summary>Editing of individual training steps.</summary>
[ApiController]
[Route("api/steps")]
public sealed class StepsController(StepService steps) : ControllerBase
{
    /// <summary>Saves step content and attachments. Starts a new training version.</summary>
    [HttpPut("{stepId:int}")]
    [Authorize(Policy = Policies.ContentEditor)]
    public Task<SaveStepResult> Update(int stepId, SaveStepRequest request, CancellationToken cancellationToken) =>
        steps.UpdateAsync(stepId, request, cancellationToken);

    /// <summary>Enables or disables a step.</summary>
    [HttpPut("{stepId:int}/availability")]
    [Authorize(Policy = Policies.Administrator)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> SetAvailability(int stepId, AvailabilityRequest request, CancellationToken cancellationToken)
    {
        await steps.SetAvailabilityAsync(stepId, request.IsEnabled, cancellationToken);
        return NoContent();
    }
}
