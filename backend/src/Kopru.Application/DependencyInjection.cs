using Kopru.Application.Abstractions;
using Kopru.Application.Assignments;
using Kopru.Application.Auth;
using Kopru.Application.Rewards;
using Kopru.Application.EventHandlers;
using Kopru.Application.Students;
using Kopru.Application.Suffixes;
using Kopru.Application.Texts;
using Kopru.Domain.Assignments;
using Kopru.Domain.Texts;
using Microsoft.Extensions.DependencyInjection;

namespace Kopru.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<StudentQueries>();
        services.AddScoped<TextService>();
        services.AddScoped<AssignmentService>();
        services.AddScoped<PracticeService>();
        services.AddScoped<SuffixService>();
        services.AddScoped<SuffixExerciseService>();
        services.AddScoped<AuthService>();
        services.AddScoped<RewardsService>();

        services.AddScoped<IDomainEventHandler<TextPublished>, IntroduceNewWords>();
        services.AddScoped<IDomainEventHandler<AnswerSubmitted>, UpdateMasteryOnAnswer>();
        services.AddScoped<IDomainEventHandler<WordTapped>, RecordTapOnWord>();
        services.AddScoped<IDomainEventHandler<AssignmentCompleted>, RecordReadingOnCompletion>();
        services.AddScoped<IDomainEventHandler<AnswerSubmitted>, NotifyTeacher>();
        services.AddScoped<IDomainEventHandler<WordTapped>, NotifyTeacher>();
        return services;
    }
}
