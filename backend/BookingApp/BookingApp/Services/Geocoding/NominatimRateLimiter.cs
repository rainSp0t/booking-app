namespace BookingApp.Services.Geocoding;

/// <summary>
/// Makes sure the whole application sends Nominatim at most one request
/// per second, as its usage policy requires. The limit is for the app as a
/// whole (all users added together), so this is registered as a singleton:
/// one shared instance that every request goes through, one at a time.
/// </summary>
public sealed class NominatimRateLimiter
{
    // Slightly over one second, to stay safely under the limit.
    private static readonly TimeSpan MinimumInterval =
        TimeSpan.FromMilliseconds(1100);

    // Lets only one request in at a time; others wait their turn.
    private readonly SemaphoreSlim _gate = new(1, 1);

    private DateTime _lastRequestUtc = DateTime.MinValue;


    public async Task<T> RunAsync<T>(
        Func<Task<T>> sendRequest,
        CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);

        try
        {
            var wait = _lastRequestUtc + MinimumInterval - DateTime.UtcNow;

            if (wait > TimeSpan.Zero)
            {
                await Task.Delay(wait, cancellationToken);
            }

            try
            {
                return await sendRequest();
            }
            finally
            {
                _lastRequestUtc = DateTime.UtcNow;
            }
        }
        finally
        {
            _gate.Release();
        }
    }
}
