using EquipmentTracker.API.DTOs;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace EquipmentTracker.API.Controllers;

[ApiController]
[Route("api/auth")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class AuthController(
    UserManager<IdentityUser> users,
    SignInManager<IdentityUser> signIn,
    IAntiforgery antiforgery) : ControllerBase
{
    [HttpGet("csrf")]
    public IActionResult Csrf() => Ok(new { token = antiforgery.GetAndStoreTokens(HttpContext).RequestToken });

    [HttpPost("login")]
    [EnableRateLimiting("login")]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var login = request.Login.Trim();
        var user = login.Contains('@')
            ? await users.FindByEmailAsync(login)
            : await users.FindByNameAsync(login);

        if (user is not null)
        {
            var result = await signIn.PasswordSignInAsync(user, request.Password, isPersistent: false, lockoutOnFailure: true);
            if (result.Succeeded)
            {
                return Ok(new { userName = user.UserName });
            }
        }

        return Problem(statusCode: StatusCodes.Status401Unauthorized,
            title: "Sign-in failed. Check your credentials or try again shortly.");
    }

    [Authorize]
    [HttpGet("session")]
    public IActionResult Session() => Ok(new { userName = User.Identity!.Name });

    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await signIn.SignOutAsync();
        return NoContent();
    }
}
