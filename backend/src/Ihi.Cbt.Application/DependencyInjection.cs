using Ihi.Cbt.Application.Assets;
using Ihi.Cbt.Application.Auth;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Application.Completions;
using Ihi.Cbt.Application.MasterData;
using Ihi.Cbt.Application.Steps;
using Ihi.Cbt.Application.Trainings;
using Microsoft.Extensions.DependencyInjection;

namespace Ihi.Cbt.Application;

public static class DependencyInjection
{
    /// <summary>Registers the application use cases.</summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddSingleton(TimeProvider.System);

        services.AddScoped<TrainingContentWriter>();
        services.AddScoped<AuthService>();
        services.AddScoped<PasswordResetService>();
        services.AddScoped<AssetService>();
        services.AddScoped<TrainingService>();
        services.AddScoped<StepService>();
        services.AddScoped<MasterDataService>();
        services.AddScoped<CompletionService>();

        return services;
    }
}
