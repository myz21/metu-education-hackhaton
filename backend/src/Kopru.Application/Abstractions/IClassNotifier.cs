namespace Kopru.Application.Abstractions;

/// <summary>Öğretmen paneline canlı bildirim (SignalR).</summary>
public interface IClassNotifier
{
    Task StudentActivityChangedAsync(string studentId, CancellationToken ct = default);
}
