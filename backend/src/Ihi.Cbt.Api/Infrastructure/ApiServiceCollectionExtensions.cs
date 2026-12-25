using System.Reflection;
using System.Text.Json.Serialization;
using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Assets;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Infrastructure;
using Ihi.Cbt.Infrastructure.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

namespace Ihi.Cbt.Api.Infrastructure;

/// <summary>Registration of the web-host concerns: MVC, security, rate limits, CORS, Swagger and upload limits.</summary>
internal static class ApiServiceCollectionExtensions
{
    public const string CorsPolicy = "CbtWeb";

    public static IServiceCollection AddApi(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, HttpCurrentUser>();

        services.AddControllers()
            .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

        services.AddProblemDetails();
        services.AddExceptionHandler<AppExceptionHandler>();
        services.AddHealthChecks().AddInfrastructureHealthChecks();

        services.AddCbtAuthentication();
        services.AddCbtRateLimiting();
        services.AddCbtCors(configuration);
        services.AddCbtSwagger();
        services.AddUploadLimits(configuration);

        return services;
    }

    private static void AddCbtAuthentication(this IServiceCollection services)
    {
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();

        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtOptions>>((bearer, jwt) =>
            {
                // Keep the short claim names ("sub", "role") exactly as issued.
                bearer.MapInboundClaims = false;
                bearer.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidIssuer = jwt.Value.Issuer,
                    ValidAudience = jwt.Value.Audience,
                    IssuerSigningKey = jwt.Value.CreateSigningKey(),
                    NameClaimType = CbtClaimTypes.Name,
                    RoleClaimType = CbtClaimTypes.Role,
                    ClockSkew = TimeSpan.FromMinutes(1),
                };
            });

        services.AddAuthorizationBuilder()
            // Secure by default: every endpoint needs a signed-in user unless marked [AllowAnonymous].
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
            .AddPolicy(Policies.ContentEditor, p => p.RequireRole(Roles.Manager, Roles.Admin))
            .AddPolicy(Policies.Administrator, p => p.RequireRole(Roles.Admin));
    }

    private static void AddCbtCors(this IServiceCollection services, IConfiguration configuration)
    {
        var origins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
        services.AddCors(options => options.AddPolicy(CorsPolicy, policy =>
        {
            if (origins.Length > 0)
            {
                policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod();
            }
        }));
    }

    private static void AddCbtSwagger(this IServiceCollection services)
    {
        services.AddEndpointsApiExplorer();
        services.AddSwaggerGen(options =>
        {
            options.SwaggerDoc("v1", new OpenApiInfo
            {
                Title = "IHI CBT API",
                Version = "v1",
                Description = "REST API of the IHI Computer Based Training application.",
            });

            options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                Description = "Paste the access token returned by POST /api/auth/login.",
            });
            options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
            {
                [new OpenApiSecuritySchemeReference("Bearer", document)] = [],
            });

            // XML comments of the API and Application assemblies become Swagger descriptions.
            foreach (var assembly in new[] { Assembly.GetExecutingAssembly(), typeof(TrainingContentWriter).Assembly })
            {
                var xml = Path.Combine(AppContext.BaseDirectory, $"{assembly.GetName().Name}.xml");
                if (File.Exists(xml))
                {
                    options.IncludeXmlComments(xml);
                }
            }
        });
    }

    /// <summary>GLB models can be large: raise the body limits to the configured model size.</summary>
    private static void AddUploadLimits(this IServiceCollection services, IConfiguration configuration)
    {
        var storage = configuration.GetSection(StorageOptions.SectionName).Get<StorageOptions>() ?? new StorageOptions();
        var maxBytes = (long)Math.Max(storage.MaxModelSizeMb, storage.MaxDocumentSizeMb) * 1024 * 1024 + 1024 * 1024;

        services.Configure<FormOptions>(o => o.MultipartBodyLengthLimit = maxBytes);
        services.Configure<IISServerOptions>(o => o.MaxRequestBodySize = maxBytes);
        services.Configure<Microsoft.AspNetCore.Server.Kestrel.Core.KestrelServerOptions>(o => o.Limits.MaxRequestBodySize = maxBytes);
    }
}
