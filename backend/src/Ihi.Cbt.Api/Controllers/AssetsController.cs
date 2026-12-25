using Ihi.Cbt.Application.Assets;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;

namespace Ihi.Cbt.Api.Controllers;

/// <summary>Streams models and documents from the shared folder.</summary>
[ApiController]
[Route("api/assets")]
public sealed class AssetsController(AssetService assets) : ControllerBase
{
    /// <summary>
    /// Returns the file content. Supports HTTP range requests, so large GLB files
    /// can be resumed. Assets never change once stored, so they are cached by the browser.
    /// </summary>
    /// <param name="assetId">Asset id.</param>
    /// <param name="download">True to send the file as an attachment instead of inline.</param>
    /// <param name="cancellationToken">Request cancellation.</param>
    [HttpGet("{assetId:int}/content")]
    [ProducesResponseType(typeof(FileResult), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Content(int assetId, [FromQuery] bool download, CancellationToken cancellationToken)
    {
        var file = await assets.GetDownloadAsync(assetId, cancellationToken);

        Response.Headers.CacheControl = "private, max-age=31536000, immutable";

        return PhysicalFile(
            file.PhysicalPath,
            file.ContentType,
            download ? file.FileName : null,
            lastModified: null,
            entityTag: new EntityTagHeaderValue($"\"{file.ChecksumSha256}\""),
            enableRangeProcessing: true);
    }
}
