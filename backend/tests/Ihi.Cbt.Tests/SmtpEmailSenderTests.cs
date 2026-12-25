using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Infrastructure.Email;
using Microsoft.Extensions.Options;

namespace Ihi.Cbt.Tests;

/// <summary>The development pickup folder and the "not configured" guard of <see cref="SmtpEmailSender"/>.</summary>
public sealed class SmtpEmailSenderTests : IDisposable
{
    private readonly string folder = Path.Combine(Path.GetTempPath(), "cbt-mail-" + Guid.NewGuid().ToString("N"));

    public void Dispose()
    {
        if (Directory.Exists(folder))
        {
            Directory.Delete(folder, recursive: true);
        }
    }

    [Fact]
    public async Task Writes_messages_to_the_pickup_folder()
    {
        var sender = new SmtpEmailSender(Options.Create(new EmailOptions { From = "cbt@localhost", PickupDirectory = folder }));

        await sender.SendAsync(new EmailMessage("user@example.com", "Reset", "Open https://cbt.test/reset-password?token=abc"), CancellationToken.None);

        var file = Assert.Single(Directory.GetFiles(folder, "*.eml"));
        var content = await File.ReadAllTextAsync(file);
        Assert.Contains("user@example.com", content, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Refuses_to_send_without_configuration()
    {
        var sender = new SmtpEmailSender(Options.Create(new EmailOptions()));

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => sender.SendAsync(new EmailMessage("user@example.com", "x", "y"), CancellationToken.None));
    }
}
