using Kopru.Application.Abstractions;
using Microsoft.AspNetCore.SignalR;

namespace Kopru.Infrastructure.Realtime;

/// <summary>Öğretmen paneli bu hub'a bağlanır ve "activityChanged" mesajlarını dinler.</summary>
public class ClassHub : Hub;

public class SignalRClassNotifier(IHubContext<ClassHub> hub) : IClassNotifier
{
    public Task StudentActivityChangedAsync(string studentId, CancellationToken ct = default) =>
        hub.Clients.All.SendAsync("activityChanged", studentId, ct);
}
