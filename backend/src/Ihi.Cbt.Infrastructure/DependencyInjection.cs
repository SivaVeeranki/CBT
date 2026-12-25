using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Assets;
using Ihi.Cbt.Application.Auth;
using Ihi.Cbt.Infrastructure.Content;
using Ihi.Cbt.Infrastructure.Email;
using Ihi.Cbt.Infrastructure.Persistence;
using Ihi.Cbt.Infrastructure.Security;
using Ihi.Cbt.Infrastructure.Seeding;
using Ihi.Cbt.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Ihi.Cbt.Infrastructure;

public static class DependencyInjection
{
    /// <summary>Registers data access (SQL Server or Oracle, per Database:Provider), storage and security services.</summary>
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<StorageOptions>()
            .Bind(configuration.GetSection(StorageOptions.SectionName))
            .Validate(o => !string.IsNullOrWhiteSpace(o.RootPath), "Storage:RootPath must be configured.")
            .ValidateOnStart();

        services.AddOptions<JwtOptions>()
            .Bind(configuration.GetSection(JwtOptions.SectionName))
            .Validate(o => o.SigningKey.Length >= 32, "Jwt:SigningKey must be at least 32 characters.")
            .ValidateOnStart();

        services.AddOptions<PasswordResetOptions>()
            .Bind(configuration.GetSection(PasswordResetOptions.SectionName))
            .Validate(o => Uri.TryCreate(o.ResetPageUrl, UriKind.Absolute, out _), "PasswordReset:ResetPageUrl must be an absolute URL.")
            .Validate(o => o.TokenLifetimeMinutes is >= 5 and <= 1440, "PasswordReset:TokenLifetimeMinutes must be 5 to 1440.")
            .ValidateOnStart();

        services.Configure<EmailOptions>(configuration.GetSection(EmailOptions.SectionName));

        services.Configure<DemoUserOptions>(configuration.GetSection(DemoUserOptions.SectionName));

        // Database:Provider switches between SQL Server (default) and Oracle.
        var database = configuration.GetSection(DatabaseOptions.SectionName).Get<DatabaseOptions>() ?? new DatabaseOptions();
        if (database.Validate() is { } databaseError)
        {
            throw new InvalidOperationException(databaseError);
        }

        services.AddSingleton(database);

        var connectionString = configuration.GetConnectionString(database.ConnectionStringName)
                               ?? throw new InvalidOperationException(
                                   $"Connection string '{database.ConnectionStringName}' is missing (Database:Provider is '{database.Provider}').");

        if (database.IsOracle)
        {
            services.AddDbContext<CbtDbContext>(options => options.UseOracle(
                connectionString,
                oracle => oracle.UseOracleSQLCompatibility(OracleSQLCompatibility.DatabaseVersion19)));
            services.AddScoped<ITrainingWorkflow, OracleTrainingWorkflow>();
        }
        else
        {
            services.AddDbContext<CbtDbContext>(options => options.UseSqlServer(connectionString));
            services.AddScoped<ITrainingWorkflow, SqlServerTrainingWorkflow>();
        }

        services.AddScoped<ICbtDbContext>(provider => provider.GetRequiredService<CbtDbContext>());
        services.AddSingleton<IFileStorage, SharedFolderFileStorage>();
        services.AddSingleton<IHtmlContentSanitizer, HtmlContentSanitizer>();
        services.AddSingleton<ITokenService, JwtTokenService>();
        services.AddSingleton<IPasswordService, PasswordService>();
        services.AddSingleton<IEmailSender, SmtpEmailSender>();

        return services;
    }

    /// <summary>Health checks for the database and the shared folder (exposed at /api/health).</summary>
    public static IHealthChecksBuilder AddInfrastructureHealthChecks(this IHealthChecksBuilder builder) =>
        builder
            .AddDbContextCheck<CbtDbContext>("database", HealthStatus.Unhealthy, ["ready"])
            .AddCheck<StorageHealthCheck>("shared-folder", HealthStatus.Unhealthy, ["ready"]);
}
