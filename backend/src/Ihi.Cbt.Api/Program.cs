using Ihi.Cbt.Api.Infrastructure;
using Ihi.Cbt.Application;
using Ihi.Cbt.Infrastructure;
using Ihi.Cbt.Infrastructure.Seeding;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;

var builder = WebApplication.CreateBuilder(args);

builder.Services
    .AddApplication()
    .AddInfrastructure(builder.Configuration)
    .AddApi(builder.Configuration);

var app = builder.Build();

app.UseExceptionHandler();

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

// Swagger is always on in Development and can be switched on elsewhere (Swagger:Enabled).
if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Swagger:Enabled"))
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("v1/swagger.json", "IHI CBT API v1");
        options.DocumentTitle = "IHI CBT API";
    });
}

app.Use(async (context, next) =>
{
    // Baseline security headers for every API response.
    context.Response.Headers.XContentTypeOptions = "nosniff";
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    await next();
});

app.UseCors(ApiServiceCollectionExtensions.CorsPolicy);
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers();
app.MapHealthChecks("/api/health", new HealthCheckOptions { ResponseWriter = HealthResponseWriter.WriteAsync })
    .AllowAnonymous();

if (app.Environment.IsDevelopment())
{
    await app.Services.SeedDemoUsersAsync();
}

await app.RunAsync();
