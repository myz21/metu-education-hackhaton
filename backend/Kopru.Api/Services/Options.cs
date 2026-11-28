using System.Globalization;

namespace Kopru.Api.Services;

public class LlmOptions
{
    /// <summary>"gemini" (default) or "anthropic".</summary>
    public string Provider { get; set; } = "gemini";
}

public class GeminiOptions
{
    public string Model { get; set; } = "gemini-3.8-flash";
    public int MaxOutputTokens { get; set; } = 8192;
    /// <summary>minimal / low / medium / high; empty = model default. Dropped automatically if the model rejects it.</summary>
    public string? ThinkingLevel { get; set; } = "low";
    /// <summary>Tried in order when the primary model is overloaded (429/5xx) or unknown (404).</summary>
    public string[]? FallbackModels { get; set; } = { "gemini-3.6-flash", "gemini-3.5-flash-lite" };
    public int RetriesPerModel { get; set; } = 3;
    public int TimeoutSeconds { get; set; } = 60;
    public string BaseUrl { get; set; } = "https://generativelanguage.googleapis.com";
}

public class AnthropicOptions
{
    public string Model { get; set; } = "claude-sonnet-5-5";
    public int MaxTokens { get; set; } = 4000;
    public string? Effort { get; set; } = "low";
    public bool UseServerFallback { get; set; } = true;
    public int TimeoutSeconds { get; set; } = 60;
    public string BaseUrl { get; set; } = "https://api.anthropic.com";
}

public class MorphOptions
{
    public string BaseUrl { get; set; } = "http://localhost:8001";
    public int TimeoutSeconds { get; set; } = 3;
}

public class AdaptationOptions
{
    public double MaxNewRatio { get; set; } = 0.10;
    public int MaxRetries { get; set; } = 3;
    public int MaxNewWords { get; set; } = 5;
    public double KnownThreshold { get; set; } = 0.7;
}

public class DemoOptions
{
    public bool CacheOnly { get; set; }
}

public class SignOptions
{
    public double DefaultThreshold { get; set; } = 0.35;
    public double ImpostorMargin { get; set; } = 0.9;
    public double MinThreshold { get; set; } = 0.1;
}

/// <summary>Resolved filesystem locations.</summary>
public class KopruPaths
{
    public KopruPaths(string dataRoot) { DataRoot = Path.GetFullPath(dataRoot); }
    public string DataRoot { get; }
    public string Seed => Path.Combine(DataRoot, "seed");
    public string Signs => Path.Combine(DataRoot, "signs");
    public string Pictograms => Path.Combine(DataRoot, "pictograms");
    public string Uploads => Path.Combine(DataRoot, "uploads");
}

public static class Tr
{
    public static readonly CultureInfo Culture = CultureInfo.GetCultureInfo("tr-TR");
    public static string Lower(string s) => s.ToLower(Culture);

    /// <summary>Lowercase + drop circumflexes (zeyrek returns e.g. "metîn", "kâğıt").</summary>
    public static string NormalizeLemma(string s) =>
        Lower(s).Replace('â', 'a').Replace('î', 'i').Replace('û', 'u').Trim();
}

/// <summary>User-facing error that should be reported with a clear Turkish message (HTTP 4xx/5xx).</summary>
public class KopruException : Exception
{
    public int StatusCode { get; }
    public KopruException(string message, int statusCode = 400) : base(message) { StatusCode = statusCode; }
}
