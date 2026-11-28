namespace Kopru.Api.Services;

/// <summary>Loads prompt texts from the Prompts/ folder (copied to the output directory).</summary>
public class PromptStore
{
    private readonly string _dir;
    public PromptStore(string? dir = null) { _dir = dir ?? Path.Combine(AppContext.BaseDirectory, "Prompts"); }

    public string Get(string name) => File.ReadAllText(Path.Combine(_dir, name)).Trim();

    public string Ocr => Get("ocr.txt");
    public string KeyLemmas => Get("key_lemmas.txt");
    public string Bep => Get("bep.txt");

    public string AdaptationSystem(int maxNewWords) =>
        Get("adaptation_system.txt").Replace("{maxNewWords}", maxNewWords.ToString()).Replace("{schema}", Get("adaptation_schema.json"));
}
