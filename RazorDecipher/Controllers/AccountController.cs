using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using RazorDecipher.Data;

namespace RazorDecipher.Controllers;

[ApiController]
[Route("api/[controller]")]
[IgnoreAntiforgeryToken] // important for SPA cookie-posts unless you wire antiforgery headers
public class AccountController : ControllerBase
{
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly UserManager<ApplicationUser> _userManager;

    public AccountController(SignInManager<ApplicationUser> signInManager, UserManager<ApplicationUser> userManager)
    {
        _signInManager = signInManager;
        _userManager = userManager;
    }

    public sealed class LoginRequest
    {
        [Required, EmailAddress]
        public string Email { get; set; } = default!;

        [Required]
        public string Password { get; set; } = default!;

        public bool RememberMe { get; set; }
    }

    public sealed class LoginResponse
    {
        public string Status { get; set; } = "ok"; // ok | requires2fa | lockedout | invalid
        public string? Message { get; set; }
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest req)
    {
        if (!ModelState.IsValid) return BadRequest(ModelState);

        // Mirror the Razor page behavior
        var result = await _signInManager.PasswordSignInAsync(
            req.Email, req.Password, req.RememberMe, lockoutOnFailure: false);

        if (result.Succeeded)
            return Ok(new LoginResponse { Status = "ok" });

        if (result.RequiresTwoFactor)
            return Ok(new LoginResponse { Status = "requires2fa", Message = "Two-factor required." });

        if (result.IsLockedOut)
            return Ok(new LoginResponse { Status = "lockedout", Message = "Account locked." });

        return Ok(new LoginResponse { Status = "invalid", Message = "Invalid login attempt." });
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await _signInManager.SignOutAsync();
        return Ok();
    }

    public sealed class MeResponse
    {
        public bool IsAuthenticated { get; set; }
        public string? Email { get; set; }
        public string? UserId { get; set; }
    }

    [HttpGet("me")]
    public async Task<ActionResult<MeResponse>> Me()
    {
        if (!(User?.Identity?.IsAuthenticated ?? false))
            return Ok(new MeResponse { IsAuthenticated = false });

        var user = await _userManager.GetUserAsync(User);
        return Ok(new MeResponse
        {
            IsAuthenticated = true,
            Email = user?.Email,
            UserId = user?.Id
        });
    }
}
