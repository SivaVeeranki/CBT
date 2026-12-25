namespace Ihi.Cbt.Domain.Enums;

/// <summary>Application roles. Stored in CBT_USER.ROLE_CODE.</summary>
public enum UserRole
{
    /// <summary>Learner. Read-only access to published trainings.</summary>
    Engineer,

    /// <summary>IHI content owner. Edits descriptions, procedures and attachments.</summary>
    Manager,

    /// <summary>Cyient administrator. Full control including master data, models and publishing.</summary>
    Admin,
}
