namespace Kopru.Api.Services;

/// <summary>
/// Minimal .env loader: finds the nearest .env walking up from the given directories and sets
/// variables that are not already set in the real environment (real env always wins).
/// </summary>
public static class DotEnv
{
    public static string? Load(params string[] startDirs)
    {
        foreach (var start in startDirs)
        {
            var dir = new DirectoryInfo(start);
            for (int i = 0; dir != null && i < 6; i++, dir = dir.Parent)
            {
                var file = Path.Combine(dir.FullName, ".env");
                if (!File.Exists(file)) continue;
                foreach (var rawLine in File.ReadAllLines(file))
                {
                    var line = rawLine.Trim();
                    if (line.Length == 0 || line.StartsWith('#')) continue;
                    if (line.StartsWith("export ")) line = line[7..].Trim();
                    var eq = line.IndexOf('=');
                    if (eq <= 0) continue;
                    var key = line[..eq].Trim();
                    var value = line[(eq + 1)..].Trim();
                    if (value.Length >= 2 && (value[0] == '"' && value[^1] == '"' || value[0] == '\'' && value[^1] == '\''))
                        value = value[1..^1];
                    if (value.Length == 0) continue;
                    if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable(key)))
                        Environment.SetEnvironmentVariable(key, value);
                }
                return file;
            }
        }
        return null;
    }
}
