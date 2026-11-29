using Kopru.Application.Abstractions;
using Kopru.Application.Contracts;
using Kopru.Application.Suffixes;
using Kopru.Domain.Students;
using Kopru.Domain.Suffixes;
using Kopru.Infrastructure.Suffixes;

namespace Kopru.Tests;

/// <summary>Ek Köprüsü bilgi modeli: güncelleme kuralları, durum geçişleri, basamaklar (docs/ek-koprusu-plan.md).</summary>
public class SuffixKnowledgeTests
{
    private static readonly List<Suffix> Inventory = SeedFiles.LoadSuffixes();

    private static Student NewStudent()
    {
        var s = new Student("t", "Test", 150);
        s.EnsureSuffixStates(Inventory);
        return s;
    }

    private static SuffixAttempt Attempt(string code, SuffixActivity activity, SuffixErrorType error) =>
        new(code, activity, "", null, error, SuffixSkill.Both, "test", DateTimeOffset.UtcNow);

    [Fact]
    public void Yeni_ogrencide_birinci_basamak_tanisilmis_digerleri_kilitli()
    {
        var s = NewStudent();
        Assert.Equal(11, s.Suffixes.Count);
        Assert.All(s.Suffixes.Where(x => x.SuffixCode is "PL" or "DAT" or "LOC"), x => Assert.Equal(SuffixStatus.Introduced, x.Status));
        Assert.All(s.Suffixes.Where(x => x.SuffixCode is not ("PL" or "DAT" or "LOC")), x => Assert.Equal(SuffixStatus.Locked, x.Status));
        Assert.All(s.Suffixes, x => Assert.Equal((0.3, 0.3), (x.PFunction, x.PForm)));
    }

    [Theory]
    [InlineData(SuffixActivity.Meaning, SuffixErrorType.Correct, 0.40, 0.30)]
    [InlineData(SuffixActivity.Harmony, SuffixErrorType.Correct, 0.30, 0.40)]
    [InlineData(SuffixActivity.Production, SuffixErrorType.Correct, 0.45, 0.40)]
    [InlineData(SuffixActivity.Write, SuffixErrorType.Correct, 0.45, 0.40)]
    [InlineData(SuffixActivity.Hunt, SuffixErrorType.Correct, 0.35, 0.30)]
    [InlineData(SuffixActivity.Production, SuffixErrorType.Omission, 0.10, 0.30)]
    [InlineData(SuffixActivity.Production, SuffixErrorType.WrongFunction, 0.15, 0.30)]
    [InlineData(SuffixActivity.Production, SuffixErrorType.WrongForm, 0.30, 0.15)]
    [InlineData(SuffixActivity.Production, SuffixErrorType.Extra, 0.25, 0.30)]
    public void Guncelleme_kurallari(SuffixActivity activity, SuffixErrorType error, double pFunction, double pForm)
    {
        var state = new StudentSuffixState("t", "DAT", SuffixStatus.Introduced, 0);
        state.Apply(activity, error);
        Assert.Equal(pFunction, state.PFunction, 3);
        Assert.Equal(pForm, state.PForm, 3);
        Assert.Equal(1, state.ErrorCounts[error.ToString()]);
    }

    [Fact]
    public void Olasiliklar_005_ile_095_arasinda_kalir()
    {
        var state = new StudentSuffixState("t", "DAT", SuffixStatus.Practicing, 0, 0.9, 0.1);
        state.Apply(SuffixActivity.Production, SuffixErrorType.Correct);
        Assert.Equal(0.95, state.PFunction, 3);
        state.Apply(SuffixActivity.Production, SuffixErrorType.WrongForm);
        state.Apply(SuffixActivity.Production, SuffixErrorType.WrongForm);
        state.Apply(SuffixActivity.Production, SuffixErrorType.WrongForm);
        Assert.Equal(0.05, state.PForm, 3);
    }

