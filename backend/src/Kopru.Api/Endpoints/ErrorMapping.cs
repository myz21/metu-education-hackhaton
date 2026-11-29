using Kopru.Application.Abstractions;

namespace Kopru.Api.Endpoints;

/// <summary>Uygulama hatalarını HTTP durum kodlarına çevirir (RFC 7807 problem details).</summary>
public class ErrorMapping(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception ex) when (ex is NotFoundException or KeyNotFoundException)
        {
            await Results.Problem(ex.Message, statusCode: StatusCodes.Status404NotFound).ExecuteAsync(context);
        }
        catch (UnauthorizedException ex)
        {
            await Results.Problem(ex.Message, statusCode: StatusCodes.Status401Unauthorized).ExecuteAsync(context);
        }
        catch (ForbiddenException ex)
        {
            await Results.Problem(ex.Message, statusCode: StatusCodes.Status403Forbidden).ExecuteAsync(context);
        }
        catch (UnprocessableException ex)
        {
            await Results.Problem(ex.Message, statusCode: StatusCodes.Status422UnprocessableEntity).ExecuteAsync(context);
        }
        catch (InvalidOperationException ex)
        {
            await Results.Problem(ex.Message, statusCode: StatusCodes.Status409Conflict).ExecuteAsync(context);
        }
    }
}
