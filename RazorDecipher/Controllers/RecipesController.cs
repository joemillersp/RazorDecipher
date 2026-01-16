using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RazorDecipher.Data;
using RazorDecipher.Models;

namespace RazorDecipher.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class RecipesController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public RecipesController(ApplicationDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetMyRecipes()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        var recipes = await _db.Recipes
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.UpdatedUtc)
            .Select(r => new
            {
                r.Id,
                r.Name,
                r.YieldQty,
                r.YieldUnit,
                r.SalePrice,
                r.UpdatedUtc
            })
            .ToListAsync();

        return Ok(recipes);
    }

    public record CreateRecipeRequest(string Name, decimal YieldQty, string YieldUnit, decimal? SalePrice);

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateRecipeRequest req)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest("Name is required.");

        var recipe = new Recipe
        {
            UserId = userId,
            Name = req.Name.Trim(),
            YieldQty = req.YieldQty <= 0 ? 1 : req.YieldQty,
            YieldUnit = string.IsNullOrWhiteSpace(req.YieldUnit) ? "portion" : req.YieldUnit.Trim(),
            SalePrice = req.SalePrice,
            CreatedUtc = DateTime.UtcNow,
            UpdatedUtc = DateTime.UtcNow
        };

        _db.Recipes.Add(recipe);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetMyRecipes), new { id = recipe.Id }, new
        {
            recipe.Id,
            recipe.Name,
            recipe.YieldQty,
            recipe.YieldUnit,
            recipe.SalePrice
        });
    }
}
