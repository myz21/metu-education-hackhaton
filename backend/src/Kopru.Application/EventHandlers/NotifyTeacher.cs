using Kopru.Application.Abstractions;
using Kopru.Domain.Assignments;

namespace Kopru.Application.EventHandlers;

/// <summary>Öğrenci bir şey yaptığında öğretmen panelindeki satırı canlı güncelle.</summary>
public class NotifyTeacher(IClassNotifier notifier) :
    IDomainEventHandler<AnswerSubmitted>,
    IDomainEventHandler<WordTapped>
{
    public Task HandleAsync(AnswerSubmitted e, CancellationToken ct) => notifier.StudentActivityChangedAsync(e.StudentId, ct);

    public Task HandleAsync(WordTapped e, CancellationToken ct) => notifier.StudentActivityChangedAsync(e.StudentId, ct);
}
