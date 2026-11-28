using Kopru.Api.Models;
using Kopru.Api.Services;

namespace Kopru.Tests;

public class TokenizerTests
{
    [Fact]
    public void Lowercases_with_Turkish_culture()
    {
        var t = TurkishTokenizer.Tokenize("İSTANBUL ILIK");
        Assert.Equal("istanbul", t[0].Lower);
        Assert.Equal("ılık", t[1].Lower);
        Assert.Equal("istanbul", Tr.Lower("İSTANBUL"));
        Assert.Equal("ılık", Tr.Lower("ILIK"));
    }

    [Fact]
    public void Apostrophe_word_is_proper_noun_with_stem_lemma()
    {
        var t = TurkishTokenizer.Tokenize("Görevli, Ayşe'ye kart verdi.");
        var ayse = t.Single(x => x.Text == "Ayşe'ye");
        Assert.True(ayse.IsProperNoun);
        Assert.Equal("ayşe", ayse.Lower);
        Assert.True(t.Single(x => x.Text == "’" || x.Text == "Ayşe'ye").IsWord);
    }

    [Fact]
    public void Punctuation_is_separate_non_word_token()
    {
        var t = TurkishTokenizer.Tokenize("Ev, büyük.");
        Assert.Equal(new[] { "Ev", ",", "büyük", "." }, t.Select(x => x.Text));
        Assert.False(t[1].IsWord);
        Assert.False(t[3].IsWord);
        Assert.Equal(2, t.Count(x => x.IsWord));
    }

    [Fact]
    public void Capitalized_mid_sentence_is_proper_noun_and_propagates_to_sentence_start()
    {
        var t = TurkishTokenizer.Tokenize("Ali okula gitti. Sonra Ali eve geldi.");
        Assert.All(t.Where(x => x.Text == "Ali"), x => Assert.True(x.IsProperNoun));
        Assert.False(t.Single(x => x.Text == "Sonra").IsProperNoun); // sentence start
    }
}

public class LemmaChooserTests
{
    [Fact]
    public void Prefers_lexicon_candidate_and_strips_circumflex()
    {
        var lex = TestLexicon.Create();
        Assert.Equal("kitap", LemmaChooser.Choose("kitapçı", new[] { "kitapçı", "kitap" }, lex));
        Assert.Equal("metin", LemmaChooser.Choose("metni", new[] { "metîn" }, lex));
        Assert.Equal("kütüphane", LemmaChooser.Choose("kütüphane", new[] { "kütüp" }, lex)); // lexicon word kept as-is
    }
}

public class RatioTests
{
    [Fact]
    public void Ratio_counts_only_unknown_content_words()
    {
        var lex = TestLexicon.Create();
        // 10 word tokens: Ayşe(proper) bir(stop) kitap(known) ve(stop) ödünç(unknown) kütüphaneye(unknown→kütüphane) gitti(known→gitmek)
        //                 Raflar(unknown→raf) çok(stop) evde(known→ev)
        var tokens = TurkishTokenizer.Tokenize("Ayşe'nin bir kitap ve ödünç kütüphaneye gitti. Raflar çok evde.");
        var lemmas = new Dictionary<string, string>
        {
            ["kütüphaneye"] = "kütüphane", ["gitti"] = "gitmek", ["raflar"] = "raf", ["evde"] = "ev",
        };
        var known = new HashSet<string> { "kitap", "gitmek", "ev" };
        var r = RatioCalculator.Compute(tokens, lemmas, known, lex);
        Assert.Equal(10, r.TotalWords);
        Assert.Equal(3, r.UnknownTokens);
        Assert.Equal(0.3, r.Ratio, 3);
        Assert.Equal(new[] { "ödünç", "kütüphane", "raf" }, r.UnknownLemmas);
    }

    [Fact]
    public void Repeated_unknown_lemma_counts_per_token_but_once_in_list()
    {
        var lex = TestLexicon.Create();
        var tokens = TurkishTokenizer.Tokenize("raf raf ev ev");
        var r = RatioCalculator.Compute(tokens, new Dictionary<string, string>(), new HashSet<string> { "ev" }, lex);
        Assert.Equal(0.5, r.Ratio, 3);
        Assert.Single(r.UnknownLemmas);
    }
}

