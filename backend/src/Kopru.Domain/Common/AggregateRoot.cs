namespace Kopru.Domain.Common;

/// <summary>Domain olayı: bir şey oldu, ilgilenenler (Observer) haberdar edilir.</summary>
public interface IDomainEvent;

/// <summary>Olay biriktirebilen kök varlık. Olaylar kayıttan sonra yayınlanır.</summary>
public abstract class AggregateRoot
{
    private readonly List<IDomainEvent> _events = [];

    public IReadOnlyList<IDomainEvent> DomainEvents => _events;

    protected void Raise(IDomainEvent domainEvent) => _events.Add(domainEvent);

    public void ClearDomainEvents() => _events.Clear();
}
