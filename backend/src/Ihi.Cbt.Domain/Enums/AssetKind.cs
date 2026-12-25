namespace Ihi.Cbt.Domain.Enums;

/// <summary>Category of a file kept on the shared folder.</summary>
public enum AssetKind
{
    /// <summary>GLB / glTF 3D model (optionally Draco compressed).</summary>
    Model,

    /// <summary>Reference document attached to a step (PDF, Word, image).</summary>
    Document,

    /// <summary>Training thumbnail shown on the library card.</summary>
    Image,
}