    [Fact]
    public void Ilk_denemede_calisiliyor_olur()
    {
        var s = NewStudent();
        s.RecordSuffixAttempt(Attempt("DAT", SuffixActivity.Meaning, SuffixErrorType.Correct), Inventory);
        Assert.Equal(SuffixStatus.Practicing, s.SuffixFor("DAT").Status);
        Assert.Single(s.SuffixAttempts);
    }

    [Fact]
    public void Ogrenildi_icin_iki_beceri_ve_uretimde_dogru_gerekir()
    {
        var state = new StudentSuffixState("t", "DAT", SuffixStatus.Practicing, 0, 0.85, 0.85);
        state.Apply(SuffixActivity.Meaning, SuffixErrorType.Correct);  // iki beceri yüksek ama üretim yok
        Assert.Equal(SuffixStatus.Practicing, state.Status);
        state.Apply(SuffixActivity.Production, SuffixErrorType.Correct);
        Assert.Equal(SuffixStatus.Mastered, state.Status);
    }

    [Fact]
    public void Son_5_denemede_2_hata_ogrenildiden_geri_dusurur()
    {
        var state = new StudentSuffixState("t", "DAT", SuffixStatus.Practicing, 0, 0.9, 0.9);
        state.Apply(SuffixActivity.Production, SuffixErrorType.Correct);
        Assert.Equal(SuffixStatus.Mastered, state.Status);
        state.Apply(SuffixActivity.Harmony, SuffixErrorType.WrongForm);
        Assert.Equal(SuffixStatus.Mastered, state.Status);
        state.Apply(SuffixActivity.Meaning, SuffixErrorType.WrongFunction);
        Assert.Equal(SuffixStatus.Practicing, state.Status);
    }

    [Fact]
    public void Ayni_anda_en_fazla_2_ek_calisilir()
    {
        var s = NewStudent();
        s.RecordSuffixAttempt(Attempt("PL", SuffixActivity.Meaning, SuffixErrorType.Correct), Inventory);
        s.RecordSuffixAttempt(Attempt("DAT", SuffixActivity.Meaning, SuffixErrorType.Correct), Inventory);
        s.RecordSuffixAttempt(Attempt("LOC", SuffixActivity.Meaning, SuffixErrorType.Correct), Inventory);
        Assert.Equal(2, s.PracticingSuffixCount);
        var loc = s.SuffixFor("LOC");
        Assert.Equal(SuffixStatus.Introduced, loc.Status);
        Assert.Equal(0.4, loc.PFunction, 3);  // olasılık yine güncellenir
    }

    [Fact]
    public void Kilitli_ek_ogretmen_acmadan_calisilamaz()
    {
        var s = NewStudent();
        Assert.Throws<InvalidOperationException>(() =>
            s.RecordSuffixAttempt(Attempt("FUT", SuffixActivity.Meaning, SuffixErrorType.Correct), Inventory));
        Assert.Throws<InvalidOperationException>(() => s.IntroduceSuffix("FUT"));

        s.UnlockSuffix("FUT");  // öğretmen elle açar: köprü kartı görülünce tanışılır
        Assert.Equal(SuffixStatus.Locked, s.SuffixFor("FUT").Status);
        Assert.True(s.SuffixFor("FUT").IsUnlocked);
        s.IntroduceSuffix("FUT");
        Assert.Equal(SuffixStatus.Introduced, s.SuffixFor("FUT").Status);
    }

    [Fact]
    public void Ogrenilen_ek_onkosulu_tamamlanan_ekleri_acar()
    {
        var s = NewStudent();
        s.Suffixes.Remove(s.SuffixFor("PL"));
        s.Suffixes.Add(new StudentSuffixState("t", "PL", SuffixStatus.Practicing, 0, 0.9, 0.9));
        Assert.False(s.SuffixFor("PAST").IsUnlocked);
        s.RecordSuffixAttempt(Attempt("PL", SuffixActivity.Production, SuffixErrorType.Correct), Inventory);
        Assert.Equal(SuffixStatus.Mastered, s.SuffixFor("PL").Status);
        Assert.True(s.SuffixFor("PAST").IsUnlocked);   // önkoşulu PL
        Assert.True(s.SuffixFor("P1SG").IsUnlocked);   // önkoşulu PL
        Assert.False(s.SuffixFor("ABL").IsUnlocked);   // önkoşulu DAT ve LOC
    }

