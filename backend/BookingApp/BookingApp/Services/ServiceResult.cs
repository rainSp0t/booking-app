namespace BookingApp.Services;

/// <summary>
/// The kinds of failure a service can report.
/// Controllers translate these into HTTP status codes
/// (Validation → 400, NotFound → 404, Forbidden → 403, Conflict → 409,
/// Unavailable → 503).
/// </summary>
public enum ServiceErrorType
{
    Validation,
    NotFound,
    Forbidden,
    Conflict,

    // An external service we depend on (e.g. address search) failed.
    Unavailable
}


/// <summary>
/// Describes why a service operation failed.
/// Example: return ServiceError.NotFound("Booking not found.");
/// </summary>
public record ServiceError(ServiceErrorType Type, string Message)
{
    public static ServiceError Validation(string message) =>
        new(ServiceErrorType.Validation, message);

    public static ServiceError NotFound(string message) =>
        new(ServiceErrorType.NotFound, message);

    public static ServiceError Forbidden(string message) =>
        new(ServiceErrorType.Forbidden, message);

    public static ServiceError Conflict(string message) =>
        new(ServiceErrorType.Conflict, message);

    public static ServiceError Unavailable(string message) =>
        new(ServiceErrorType.Unavailable, message);
}


/// <summary>
/// The outcome of a service operation that returns no data:
/// either success, or a ServiceError explaining what went wrong.
/// A ServiceError converts to a failed result automatically,
/// so service methods can simply "return ServiceError.X(...)".
/// </summary>
public class ServiceResult
{
    public ServiceError? Error { get; }

    public bool Succeeded => Error == null;

    protected ServiceResult(ServiceError? error)
    {
        Error = error;
    }

    public static ServiceResult Success() => new(null);

    public static implicit operator ServiceResult(ServiceError error) =>
        new(error);
}


/// <summary>
/// The outcome of a service operation that returns data (Value) on success.
/// </summary>
public class ServiceResult<T> : ServiceResult
{
    public T? Value { get; }

    private ServiceResult(T? value, ServiceError? error)
        : base(error)
    {
        Value = value;
    }

    public static ServiceResult<T> Success(T value) => new(value, null);

    public static implicit operator ServiceResult<T>(ServiceError error) =>
        new(default, error);

    public static implicit operator ServiceResult<T>(T value) =>
        new(value, null);
}
