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
                r.UpdatedUtc
            })
            .ToListAsync();

        return Ok(recipes);
    }

    public record CreateRecipeRequest(string Name, decimal YieldQty, string YieldUnit, decimal? SalePrice);

    public record UpdateRecipeRequest(string Name, decimal YieldQty, string YieldUnit, decimal? SalePrice);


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
        });
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetOne(Guid id)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        var recipe = await _db.Recipes
            .Where(r => r.Id == id && r.UserId == userId)
            .Select(r => new
            {
                r.Id,
                r.Name,
                r.Description,
                r.YieldQty,
                r.YieldUnit,
                r.CreatedUtc,
                r.UpdatedUtc
            })
            .SingleOrDefaultAsync();

        return recipe is null ? NotFound() : Ok(recipe);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateRecipeRequest req)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        var recipe = await _db.Recipes.SingleOrDefaultAsync(r => r.Id == id && r.UserId == userId);
        if (recipe is null) return NotFound();

        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest("Name is required.");

        recipe.Name = req.Name.Trim();
        recipe.YieldQty = req.YieldQty <= 0 ? 1 : req.YieldQty;
        recipe.YieldUnit = string.IsNullOrWhiteSpace(req.YieldUnit) ? "portion" : req.YieldUnit.Trim();
        recipe.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return NoContent();
    }

}
