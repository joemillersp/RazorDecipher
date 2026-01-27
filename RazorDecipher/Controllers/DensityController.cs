using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RazorDecipher.Domain.Density;
using RazorDecipher.Services;

namespace RazorDecipher.Controllers;

[ApiController]
[Route("api/density")]
[Authorize]
public class DensityController : ControllerBase
{
    private readonly IDensitySuggestionService _svc;

    public DensityController(IDensitySuggestionService svc) => _svc = svc;

    [HttpPost("suggest")]
    public async Task<ActionResult<DensitySuggestResponse>> Suggest([FromBody] DensitySuggestRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.IngredientName))
            return BadRequest("IngredientName is required.");

        var result = await _svc.SuggestAsync(req, ct);
        return Ok(result);
    }
}
