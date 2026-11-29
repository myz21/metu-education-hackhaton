using System.Text.Json;
using System.Text.Json.Serialization;
using Kopru.Api.Endpoints;
using Kopru.Application;
using Kopru.Infrastructure;
using Kopru.Infrastructure.Persistence;
using Kopru.Application.Abstractions;
using Kopru.Infrastructure.Auth;
using Kopru.Infrastructure.Realtime;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

builder.Services.ConfigureHttpJsonOptions(o =>
{
    // Frontend tipleriyle aynı: camelCase alanlar, "learning" gibi küçük harfli enum'lar
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
    o.SerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
});

// Kimlik doğrulama: girişte verilen JWT her istekte Authorization başlığıyla gelir
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "kopru",
        ValidAudience = builder.Configuration["Jwt:Issuer"] ?? "kopru",
        IssuerSigningKey = JwtTokenService.SigningKey(builder.Configuration),
        RoleClaimType = System.Security.Claims.ClaimTypes.Role,
        NameClaimType = System.Security.Claims.ClaimTypes.Name,
    };
});
builder.Services.AddAuthorizationBuilder()
    .AddPolicy("Teacher", p => p.RequireRole("teacher"));
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, HttpCurrentUser>();

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddProblemDetails();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:5173"])
        .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

var app = builder.Build();

app.UseExceptionHandler();
app.UseMiddleware<ErrorMapping>();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Veritabanını oluştur ve demo sınıfını yükle
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.EnsureCreatedAsync();
    await DemoSeed.SeedAsync(db, scope.ServiceProvider.GetRequiredService<IPasswordHasher>());
}

app.MapAuthEndpoints();
var api = app.MapGroup("/api").RequireAuthorization();
api.MapStudentEndpoints();
api.MapTextEndpoints();
api.MapAssignmentEndpoints();
api.MapSuffixEndpoints();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapHub<ClassHub>("/hubs/class");

app.Run();
