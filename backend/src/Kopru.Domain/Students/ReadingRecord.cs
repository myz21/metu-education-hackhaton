namespace Kopru.Domain.Students;

/// <summary>Biten bir okuma ödevinin özeti.</summary>
public record ReadingRecord(string Title, DateOnly Date, double Comprehension, int NewWords);