public class KnowledgeTests
{
    private static StudentWord W(double p, int success = 0) => new() { Lemma = "x", PKnown = p, SuccessCount = success };

    [Theory]
    [InlineData(KnowledgeEvent.Tap, 0.8, 0.3)]
    [InlineData(KnowledgeEvent.Tap, 0.2, 0.2)]
    [InlineData(KnowledgeEvent.QuestionCorrect, 0.5, 0.6)]
    [InlineData(KnowledgeEvent.QuestionCorrect, 0.9, 0.95)]
    [InlineData(KnowledgeEvent.QuestionWrong, 0.5, 0.35)]
    [InlineData(KnowledgeEvent.QuestionWrong, 0.1, 0.05)]
    [InlineData(KnowledgeEvent.SignAccepted, 0.3, 0.9)]
    [InlineData(KnowledgeEvent.SignAccepted, 0.95, 0.95)]
    [InlineData(KnowledgeEvent.SignRejected, 0.9, 0.4)]
    [InlineData(KnowledgeEvent.SignRejected, 0.2, 0.2)]
    [InlineData(KnowledgeEvent.PlacementCorrect, 0.2, 0.9)]
    [InlineData(KnowledgeEvent.PlacementWrong, 0.8, 0.1)]
    public void Update_rules_match_spec(KnowledgeEvent ev, double before, double after)
    {
        var sw = W(before);
        KnowledgeService.Apply(sw, ev, DateTime.UtcNow);
        Assert.Equal(after, sw.PKnown, 6);
        Assert.Equal(1, sw.SeenCount);
    }

    [Fact]
    public void Sign_counters_update()
    {
        var sw = W(0.5);
        KnowledgeService.Apply(sw, KnowledgeEvent.SignAccepted, DateTime.UtcNow);
        KnowledgeService.Apply(sw, KnowledgeEvent.SignRejected, DateTime.UtcNow);
        Assert.Equal(1, sw.SuccessCount);
        Assert.Equal(1, sw.FailCount);
    }

    [Fact]
    public void Status_thresholds()
    {
        Assert.Equal(WordStatus.New, KnowledgeService.StatusFor(0.49, 5));
        Assert.Equal(WordStatus.Learning, KnowledgeService.StatusFor(0.5, 0));
        Assert.Equal(WordStatus.Learning, KnowledgeService.StatusFor(0.9, 1)); // needs 2 successes
        Assert.Equal(WordStatus.Learned, KnowledgeService.StatusFor(0.85, 2));
    }

    [Fact]
    public void Status_transitions_new_to_learned_via_two_accepted_signs()
    {
        var sw = W(0.2);
        sw.Status = KnowledgeService.StatusFor(sw.PKnown, 0);
        Assert.Equal(WordStatus.New, sw.Status);
        KnowledgeService.Apply(sw, KnowledgeEvent.SignAccepted, DateTime.UtcNow);
        Assert.Equal(WordStatus.Learning, sw.Status);
        KnowledgeService.Apply(sw, KnowledgeEvent.SignAccepted, DateTime.UtcNow);
        Assert.Equal(WordStatus.Learned, sw.Status);
        KnowledgeService.Apply(sw, KnowledgeEvent.Tap, DateTime.UtcNow);
        Assert.Equal(WordStatus.New, sw.Status);
    }

    [Fact]
    public void Seed_from_level_gives_p07_up_to_level()
    {
        var k = new KnowledgeService(TestLexicon.Create(), Opt.Of(new AdaptationOptions()));
        var words = k.SeedFromLevel(1, 2);
        Assert.Equal(8, words.Count);
        Assert.All(words, w => Assert.Equal(0.7, w.PKnown));
    }

    [Fact]
    public void Placement_inference_below_and_above_highest_band()
    {
        var lex = TestLexicon.Create();
        var existing = new Dictionary<string, StudentWord> { ["ev"] = KnowledgeService.Make(1, "ev", 0.1, WordSource.Placement) };
        KnowledgeService.ApplyPlacementInference(existing, lex.Words, new HashSet<string> { "ev" }, 2, 1);
        Assert.Equal(0.1, existing["ev"].PKnown);       // tested: untouched
        Assert.Equal(0.75, existing["aile"].PKnown);    // band 2 ≤ 2
        Assert.Equal(0.2, existing["kütüphane"].PKnown); // band 3 > 2
    }
}
