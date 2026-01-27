using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RazorDecipher.Data;
using RazorDecipher.Models;

namespace RazorDecipher.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class IngredientsController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _users;

    public IngredientsController(ApplicationDbContext db, UserManager<ApplicationUser> users)
    {
        _db = db;
        _users = users;
    }

    private async Task<string> UserIdOrThrow()
        => (await _users.GetUserAsync(User))?.Id ?? throw new UnauthorizedAccessException();

    [HttpGet]
    public async Task<ActionResult<List<IngredientListItem>>> Get()
    {
        var userId = await UserIdOrThrow();

        var items = await _db.Ingredients
            .Where(i => i.UserId == userId)
            .OrderBy(i => i.Name)
            .Select(i => new IngredientListItem(
                i.Id, i.Name, i.DefaultUnit, i.UpdatedUtc
            ))
            .ToListAsync();

        return Ok(items);
    }

    [HttpPost]
    public async Task<ActionResult> Create(CreateIngredientRequest req)
    {
        var userId = await UserIdOrThrow();

        var ingredient = new Ingredient
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Name = req.Name.Trim(),
            DefaultUnit = req.DefaultUnit.Trim(),
            UpdatedUtc = DateTime.UtcNow
        };

        _db.Ingredients.Add(ingredient);
        await _db.SaveChangesAsync();

        return Ok();
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult> Update(Guid id, UpdateIngredientRequest req)
    {
        var userId = await UserIdOrThrow();

        var ingredient = await _db.Ingredients
            .FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId);

        if (ingredient == null) return NotFound();

        ingredient.Name = req.Name.Trim();
        ingredient.DefaultUnit = req.DefaultUnit.Trim();
        ingredient.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return Ok();
    }

    [HttpDelete("{id:guid}")]
    public async Task<ActionResult> Delete(Guid id)
    {
        var userId = await UserIdOrThrow();

        var ingredient = await _db.Ingredients
            .FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId);

        if (ingredient == null) return NotFound();

        _db.Ingredients.Remove(ingredient);
        await _db.SaveChangesAsync();

        return NoContent();
    }

}

public record IngredientListItem(
    Guid Id,
    string Name,
    string DefaultUnit,
    DateTime UpdatedUtc
);

public record CreateIngredientRequest(
    string Name,
    string DefaultUnit
);

public record UpdateIngredientRequest(
    string Name,
    string DefaultUnit
);
