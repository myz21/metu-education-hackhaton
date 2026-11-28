using System.Text.RegularExpressions;

namespace Kopru.Api.Services;

public class Token
{
    public string Text { get; init; } = "";
    public int Start { get; init; }
    public bool IsWord { get; init; }
    /// <summary>Turkish-culture lowercase of the word (for proper nouns with apostrophe: part before apostrophe).</summary>
    public string Lower { get; init; } = "";
    public bool IsProperNoun { get; set; }
    public bool IsSentenceStart { get; init; }
}

public static class TurkishTokenizer
{
    private static readonly Regex TokenRx = new(@"(?<w>\p{L}+(?:['’]\p{L}+)?)|(?<p>[^\s\p{L}]+)", RegexOptions.Compiled);
    private static readonly Regex SentenceSplitRx = new(@"(?<=[.!?…])\s+", RegexOptions.Compiled);

    public static List<Token> Tokenize(string text)
    {
        var tokens = new List<Token>();
        bool sentenceStart = true;
        foreach (Match m in TokenRx.Matches(text))
        {
            if (m.Groups["w"].Success)
            {
                var raw = m.Value;
                var apos = raw.IndexOfAny(new[] { '\'', '’' });
                bool proper;
                string lower;
                if (apos > 0)
                {
                    proper = true;
                    lower = Tr.Lower(raw[..apos]);
                }
                else
                {
                    lower = Tr.Lower(raw);
                    proper = !sentenceStart && char.IsUpper(raw[0]) && !IsAllCaps(raw);
                }
                tokens.Add(new Token { Text = raw, Start = m.Index, IsWord = true, Lower = lower, IsProperNoun = proper, IsSentenceStart = sentenceStart });
                sentenceStart = false;
            }
            else
            {
                tokens.Add(new Token { Text = m.Value, Start = m.Index, IsWord = false, Lower = m.Value });
                if (m.Value.IndexOfAny(new[] { '.', '!', '?', '…' }) >= 0) sentenceStart = true;
            }
        }
        // Words that were seen as proper nouns anywhere (e.g. "Ayşe'ye") are proper nouns at sentence start too.
        var properSet = tokens.Where(t => t.IsWord && t.IsProperNoun).Select(t => t.Lower).ToHashSet();
        foreach (var t in tokens.Where(t => t.IsWord && !t.IsProperNoun && properSet.Contains(t.Lower)))
            t.IsProperNoun = true;
        return tokens;
    }

    /// <summary>Marks tokens whose lowercase form is in the given proper-noun set (e.g. names from the source text).</summary>
    public static void ApplyProperNouns(IEnumerable<Token> tokens, ISet<string> properNouns)
    {
        foreach (var t in tokens)
            if (t.IsWord && !t.IsProperNoun && properNouns.Contains(t.Lower) && char.IsUpper(t.Text[0]))
                t.IsProperNoun = true;
    }

    public static HashSet<string> ProperNouns(string text) =>
        Tokenize(text).Where(t => t.IsWord && t.IsProperNoun).Select(t => t.Lower).ToHashSet();

    public static List<string> SplitSentences(string text) =>
        SentenceSplitRx.Split(text.Trim()).Select(s => s.Trim()).Where(s => s.Length > 0).ToList();

    // "İSTANBUL" in a heading is a shouted word, not necessarily a proper noun.
    private static bool IsAllCaps(string s) => s.Length > 1 && s.All(c => !char.IsLetter(c) || char.IsUpper(c));
}
