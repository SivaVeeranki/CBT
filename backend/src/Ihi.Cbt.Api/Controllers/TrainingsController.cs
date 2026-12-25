using Ihi.Cbt.Api.Infrastructure;
using Ihi.Cbt.Application.Assets;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Application.Completions;
using Ihi.Cbt.Application.Steps;
using Ihi.Cbt.Application.Trainings;
using Ihi.Cbt.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Ihi.Cbt.Api.Controllers;

/// <summary>Training library, training headers, models, steps and completions.</summary>
[ApiController]
[Route("api/trainings")]
public sealed class TrainingsController(
    TrainingService trainings,
    StepService steps,
    AssetService assets,
    CompletionService completions) : ControllerBase
{
    /// <summary>Lists the trainings visible to the signed-in user.</summary>
    /// <param name="search">Optional words that must all appear in the title.</param>
    /// <param name="cancellationToken">Request cancellation.</param>
    [HttpGet]
    public Task<IReadOnlyList<TrainingSummaryDto>> List([FromQuery] string? search, CancellationToken cancellationToken) =>
        trainings.ListAsync(search, cancellationToken);

    /// <summary>Returns a training with all its steps.</summary>
    [HttpGet("{trainingId:int}")]
    public Task<TrainingDetailDto> Get(int trainingId, CancellationToken cancellationToken) =>
        trainings.GetAsync(trainingId, cancellationToken);

    /// <summary>Creates a new, unpublished training.</summary>
    [HttpPost]
    [Authorize(Policy = Policies.Administrator)]
    [ProducesResponseType<TrainingDetailDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<TrainingDetailDto>> Create(CreateTrainingRequest request, CancellationToken cancellationToken)
    {
        var created = await trainings.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(Get), new { trainingId = created.Id }, created);
    }

    /// <summary>Updates title, description and engine model. Starts a new version.</summary>
    [HttpPut("{trainingId:int}")]
    [Authorize(Policy = Policies.ContentEditor)]
    public Task<VersionResult> Update(int trainingId, UpdateTrainingRequest request, CancellationToken cancellationToken) =>
        trainings.UpdateAsync(trainingId, request, cancellationToken);

    /// <summary>Enables or disables the training for learners.</summary>
    [HttpPut("{trainingId:int}/availability")]
    [Authorize(Policy = Policies.Administrator)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> SetAvailability(int trainingId, AvailabilityRequest request, CancellationToken cancellationToken)
    {
        await trainings.SetAvailabilityAsync(trainingId, request.IsEnabled, cancellationToken);
        return NoContent();
    }

    /// <summary>Publishes the training. Both procedures need at least one enabled step.</summary>
    [HttpPost("{trainingId:int}/publish")]
    [Authorize(Policy = Policies.Administrator)]
    [ProducesResponseType<VersionResult>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<VersionResult> Publish(int trainingId, CancellationToken cancellationToken) =>
        trainings.PublishAsync(trainingId, cancellationToken);

    /// <summary>Uploads the main GLB model (Draco compression supported).</summary>
    [HttpPut("{trainingId:int}/model")]
    [Authorize(Policy = Policies.Administrator)]
    [Consumes("multipart/form-data")]
    [DisableRequestSizeLimit]
    public Task<VersionResult> ReplaceModel(int trainingId, IFormFile file, CancellationToken cancellationToken) =>
        trainings.ReplaceModelAsync(trainingId, file.ToUploadedFile(), cancellationToken);

    /// <summary>Uploads the image shown on the training card.</summary>
    [HttpPut("{trainingId:int}/thumbnail")]
    [Authorize(Policy = Policies.Administrator)]
    [Consumes("multipart/form-data")]
    public Task<AssetDto> ReplaceThumbnail(int trainingId, IFormFile file, CancellationToken cancellationToken) =>
        trainings.ReplaceThumbnailAsync(trainingId, file.ToUploadedFile(), cancellationToken);

    /// <summary>
    /// Uploads a document or a step model before the step is saved. The returned
    /// asset id is then sent with the step (attachments / modelAssetId).
    /// </summary>
    [HttpPost("{trainingId:int}/assets")]
    [Authorize(Policy = Policies.ContentEditor)]
    [Consumes("multipart/form-data")]
    [DisableRequestSizeLimit]
    public Task<AssetDto> UploadAsset(int trainingId, [FromQuery] AssetKind kind, IFormFile file, CancellationToken cancellationToken) =>
        assets.UploadAsync(trainingId, kind, file.ToUploadedFile(), cancellationToken);

    /// <summary>Adds a step at the end of the given mode.</summary>
    [HttpPost("{trainingId:int}/steps/{mode}")]
    [Authorize(Policy = Policies.Administrator)]
    public Task<SaveStepResult> CreateStep(int trainingId, TrainingMode mode, SaveStepRequest request, CancellationToken cancellationToken) =>
        steps.CreateAsync(trainingId, mode, request, cancellationToken);

    /// <summary>Modes of the training completed by the signed-in user.</summary>
    [HttpGet("{trainingId:int}/completions/me")]
    public Task<IReadOnlyList<CompletionDto>> MyCompletions(int trainingId, CancellationToken cancellationToken) =>
        completions.GetMineAsync(trainingId, cancellationToken);

    /// <summary>Marks a mode of the training as completed by the signed-in user.</summary>
    [HttpPost("{trainingId:int}/completions/{mode}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Complete(int trainingId, TrainingMode mode, CancellationToken cancellationToken)
    {
        await completions.RecordAsync(trainingId, mode, cancellationToken);
        return NoContent();
    }
}
