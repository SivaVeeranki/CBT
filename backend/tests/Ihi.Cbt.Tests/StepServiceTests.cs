using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Application.Steps;
using Ihi.Cbt.Domain.Entities;
using Ihi.Cbt.Domain.Enums;
using Ihi.Cbt.Infrastructure.Persistence;
using Ihi.Cbt.Tests.Support;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Ihi.Cbt.Tests;

/// <summary>Role and attachment rules of <see cref="StepService"/>, on the in-memory provider.</summary>
public sealed class StepServiceTests
{
    private readonly FakeCurrentUser user = new(UserRole.Admin);
    private readonly FakeTrainingWorkflow workflow = new();
    private readonly CbtDbContext db;

    public StepServiceTests()
    {
        var options = new DbContextOptionsBuilder<CbtDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        db = new CbtDbContext(options, user, TimeProvider.System);

        var engine = new Engine { Id = 1, Name = "1100G" };
        var training = new Training { Id = 10, Engine = engine, Title = "Fan Module", IsEnabled = true, IsPublished = true };
        db.Trainings.Add(training);
        db.Assets.Add(new Asset { Id = 100, TrainingId = 10, Kind = AssetKind.Document, OriginalFileName = "a.pdf", StoragePath = "a", ContentType = "application/pdf" });
        db.Assets.Add(new Asset { Id = 101, TrainingId = 10, Kind = AssetKind.Document, OriginalFileName = "b.pdf", StoragePath = "b", ContentType = "application/pdf" });
        db.TrainingSteps.Add(new TrainingStep
        {
            Id = 1000,
            TrainingId = 10,
            Mode = TrainingMode.Assembly,
            SequenceNo = 1,
            PartName = "Fan Blade",
            Annotation = "Original hotspot",
            IsEnabled = true,
            Attachments = { new StepAttachment { Id = 1, AssetId = 100, Title = "Old title", SortOrder = 1 } },
        });
        db.SaveChanges();
    }

    private StepService CreateService() =>
        new(db, user, new PassThroughSanitizer(), new TrainingContentWriter(db, workflow));

    private static SaveStepRequest Request(string partName = "Fan Blade", string? annotation = null, params AttachmentInput[] attachments) =>
        new(null, partName, null, null, "<p>Install</p>", annotation, null, null, attachments);

    [Fact]
    public async Task Manager_cannot_change_part_name_or_hotspot()
    {
        user.Role = UserRole.Manager;

        await CreateService().UpdateAsync(1000, Request("Renamed", "New hotspot"), CancellationToken.None);

        var step = await db.TrainingSteps.SingleAsync(s => s.Id == 1000);
        Assert.Equal("Fan Blade", step.PartName);
        Assert.Equal("Original hotspot", step.Annotation);
        Assert.Equal("<p>Install</p>", step.ProcedureHtml);
    }

    [Fact]
    public async Task Engineer_cannot_edit()
    {
        user.Role = UserRole.Engineer;

        await Assert.ThrowsAsync<ForbiddenException>(() => CreateService().UpdateAsync(1000, Request(), CancellationToken.None));
    }

    [Fact]
    public async Task Saving_syncs_attachments_and_bumps_the_version()
    {
        var result = await CreateService().UpdateAsync(
            1000,
            Request(attachments: [new AttachmentInput(null, 101, "Torque Values"), new AttachmentInput(1, 100, "Renamed")]),
            CancellationToken.None);

        Assert.Equal(2, result.Version);
        Assert.Collection(
            result.Step.Attachments,
            first => Assert.Equal(("Torque Values", 101), (first.Title, first.AssetId)),
            second => Assert.Equal(("Renamed", 100), (second.Title, second.AssetId)));
    }

    [Fact]
    public async Task Removed_attachments_are_deleted()
    {
        var result = await CreateService().UpdateAsync(1000, Request(), CancellationToken.None);

        Assert.Empty(result.Step.Attachments);
        Assert.Empty(db.StepAttachments);
    }

    [Fact]
    public async Task Create_appends_step_at_the_end_of_the_mode()
    {
        var result = await CreateService().CreateAsync(10, TrainingMode.Assembly, Request("Spacer For Fan Blade"), CancellationToken.None);

        Assert.Equal(2, result.Step.SequenceNo);
        Assert.Equal("Spacer For Fan Blade", result.Step.PartName);
    }

    [Fact]
    public async Task Part_identification_description_is_limited_to_ten_lines()
    {
        db.TrainingSteps.Add(new TrainingStep { Id = 2000, TrainingId = 10, Mode = TrainingMode.PartIdentification, SequenceNo = 1, PartName = "Fan Hub", IsEnabled = true });
        await db.SaveChangesAsync();
        var tooLong = string.Join('\n', Enumerable.Range(1, 11));

        await Assert.ThrowsAsync<RequestValidationException>(() => CreateService().UpdateAsync(
            2000, Request() with { Description = tooLong }, CancellationToken.None));
    }
}
