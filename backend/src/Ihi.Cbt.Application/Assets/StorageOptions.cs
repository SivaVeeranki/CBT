namespace Ihi.Cbt.Application.Assets;

/// <summary>Binds the "Storage" configuration section.</summary>
public sealed class StorageOptions
{
    public const string SectionName = "Storage";

    /// <summary>
    /// Root folder for uploaded files, for example \\fileserver\IHI-CBT\assets.
    /// The IIS application pool identity needs modify rights on it.
    /// </summary>
    public string RootPath { get; set; } = string.Empty;

    public int MaxModelSizeMb { get; set; } = 500;

    public int MaxDocumentSizeMb { get; set; } = 50;

    public int MaxImageSizeMb { get; set; } = 10;
}
