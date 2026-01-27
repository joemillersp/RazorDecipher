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

    private string UserIdOrUnauthorized()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) throw new UnauthorizedAccessException();
        return userId;
    }

    // =========================
    // Recipes
    // =========================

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

    public record CreateRecipeRequest(string Name, decimal YieldQty, string YieldUnit);
    public record UpdateRecipeRequest(string Name, decimal YieldQty, string YieldUnit);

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

    // =========================
    // Recipe Ingredients
    // Nested under recipes: /api/recipes/{recipeId}/ingredients
    // =========================

    public record RecipeIngredientListItem(
        Guid Id,
        Guid IngredientId,
        string IngredientName,
        decimal Qty,
        string Unit,
        int SortOrder
    );

    public record AddRecipeIngredientRequest(
        Guid IngredientId,
        decimal Qty,
        string Unit,
        int? SortOrder
    );

    public record UpdateRecipeIngredientRequest(
        decimal Qty,
        string Unit,
        int SortOrder
    );

    [HttpGet("{id:guid}/ingredients")]
    public async Task<IActionResult> GetIngredientsForRecipe(Guid id)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        // Ensure recipe exists + belongs to user
        var recipeExists = await _db.Recipes.AnyAsync(r => r.Id == id && r.UserId == userId);
        if (!recipeExists) return NotFound();

        var items = await _db.RecipeIngredients
            .Where(ri => ri.RecipeId == id && ri.Recipe.UserId == userId)
            .OrderBy(ri => ri.SortOrder)
            .ThenBy(ri => ri.Ingredient.Name)
            .Select(ri => new RecipeIngredientListItem(
                ri.Id,
                ri.IngredientId,
                ri.Ingredient.Name,
                ri.Qty,
                ri.Unit,
                ri.SortOrder
            ))
            .ToListAsync();

        return Ok(items);
    }

    [HttpPost("{id:guid}/ingredients")]
    public async Task<IActionResult> AddIngredientToRecipe(Guid id, [FromBody] AddRecipeIngredientRequest req)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        // Ensure recipe exists + belongs to user
        var recipe = await _db.Recipes.SingleOrDefaultAsync(r => r.Id == id && r.UserId == userId);
        if (recipe is null) return NotFound();

        // Ensure ingredient exists + belongs to user
        var ingredientExists = await _db.Ingredients.AnyAsync(i => i.Id == req.IngredientId && i.UserId == userId);
        if (!ingredientExists) return BadRequest("Ingredient not found.");

        if (req.Qty <= 0) return BadRequest("Qty must be > 0.");
        if (string.IsNullOrWhiteSpace(req.Unit)) return BadRequest("Unit is required.");

        // Prevent duplicates for now (simplest v1)
        var alreadyExists = await _db.RecipeIngredients.AnyAsync(ri =>
            ri.RecipeId == id && ri.IngredientId == req.IngredientId);
        if (alreadyExists) return Conflict("Ingredient already added to recipe.");

        var maxSort = await _db.RecipeIngredients
            .Where(ri => ri.RecipeId == id)
            .Select(ri => (int?)ri.SortOrder)
            .MaxAsync();

        var nextSort = req.SortOrder ?? ((maxSort ?? 0) + 1);

        var riNew = new RecipeIngredient
        {
            RecipeId = id,
            IngredientId = req.IngredientId,
            Qty = req.Qty,
            Unit = req.Unit.Trim(),
            SortOrder = nextSort
        };

        _db.RecipeIngredients.Add(riNew);
        recipe.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();

        return Ok(new { Id = riNew.Id });
    }

    [HttpPut("{id:guid}/ingredients/{riId:guid}")]
    public async Task<IActionResult> UpdateRecipeIngredient(Guid id, Guid riId, [FromBody] UpdateRecipeIngredientRequest req)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        if (req.Qty <= 0) return BadRequest("Qty must be > 0.");
        if (string.IsNullOrWhiteSpace(req.Unit)) return BadRequest("Unit is required.");

        var ri = await _db.RecipeIngredients
            .Include(x => x.Recipe)
            .SingleOrDefaultAsync(x => x.Id == riId && x.RecipeId == id && x.Recipe.UserId == userId);

        if (ri is null) return NotFound();

        ri.Qty = req.Qty;
        ri.Unit = req.Unit.Trim();
        ri.SortOrder = req.SortOrder;

        ri.Recipe.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id:guid}/ingredients/{riId:guid}")]
    public async Task<IActionResult> RemoveIngredientFromRecipe(Guid id, Guid riId)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        var ri = await _db.RecipeIngredients
            .Include(x => x.Recipe)
            .SingleOrDefaultAsync(x => x.Id == riId && x.RecipeId == id && x.Recipe.UserId == userId);

        if (ri is null) return NotFound();

        _db.RecipeIngredients.Remove(ri);
        ri.Recipe.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return NoContent();
    }
}
