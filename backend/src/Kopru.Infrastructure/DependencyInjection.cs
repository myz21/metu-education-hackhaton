using Kopru.Application.Abstractions;
using Kopru.Infrastructure.Ml;
using Kopru.Infrastructure.Persistence;
using Kopru.Infrastructure.Realtime;
using Kopru.Infrastructure.Suffixes;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Kopru.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config)
    {
        // Veritabanı: geliştirmede bellek içi, docker-compose ile PostgreSQL
        var connection = config.GetConnectionString("Kopru");
        services.AddDbContext<AppDbContext>(o =>
        {
            if (config.GetValue<bool>("Database:UseInMemory") || string.IsNullOrEmpty(connection))
                o.UseInMemoryDatabase("kopru");
            else
                o.UseNpgsql(connection);
        });
        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<AppDbContext>());

        // ML servisi: Ml:UseMock=true iken sahte, değilse Python servisine HTTP
        if (config.GetValue("Ml:UseMock", true))
            services.AddScoped<IMlService, MockMlService>();
        else
            services.AddHttpClient<IMlService, HttpMlService>(c =>
            {
                c.BaseAddress = new Uri(config["Ml:BaseUrl"] ?? "http://localhost:8000/ml/");
                c.Timeout = TimeSpan.FromSeconds(60); // LLM uyarlaması uzun sürebilir
            });

        // Ek Köprüsü alıştırma bankası (data/seed/suffix_exercises.json): bir kez okunur
        services.AddSingleton(_ => SeedFiles.LoadBank());
        services.AddSingleton<IPasswordHasher, Auth.IdentityPasswordHasher>();
        services.AddSingleton<ITokenService, Auth.JwtTokenService>();

        services.AddSignalR();
        services.AddScoped<IClassNotifier, SignalRClassNotifier>();
        return services;
    }
}
