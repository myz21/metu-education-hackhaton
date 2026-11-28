using System.Text.Json.Serialization;
using Kopru.Api.Data;
using Kopru.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;

// .env (kopru/.env) → environment, before configuration is built. Real environment variables win.
var envFile = DotEnv.Load(Directory.GetCurrentDirectory(), AppContext.BaseDirectory);
// Friendly .env names → ASP.NET configuration keys
foreach (var (friendly, key) in new[] { ("LLM_PROVIDER", "Llm__Provider"), ("GEMINI_MODEL", "Gemini__Model"), ("DEMO_CACHE_ONLY", "Demo__CacheOnly") })
{
    var v = Environment.GetEnvironmentVariable(friendly);
    if (!string.IsNullOrWhiteSpace(v) && string.IsNullOrEmpty(Environment.GetEnvironmentVariable(key)))
        Environment.SetEnvironmentVariable(key, v);
}

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

builder.Services.Configure<LlmOptions>(cfg.GetSection("Llm"));
builder.Services.Configure<GeminiOptions>(cfg.GetSection("Gemini"));

builder.Services.Configure<AnthropicOptions>(cfg.GetSection("Anthropic"));
builder.Services.Configure<MorphOptions>(cfg.GetSection("Morph"));
builder.Services.Configure<AdaptationOptions>(cfg.GetSection("Adaptation"));
builder.Services.Configure<DemoOptions>(cfg.GetSection("Demo"));
builder.Services.Configure<SignOptions>(cfg.GetSection("Signs"));

var paths = new KopruPaths(Path.Combine(builder.Environment.ContentRootPath, cfg["Paths:Data"] ?? "../../data"));
Directory.CreateDirectory(paths.Signs);
Directory.CreateDirectory(paths.Pictograms);
builder.Services.AddSingleton(paths);
builder.Services.AddSingleton(_ => Lexicon.Load(paths));
builder.Services.AddSingleton(new PromptStore());
builder.Services.AddSingleton<KnowledgeService>();

var conn = cfg.GetConnectionString("Default") ?? "Data Source=kopru.db";
builder.Services.AddDbContextFactory<KopruDbContext>(o => o.UseSqlite(conn));
builder.Services.AddScoped(sp => sp.GetRequiredService<IDbContextFactory<KopruDbContext>>().CreateDbContext());

builder.Services.AddHttpClient<GeminiLlmClient>();
builder.Services.AddHttpClient<AnthropicLlmClient>();
var provider = (cfg["Llm:Provider"] ?? "gemini").Trim().ToLowerInvariant();
if (provider == "anthropic")
    builder.Services.AddTransient<ILlmClient>(sp => sp.GetRequiredService<AnthropicLlmClient>());
else
    builder.Services.AddTransient<ILlmClient>(sp => sp.GetRequiredService<GeminiLlmClient>());
builder.Services.AddHttpClient<ZeyrekMorphologyService>();
builder.Services.AddHttpClient<PictogramService>();
builder.Services.AddTransient<IPictogramService>(sp => sp.GetRequiredService<PictogramService>());
builder.Services.AddScoped<LlmMorphologyService>();
builder.Services.AddScoped<IMorphologyService, CompositeMorphologyService>();
builder.Services.AddSingleton<ISignLibrary, SignLibraryService>();
builder.Services.AddScoped<TextIntakeService>();
builder.Services.AddScoped<AdaptationService>();
builder.Services.AddScoped<PlacementService>();
builder.Services.AddScoped<SignVerificationService>();
builder.Services.AddScoped<StudentQueryService>();
builder.Services.AddScoped<ReportService>();
builder.Services.AddScoped<SeedService>();

builder.Services.AddControllers().AddJsonOptions(o =>
{
    o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    o.JsonSerializerOptions.Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping;
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.WithOrigins(cfg.GetSection("Cors:Origins").Get<string[]>() ?? new[] { "http://localhost:5173" }).AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

app.Logger.LogInformation("LLM provider: {Provider} | .env: {EnvFile}", provider, envFile ?? "(bulunamadı)");

using (var scope = app.Services.CreateScope())
    await scope.ServiceProvider.GetRequiredService<SeedService>().EnsureSeededAsync();

// Uniform JSON errors: { "error": "..." }
app.Use(async (ctx, next) =>
{
    try { await next(); }
    catch (KopruException ex)
    {
        if (ctx.Response.HasStarted) throw;
        ctx.Response.StatusCode = ex.StatusCode;
        await ctx.Response.WriteAsJsonAsync(new { error = ex.Message });
    }
    catch (OperationCanceledException) when (ctx.RequestAborted.IsCancellationRequested) { }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Unhandled error on {Path}", ctx.Request.Path);
        if (ctx.Response.HasStarted) throw;
        ctx.Response.StatusCode = 500;
        await ctx.Response.WriteAsJsonAsync(new { error = "Beklenmeyen bir hata oluştu: " + ex.Message });
    }
});

app.UseCors();
app.UseSwagger();
app.UseSwaggerUI();
app.UseStaticFiles(new StaticFileOptions { FileProvider = new PhysicalFileProvider(paths.Signs), RequestPath = "/signs" });
app.MapControllers();
app.MapGet("/", () => Results.Redirect("/swagger"));

app.Run();

public partial class Program { }
