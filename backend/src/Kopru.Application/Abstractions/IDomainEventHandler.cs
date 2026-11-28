using Kopru.Domain.Common;

namespace Kopru.Application.Abstractions;

/// <summary>Observer: bir domain olayına tepki veren sınıf. Her olay için birden çok olabilir.</summary>
public interface IDomainEventHandler<in TEvent> where TEvent : IDomainEvent
{
    Task HandleAsync(TEvent domainEvent, CancellationToken ct);
}
