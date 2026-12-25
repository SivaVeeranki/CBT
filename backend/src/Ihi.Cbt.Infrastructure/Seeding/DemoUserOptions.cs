using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Infrastructure.Seeding;

/// <summary>
/// Binds "Seeding:DemoUsers". Development only: creates the three demo
/// accounts from the prototype so the application can be tried end to end.
/// </summary>
public sealed class DemoUserOptions
{
    public const string SectionName = "Seeding:DemoUsers";

    public bool Enabled { get; set; }

    /// <summary>Initial password for every demo account.</summary>
    public string Password { get; set; } = string.Empty;

    public List<DemoUser> Users { get; set; } = [];

    public sealed class DemoUser
    {
        public string LoginId { get; set; } = string.Empty;

        public string DisplayName { get; set; } = string.Empty;

        public UserRole Role { get; set; }

        public string? Organization { get; set; }

        /// <summary>Receives password reset e-mails (written to the pickup folder in development).</summary>
        public string? Email { get; set; }
    }
}
