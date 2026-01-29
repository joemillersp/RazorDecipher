using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using RazorDecipher.Data;
using RazorDecipher.DTOs;
using RazorDecipher.Models;

namespace RazorDecipher.Stores;

public class RecipeStore
{
    private readonly ApplicationDbContext _db;

    public RecipeStore(ApplicationDbContext db)
    {
        _db = db;
    }

    private static string UserIdOrThrow(ClaimsPrincipal user)
        => user.FindFirstValue(ClaimTypes.NameIdentifier)
           ?? throw new UnauthorizedAccessException();

    // =========================
    // Recipes
    // =========================

    public async Task<List<object>> GetAllAsync(ClaimsPrincipal user)
    {
        var userId = UserIdOrThrow(user);

        return await _db.Recipes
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
            .ToListAsync<object>();
    }

    public async Task<object?> GetOneAsync(ClaimsPrincipal user, Guid id)
    {
        var userId = UserIdOrThrow(user);

        return await _db.Recipes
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
    }

    public async Task<Guid> CreateAsync(ClaimsPrincipal user, CreateRecipeRequest req)
    {
        var userId = UserIdOrThrow(user);

        if (string.IsNullOrWhiteSpace(req.Name))
            throw new ArgumentException("Name is required.");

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

        return recipe.Id;
    }

    public async Task UpdateAsync(ClaimsPrincipal user, Guid id, UpdateRecipeRequest req)
    {
        var userId = UserIdOrThrow(user);

        var recipe = await _db.Recipes
            .SingleOrDefaultAsync(r => r.Id == id && r.UserId == userId)
            ?? throw new KeyNotFoundException();

        if (string.IsNullOrWhiteSpace(req.Name))
            throw new ArgumentException("Name is required.");

        recipe.Name = req.Name.Trim();
        recipe.YieldQty = req.YieldQty <= 0 ? 1 : req.YieldQty;
        recipe.YieldUnit = string.IsNullOrWhiteSpace(req.YieldUnit) ? "portion" : req.YieldUnit.Trim();
        recipe.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
    }

    // =========================
    // Recipe Ingredients
    // =========================

    public async Task<List<RecipeIngredientListItem>> GetIngredientsAsync(
        ClaimsPrincipal user,
        Guid recipeId
    )
    {
        var userId = UserIdOrThrow(user);

        var exists = await _db.Recipes.AnyAsync(r => r.Id == recipeId && r.UserId == userId);
        if (!exists) throw new KeyNotFoundException();

        return await _db.RecipeIngredients
            .Where(ri => ri.RecipeId == recipeId && ri.Recipe.UserId == userId)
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
    }

    public async Task<Guid> AddIngredientAsync(
        ClaimsPrincipal user,
        Guid recipeId,
        AddRecipeIngredientRequest req
    )
    {
        var userId = UserIdOrThrow(user);

        if (req.Qty <= 0) throw new ArgumentException("Qty must be > 0.");
        if (string.IsNullOrWhiteSpace(req.Unit)) throw new ArgumentException("Unit is required.");

        var recipe = await _db.Recipes
            .SingleOrDefaultAsync(r => r.Id == recipeId && r.UserId == userId)
            ?? throw new KeyNotFoundException();

        var ingredientExists = await _db.Ingredients
            .AnyAsync(i => i.Id == req.IngredientId && i.UserId == userId);

        if (!ingredientExists)
            throw new ArgumentException("Ingredient not found.");

        var duplicate = await _db.RecipeIngredients.AnyAsync(ri =>
            ri.RecipeId == recipeId && ri.IngredientId == req.IngredientId);

        if (duplicate)
            throw new InvalidOperationException("Ingredient already added.");

        var maxSort = await _db.RecipeIngredients
            .Where(ri => ri.RecipeId == recipeId)
            .Select(ri => (int?)ri.SortOrder)
            .MaxAsync();

        var ri = new RecipeIngredient
        {
            RecipeId = recipeId,
            IngredientId = req.IngredientId,
            Qty = req.Qty,
            Unit = req.Unit.Trim(),
            SortOrder = req.SortOrder ?? ((maxSort ?? 0) + 1)
        };

        _db.RecipeIngredients.Add(ri);
        recipe.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return ri.Id;
    }

    public async Task UpdateIngredientAsync(
        ClaimsPrincipal user,
        Guid recipeId,
        Guid riId,
        UpdateRecipeIngredientRequest req
    )
    {
        var userId = UserIdOrThrow(user);

        if (req.Qty <= 0) throw new ArgumentException("Qty must be > 0.");
        if (string.IsNullOrWhiteSpace(req.Unit)) throw new ArgumentException("Unit is required.");

        var ri = await _db.RecipeIngredients
            .Include(x => x.Recipe)
            .SingleOrDefaultAsync(x =>
                x.Id == riId &&
                x.RecipeId == recipeId &&
                x.Recipe.UserId == userId)
            ?? throw new KeyNotFoundException();

        ri.Qty = req.Qty;
        ri.Unit = req.Unit.Trim();
        ri.SortOrder = req.SortOrder;
        ri.Recipe.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
    }

    public async Task RemoveIngredientAsync(
        ClaimsPrincipal user,
        Guid recipeId,
        Guid riId
    )
    {
        var userId = UserIdOrThrow(user);

        var ri = await _db.RecipeIngredients
            .Include(x => x.Recipe)
            .SingleOrDefaultAsync(x =>
                x.Id == riId &&
                x.RecipeId == recipeId &&
                x.Recipe.UserId == userId)
            ?? throw new KeyNotFoundException();

        _db.RecipeIngredients.Remove(ri);
        ri.Recipe.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
    }

    public async Task ReorderIngredientsAsync(ClaimsPrincipal user, Guid recipeId, ReorderRecipeIngredientsRequest req)
    {
        var userId = UserIdOrThrow(user);

        if (req.OrderedIds == null || req.OrderedIds.Count == 0)
            throw new ArgumentException("OrderedIds is required.");

        // Ensure recipe belongs to user
        var recipe = await _db.Recipes.SingleOrDefaultAsync(r => r.Id == recipeId && r.UserId == userId);
        if (recipe is null) throw new KeyNotFoundException("Recipe not found.");

        // Load current recipe ingredients
        var items = await _db.RecipeIngredients
            .Where(x => x.RecipeId == recipeId)
            .ToListAsync();

        // Validate: same set of IDs (no missing/extra)
        var currentIds = items.Select(x => x.Id).ToHashSet();
        var requestedIds = req.OrderedIds.ToHashSet();

        if (!currentIds.SetEquals(requestedIds))
            throw new InvalidOperationException("OrderedIds must match the recipe's ingredient IDs exactly.");

        // Apply sort order
        for (int i = 0; i < req.OrderedIds.Count; i++)
        {
            var id = req.OrderedIds[i];
            var ri = items.Single(x => x.Id == id);
            ri.SortOrder = i + 1; // 1-based
        }

        recipe.UpdatedUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync();
    }
}
