using BookingApp.DTOs.BookingSession;
using BookingApp.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace BookingApp.Controllers;

/// <summary>
/// Multiplayer booking sessions: inviting players, responding to
/// invitations, leaving and removing players.
///
/// This controller is deliberately "thin": it reads the request, calls
/// IBookingSessionService (where all the rules live) and turns the
/// result into an HTTP response. Errors are always { "message": "..." }.
/// </summary>
[ApiController]
[Route("api")]
[Authorize]
public class BookingInvitationsController : ControllerBase
{
    private readonly IBookingSessionService _bookingSessionService;

    public BookingInvitationsController(
        IBookingSessionService bookingSessionService)
    {
        _bookingSessionService = bookingSessionService;
    }


    // ----- Session view (host, joined and invited players) -----

    // GET /api/bookings/5/session
    [HttpGet("bookings/{bookingId:int}/session")]
    public async Task<IActionResult> GetSession(int bookingId)
    {
        var result = await _bookingSessionService.GetSessionAsync(
            bookingId,
            GetCurrentUserId());

        return result.Succeeded
            ? Ok(result.Value)
            : ToErrorResult(result.Error!);
    }


    // ----- Host actions -----

    // POST /api/bookings/5/invitations   body: { "email": "..." }
    [HttpPost("bookings/{bookingId:int}/invitations")]
    public async Task<IActionResult> InvitePlayer(
        int bookingId,
        InvitePlayerDto dto)
    {
        var result = await _bookingSessionService.InvitePlayerAsync(
            bookingId,
            GetCurrentUserId(),
            dto.Email);

        return result.Succeeded
            ? Ok(result.Value)
            : ToErrorResult(result.Error!);
    }

    // DELETE /api/bookings/5/participants/12
    // Cancels a pending invitation or removes a joined player.
    [HttpDelete("bookings/{bookingId:int}/participants/{participantId:int}")]
    public async Task<IActionResult> RemoveParticipant(
        int bookingId,
        int participantId)
    {
        var result = await _bookingSessionService.RemoveParticipantAsync(
            bookingId,
            participantId,
            GetCurrentUserId());

        return result.Succeeded
            ? Ok(new { message = "Player removed from the session." })
            : ToErrorResult(result.Error!);
    }


    // ----- Joined player actions -----

    // POST /api/bookings/5/leave
    [HttpPost("bookings/{bookingId:int}/leave")]
    public async Task<IActionResult> LeaveBooking(int bookingId)
    {
        var result = await _bookingSessionService.LeaveBookingAsync(
            bookingId,
            GetCurrentUserId());

        return result.Succeeded
            ? Ok(new { message = "You have left the session." })
            : ToErrorResult(result.Error!);
    }


    // ----- Invited player actions -----

    // GET /api/invitations
    [HttpGet("invitations")]
    public async Task<IActionResult> GetMyInvitations()
    {
        var result = await _bookingSessionService.GetMyInvitationsAsync(
            GetCurrentUserId());

        return result.Succeeded
            ? Ok(result.Value)
            : ToErrorResult(result.Error!);
    }

    // POST /api/invitations/12/accept
    [HttpPost("invitations/{participantId:int}/accept")]
    public async Task<IActionResult> AcceptInvitation(int participantId)
    {
        var result = await _bookingSessionService.AcceptInvitationAsync(
            participantId,
            GetCurrentUserId());

        return result.Succeeded
            ? Ok(new { message = "You have joined the session." })
            : ToErrorResult(result.Error!);
    }

    // POST /api/invitations/12/decline
    [HttpPost("invitations/{participantId:int}/decline")]
    public async Task<IActionResult> DeclineInvitation(int participantId)
    {
        var result = await _bookingSessionService.DeclineInvitationAsync(
            participantId,
            GetCurrentUserId());

        return result.Succeeded
            ? Ok(new { message = "Invitation declined." })
            : ToErrorResult(result.Error!);
    }


    // ----- Helpers -----

    private int GetCurrentUserId()
    {
        return int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );
    }

    /// <summary>
    /// Translates a service error into the matching HTTP status code.
    /// </summary>
    private IActionResult ToErrorResult(ServiceError error)
    {
        var body = new { message = error.Message };

        return error.Type switch
        {
            ServiceErrorType.Validation => BadRequest(body),
            ServiceErrorType.NotFound => NotFound(body),

            // Forbid() would return an empty response, so build the 403
            // ourselves to include the message.
            ServiceErrorType.Forbidden =>
                StatusCode(StatusCodes.Status403Forbidden, body),

            ServiceErrorType.Conflict => Conflict(body),

            _ => StatusCode(StatusCodes.Status500InternalServerError, body)
        };
    }
}
