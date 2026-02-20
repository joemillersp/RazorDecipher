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

    // =========================
    // Recipe Steps
    // =========================

    public async Task<List<RecipeStepListItem>> GetStepsAsync(ClaimsPrincipal user, Guid recipeId)
    {
        var userId = UserIdOrThrow(user);

        var exists = await _db.Recipes.AnyAsync(r => r.Id == recipeId && r.UserId == userId);
        if (!exists) throw new KeyNotFoundException();

        return await _db.RecipeSteps
            .Where(s => s.RecipeId == recipeId && s.Recipe.UserId == userId)
            .OrderBy(s => s.StepNumber)
            .Select(s => new RecipeStepListItem(
                s.Id,
                s.StepNumber,
                s.Text
            ))
            .ToListAsync();
    }

    public async Task<Guid> AddStepAsync(ClaimsPrincipal user, Guid recipeId, AddRecipeStepRequest req)
    {
        var userId = UserIdOrThrow(user);

        if (string.IsNullOrWhiteSpace(req.Text))
            throw new ArgumentException("Text is required.");

        var recipe = await _db.Recipes
            .SingleOrDefaultAsync(r => r.Id == recipeId && r.UserId == userId)
            ?? throw new KeyNotFoundException();

        var maxStep = await _db.RecipeSteps
            .Where(s => s.RecipeId == recipeId)
            .Select(s => (int?)s.StepNumber)
            .MaxAsync();

        var requestedStep = req.StepNumber.HasValue && req.StepNumber.Value > 0
            ? req.StepNumber.Value
            : (int?)null;

        var nextStepNumber = requestedStep ?? ((maxStep ?? 0) + 1);

        // Optional: if inserting in the middle, shift others down
        if (requestedStep.HasValue)
        {
            var toShift = await _db.RecipeSteps
                .Where(s => s.RecipeId == recipeId && s.StepNumber >= nextStepNumber)
                .ToListAsync();

            foreach (var s in toShift)
            {
                s.StepNumber += 1;
                s.UpdatedUtc = DateTime.UtcNow;
            }
        }

        var step = new RecipeStep
        {
            RecipeId = recipeId,
            StepNumber = nextStepNumber,
            Text = req.Text.Trim(),
            CreatedUtc = DateTime.UtcNow,
            UpdatedUtc = DateTime.UtcNow
        };

        _db.RecipeSteps.Add(step);
        recipe.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return step.Id;
    }

    public async Task UpdateStepAsync(ClaimsPrincipal user, Guid recipeId, Guid stepId, UpdateRecipeStepRequest req)
    {
        var userId = UserIdOrThrow(user);

        if (string.IsNullOrWhiteSpace(req.Text))
            throw new ArgumentException("Text is required.");

        if (req.StepNumber.HasValue && req.StepNumber.Value <= 0)
            throw new ArgumentException("StepNumber must be > 0.");

        var step = await _db.RecipeSteps
            .Include(s => s.Recipe)
            .SingleOrDefaultAsync(s =>
                s.Id == stepId &&
                s.RecipeId == recipeId &&
                s.Recipe.UserId == userId)
            ?? throw new KeyNotFoundException();

        step.Text = req.Text.Trim();

        if (req.StepNumber.HasValue)
            step.StepNumber = req.StepNumber.Value;

        step.UpdatedUtc = DateTime.UtcNow;
        step.Recipe.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
    }

    public async Task RemoveStepAsync(ClaimsPrincipal user, Guid recipeId, Guid stepId)
    {
        var userId = UserIdOrThrow(user);

        var step = await _db.RecipeSteps
            .Include(s => s.Recipe)
            .SingleOrDefaultAsync(s =>
                s.Id == stepId &&
                s.RecipeId == recipeId &&
                s.Recipe.UserId == userId)
            ?? throw new KeyNotFoundException();

        _db.RecipeSteps.Remove(step);
        step.Recipe.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
    }

    public async Task ReorderStepsAsync(ClaimsPrincipal user, Guid recipeId, ReorderRecipeStepsRequest req)
    {
        var userId = UserIdOrThrow(user);

        if (req.OrderedIds == null || req.OrderedIds.Count == 0)
            throw new ArgumentException("OrderedIds is required.");

        var recipe = await _db.Recipes.SingleOrDefaultAsync(r => r.Id == recipeId && r.UserId == userId);
        if (recipe is null) throw new KeyNotFoundException("Recipe not found.");

        var items = await _db.RecipeSteps
            .Where(s => s.RecipeId == recipeId)
            .ToListAsync();

        var currentIds = items.Select(x => x.Id).ToHashSet();
        var requestedIds = req.OrderedIds.ToHashSet();

        if (!currentIds.SetEquals(requestedIds))
            throw new InvalidOperationException("OrderedIds must match the recipe's step IDs exactly.");

        for (int i = 0; i < req.OrderedIds.Count; i++)
        {
            var id = req.OrderedIds[i];
            var step = items.Single(x => x.Id == id);
            step.StepNumber = i + 1; // 1-based
            step.UpdatedUtc = DateTime.UtcNow;
        }

        recipe.UpdatedUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync();
    }
}
