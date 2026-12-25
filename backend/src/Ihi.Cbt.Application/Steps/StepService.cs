using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Application.Trainings;
using Ihi.Cbt.Domain.Entities;
using Ihi.Cbt.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Ihi.Cbt.Application.Steps;

/// <summary>Use cases for the steps of a training.</summary>
public sealed class StepService(
    ICbtDbContext db,
    ICurrentUser currentUser,
    IHtmlContentSanitizer sanitizer,
    TrainingContentWriter contentWriter)
{
    /// <summary>The Part Identification description is limited to ten lines, as in the approved design.</summary>
    public const int MaxDescriptionLines = 10;

    /// <summary>Adds a step at the end of a mode (administrators).</summary>
    public async Task<SaveStepResult> CreateAsync(int trainingId, TrainingMode mode, SaveStepRequest request, CancellationToken cancellationToken)
    {
        if (!currentUser.IsAdmin)
        {
            throw new ForbiddenException();
        }

        var training = await db.Trainings.AsNoTracking().FirstOrDefaultAsync(t => t.Id == trainingId, cancellationToken)
                       ?? throw new NotFoundException("Training", trainingId);

        var lastSequence = await db.TrainingSteps
            .Where(s => s.TrainingId == trainingId && s.Mode == mode)
            .MaxAsync(s => (int?)s.SequenceNo, cancellationToken) ?? 0;

        var step = new TrainingStep
        {
            TrainingId = trainingId,
            Mode = mode,
            SequenceNo = lastSequence + 1,
            IsEnabled = true,
        };

        await ApplyAsync(step, training.EngineId, request, cancellationToken);
        db.TrainingSteps.Add(step);

        var version = await contentWriter.SaveAsync(trainingId, $"{mode} step added: {step.PartName}", cancellationToken);
        return new SaveStepResult(await LoadDtoAsync(step.Id, cancellationToken), version);
    }

    /// <summary>Updates a step (managers and administrators).</summary>
    public async Task<SaveStepResult> UpdateAsync(int stepId, SaveStepRequest request, CancellationToken cancellationToken)
    {
        if (!currentUser.CanEditContent)
        {
            throw new ForbiddenException();
        }

        var step = await db.TrainingSteps
            .Include(s => s.Training)
            .Include(s => s.Attachments)
            .FirstOrDefaultAsync(s => s.Id == stepId, cancellationToken);

        // Managers only see (and therefore only edit) enabled steps of visible trainings.
        if (step is null || (!currentUser.IsAdmin && (!step.IsEnabled || !step.Training.IsVisibleToLearners)))
        {
            throw new NotFoundException("Step", stepId);
        }

        await ApplyAsync(step, step.Training.EngineId, request, cancellationToken);

        var version = await contentWriter.SaveAsync(step.TrainingId, $"{step.Mode} step updated: {step.PartName}", cancellationToken);
        return new SaveStepResult(await LoadDtoAsync(step.Id, cancellationToken), version);
    }

    /// <summary>Enables or disables a step (administrators).</summary>
    public async Task SetAvailabilityAsync(int stepId, bool isEnabled, CancellationToken cancellationToken)
    {
        if (!currentUser.IsAdmin)
        {
            throw new ForbiddenException();
        }

        var step = await db.TrainingSteps.FirstOrDefaultAsync(s => s.Id == stepId, cancellationToken)
                   ?? throw new NotFoundException("Step", stepId);

        step.IsEnabled = isEnabled;
        await db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>Copies the request onto the entity, honouring role and mode rules.</summary>
    private async Task ApplyAsync(TrainingStep step, int engineId, SaveStepRequest request, CancellationToken cancellationToken)
    {
        if (currentUser.IsAdmin)
        {
            await ApplyAdminFieldsAsync(step, engineId, request, cancellationToken);
        }

        if (step.Mode == TrainingMode.PartIdentification)
        {
            step.Description = ValidateDescription(request.Description);
            step.PartLocation = Normalize(request.PartLocation);
        }
        else
        {
            step.ProcedureHtml = sanitizer.Sanitize(request.ProcedureHtml);
        }

        await SyncAttachmentsAsync(step, request.Attachments ?? [], cancellationToken);
    }

    private async Task ApplyAdminFieldsAsync(TrainingStep step, int engineId, SaveStepRequest request, CancellationToken cancellationToken)
    {
        var partName = request.PartName.Trim();
        if (partName.Length == 0)
        {
            throw new RequestValidationException("partName", "Enter a part name.");
        }

        if (request.PartId is { } partId)
        {
            var partBelongsToEngine = await db.Parts.AnyAsync(
                p => p.Id == partId && p.Family.EngineId == engineId, cancellationToken);
            if (!partBelongsToEngine)
            {
                throw new RequestValidationException("partId", "The selected part does not belong to this engine.");
            }
        }

        if (request.ModelAssetId is { } modelAssetId)
        {
            var isModelOfTraining = await db.Assets.AnyAsync(
                a => a.Id == modelAssetId && a.TrainingId == step.TrainingId && a.Kind == AssetKind.Model, cancellationToken);
            if (!isModelOfTraining)
            {
                throw new RequestValidationException("modelAssetId", "The 3D model does not belong to this training.");
            }
        }

        step.PartId = request.PartId;
        step.PartName = partName;
        step.Annotation = Normalize(request.Annotation);
        step.ModelNodeName = Normalize(request.ModelNodeName);
        step.ModelAssetId = request.ModelAssetId;
    }

    /// <summary>
    /// Makes the step's attachments match the editor: removes missing ones,
    /// renames and re-orders existing ones and links newly uploaded documents.
    /// </summary>
    private async Task SyncAttachmentsAsync(TrainingStep step, IReadOnlyList<AttachmentInput> inputs, CancellationToken cancellationToken)
    {
        var keptIds = inputs.Where(i => i.AttachmentId.HasValue).Select(i => i.AttachmentId!.Value).ToHashSet();
        foreach (var removed in step.Attachments.Where(a => !keptIds.Contains(a.Id)).ToList())
        {
            step.Attachments.Remove(removed);
            db.StepAttachments.Remove(removed);
        }

        var newAssetIds = inputs.Where(i => i.AttachmentId is null).Select(i => i.AssetId).ToList();
        if (newAssetIds.Count > 0)
        {
            var validCount = await db.Assets.CountAsync(
                a => newAssetIds.Contains(a.Id) && a.TrainingId == step.TrainingId && a.Kind == AssetKind.Document,
                cancellationToken);
            if (validCount != newAssetIds.Distinct().Count())
            {
                throw new RequestValidationException("attachments", "One or more documents do not belong to this training.");
            }
        }

        var order = 1;
        foreach (var input in inputs)
        {
            var title = input.Title.Trim();
            if (title.Length == 0)
            {
                throw new RequestValidationException("attachments", "Every document needs a title.");
            }

            if (input.AttachmentId is { } attachmentId)
            {
                var existing = step.Attachments.FirstOrDefault(a => a.Id == attachmentId)
                               ?? throw new RequestValidationException("attachments", $"Attachment {attachmentId} is not part of this step.");
                existing.Title = title;
                existing.SortOrder = order++;
            }
            else
            {
                step.Attachments.Add(new StepAttachment { AssetId = input.AssetId, Title = title, SortOrder = order++ });
            }
        }
    }

    private static string? ValidateDescription(string? description)
    {
        var text = Normalize(description);
        if (text is not null && text.Split('\n').Length > MaxDescriptionLines)
        {
            throw new RequestValidationException("description", $"The description may have at most {MaxDescriptionLines} lines.");
        }

        return text;
    }

    private async Task<StepDto> LoadDtoAsync(int stepId, CancellationToken cancellationToken)
    {
        var step = await db.TrainingSteps
            .AsNoTracking()
            .Include(s => s.ModelAsset)
            .Include(s => s.Attachments).ThenInclude(a => a.Asset)
            .FirstAsync(s => s.Id == stepId, cancellationToken);
        return step.ToDto();
    }

    private static string? Normalize(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
