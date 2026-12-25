using System.Text;
using Ihi.Cbt.Application.Assets;
using Ihi.Cbt.Infrastructure.Storage;
using Microsoft.Extensions.Options;

namespace Ihi.Cbt.Tests;

public sealed class SharedFolderFileStorageTests : IDisposable
{
    private readonly string root = Path.Combine(Path.GetTempPath(), "cbt-storage-" + Guid.NewGuid().ToString("N"));
    private readonly SharedFolderFileStorage storage;

    public SharedFolderFileStorageTests()
    {
        storage = new SharedFolderFileStorage(Options.Create(new StorageOptions { RootPath = root }));
    }

    [Fact]
    public async Task Saves_file_with_generated_name_and_checksum()
    {
        await using var content = new MemoryStream(Encoding.UTF8.GetBytes("hello"));

        var stored = await storage.SaveAsync(content, "trainings/7/documents", ".PDF", CancellationToken.None);

        Assert.StartsWith("trainings/7/documents/", stored.RelativePath, StringComparison.Ordinal);
        Assert.EndsWith(".pdf", stored.RelativePath, StringComparison.Ordinal);
        Assert.Equal(5, stored.SizeBytes);
        Assert.Equal("2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824", stored.ChecksumSha256);
        Assert.True(storage.Exists(stored.RelativePath));
    }

    [Theory]
    [InlineData("../outside.txt")]
    [InlineData("trainings/../../outside.txt")]
    public void Rejects_paths_outside_the_root(string relativePath) =>
        Assert.Throws<InvalidOperationException>(() => storage.GetPhysicalPath(relativePath));

    public void Dispose()
    {
        if (Directory.Exists(root))
        {
            Directory.Delete(root, recursive: true);
        }
    }
}
