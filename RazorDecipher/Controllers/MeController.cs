using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace RazorDecipher.Controllers;

[ApiController]
[Route("api/[controller]")]
public class HelloController : ControllerBase
{
    // Public endpoint
    [HttpGet]
    public IActionResult Get()
        => Ok(new { message = "Hello (public)", utc = DateTime.UtcNow });

    // 🔒 Protected endpoint
    [Authorize]
    [HttpGet("secure")]
    public IActionResult Secure()
        => Ok(new
        {
            message = "Hello (authenticated)",
            user = User.Identity?.Name
        });
}
