using Ihi.Cbt.Application.Assets;

namespace Ihi.Cbt.Api.Infrastructure;

internal static class FormFileExtensions
{
    /// <summary>Adapts an ASP.NET Core upload to the framework-free <see cref="UploadedFile"/>.</summary>
    public static UploadedFile ToUploadedFile(this IFormFile file) =>
        new(file.OpenReadStream(), file.FileName, file.Length);
}
