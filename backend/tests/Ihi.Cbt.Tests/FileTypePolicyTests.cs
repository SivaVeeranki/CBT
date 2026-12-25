using System.Text;
using Ihi.Cbt.Application.Assets;
using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Tests;

public sealed class FileTypePolicyTests
{
    private static readonly byte[] GlbHeader = [.. "glTF"u8, 2, 0, 0, 0];
    private static readonly byte[] PdfHeader = Encoding.ASCII.GetBytes("%PDF-1.7");

    [Fact]
    public void Accepts_glb_model_with_gltf_magic()
    {
        var error = FileTypePolicy.Validate(AssetKind.Model, "fan-module.glb", GlbHeader, out var contentType);

        Assert.Null(error);
        Assert.Equal("model/gltf-binary", contentType);
    }

    [Fact]
    public void Rejects_renamed_file_whose_bytes_do_not_match()
    {
        var error = FileTypePolicy.Validate(AssetKind.Model, "fan-module.glb", "MZ\x90\0"u8, out _);

        Assert.NotNull(error);
    }

    [Theory]
    [InlineData("manual.pdf")]
    [InlineData("MANUAL.PDF")]
    public void Accepts_pdf_documents_case_insensitively(string fileName)
    {
        Assert.Null(FileTypePolicy.Validate(AssetKind.Document, fileName, PdfHeader, out var contentType));
        Assert.Equal("application/pdf", contentType);
    }

    [Fact]
    public void Rejects_extensions_outside_the_allow_list()
    {
        Assert.NotNull(FileTypePolicy.Validate(AssetKind.Document, "script.exe", PdfHeader, out _));
        Assert.NotNull(FileTypePolicy.Validate(AssetKind.Model, "model.pdf", PdfHeader, out _));
    }
}