    [Fact]
    public void Ogretmen_sirayi_degistirir()
    {
        var s = NewStudent();
        s.ReorderSuffixes(["PAST", "DAT"]);
        Assert.Equal(["PAST", "DAT"], s.Suffixes.OrderBy(x => x.Order).Take(2).Select(x => x.SuffixCode));
        Assert.Equal(11, s.Suffixes.Select(x => x.Order).Distinct().Count());
    }

    // --- İşaretten Türkçeye: yuva bazında sınıflandırma (banka: data/seed/suffix_exercises.json) ---

    private static readonly ISuffixBank Bank = SeedFiles.LoadBank();
    private static ProductionItem Demo => Bank.Production.First(p => p.Id == "p1");  // Dün doktor hastaya baktı.

    private static string Chip(string suffix, string code) => Demo.Palette.First(c => c.Suffix == suffix && c.Code == code).Id;

    [Fact]
    public void Uretim_dogru_cumle()
    {
        var r = SuffixExerciseService.ProductionResults(Demo,
            new SuffixAnswerRequest(Placements: new() { ["2"] = Chip("ya", "DAT"), ["3"] = Chip("tı", "PAST") }));
        Assert.All(r, x => Assert.Equal(SuffixErrorType.Correct, x.ErrorType));
        Assert.Equal(["hastaya", "baktı"], r.Select(x => x.GivenWord));
    }

    [Fact]
    public void Uretim_hata_turleri()
    {
        var r = SuffixExerciseService.ProductionResults(Demo,
            new SuffixAnswerRequest(Placements: new() { ["1"] = Chip("ya", "DAT"), ["2"] = Chip("da", "LOC") }));
        var byToken = r.ToDictionary(x => x.TokenIndex!.Value);
        Assert.Equal(SuffixErrorType.Extra, byToken[1].ErrorType);          // doktorya
        Assert.Equal(SuffixErrorType.WrongFunction, byToken[2].ErrorType);  // hastada
        Assert.Equal("hastada", byToken[2].GivenWord);
        Assert.Equal(SuffixErrorType.Omission, byToken[3].ErrorType);       // bak
        Assert.NotNull(byToken[3].Hint);

        var form = SuffixExerciseService.ProductionResults(Demo,
            new SuffixAnswerRequest(Placements: new() { ["2"] = Chip("ya", "DAT"), ["3"] = Chip("dı", "PAST") }));
        Assert.Equal(SuffixErrorType.WrongForm, form.Single(x => x.TokenIndex == 3).ErrorType);  // bakdı
    }

    // --- Öğretmen özeti ---

    [Fact]
    public void Ozet_cumlesi_kurala_dayali()
    {
        var inventory = Inventory.ToDictionary(x => x.Code);
        var s = NewStudent();
        s.Suffixes.Remove(s.SuffixFor("DAT"));
        s.Suffixes.Add(new StudentSuffixState("t", "DAT", SuffixStatus.Practicing, 1, 0.85, 0.4));
        s.UnlockSuffix("PAST");
        s.RecordSuffixAttempt(Attempt("PAST", SuffixActivity.Production, SuffixErrorType.Omission), Inventory);
        s.RecordSuffixAttempt(Attempt("PAST", SuffixActivity.Production, SuffixErrorType.Omission), Inventory);
        Assert.Equal("Test yönelme ekinin anlamını biliyor, ünlü uyumunda zorlanıyor. En sık hatası: geçmiş zaman ekini düşürmek.",
            SuffixService.Summary(s, inventory));
        Assert.Equal("Bu hafta: geçmiş zaman ekinin anlamı", SuffixService.Goal(s, inventory));
    }
}
