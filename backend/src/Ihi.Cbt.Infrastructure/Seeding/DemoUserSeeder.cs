using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Domain.Entities;
using Ihi.Cbt.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ihi.Cbt.Infrastructure.Seeding;

/// <summary>
/// Creates the demo accounts when they are missing (and fills in a missing
/// e-mail address on existing ones). Password hashes can only be
/// produced in .NET, which is why user seeding lives here and not in SQL.
/// </summary>
public static class DemoUserSeeder
{
    public static async Task SeedDemoUsersAsync(this IServiceProvider services, CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var options = scope.ServiceProvider.GetRequiredService<IOptions<DemoUserOptions>>().Value;
        if (!options.Enabled || options.Users.Count == 0)
        {
            return;
        }

        if (string.IsNullOrWhiteSpace(options.Password))
        {
            throw new InvalidOperationException("Seeding:DemoUsers:Password must be set when demo user seeding is enabled.");
        }

        var db = scope.ServiceProvider.GetRequiredService<CbtDbContext>();
        var passwords = scope.ServiceProvider.GetRequiredService<IPasswordService>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(DemoUserSeeder));

        foreach (var demo in options.Users)
        {
            var loginId = demo.LoginId.Trim().ToLowerInvariant();
            var existing = await db.Users.FirstOrDefaultAsync(u => u.LoginId == loginId, cancellationToken);
            if (existing is not null)
            {
                existing.Email ??= demo.Email;
                continue;
            }

            var user = new AppUser
            {
                LoginId = loginId,
                DisplayName = demo.DisplayName,
                Role = demo.Role,
                Organization = demo.Organization,
                Email = demo.Email,
                IsEnabled = true,
            };
            user.PasswordHash = passwords.Hash(user, options.Password);
            db.Users.Add(user);
            logger.LogInformation("Created demo user {LoginId} ({Role})", loginId, demo.Role);
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
