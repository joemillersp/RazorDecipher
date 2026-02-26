using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using RazorDecipher.Controllers;
using RazorDecipher.Data;
using RazorDecipher.DTOs;
using RazorDecipher.Models;
using System.Security.Claims;

namespace RazorDecipher.Stores;

public class IngredientStore
{
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _users;

    public IngredientStore(ApplicationDbContext db, UserManager<ApplicationUser> users)
    {
        _db = db;
        _users = users;
    }

    private async Task<string> UserIdOrThrow(System.Security.Claims.ClaimsPrincipal user)
        => (await _users.GetUserAsync(user))?.Id
           ?? throw new UnauthorizedAccessException();

    public async Task<List<IngredientListItem>> GetAllAsync(ClaimsPrincipal user)
    {
        var userId = await UserIdOrThrow(user);

        return await _db.Ingredients
            .Where(i => i.UserId == userId)
            .OrderBy(i => i.Name)
            .Select(i => new IngredientListItem(
                i.Id,
                i.Name,
                i.DefaultUnit,
                i.UpdatedUtc,
                i.IsGeneral,
                i.Brand,
                i.DensityMassValue,
                i.DensityMassUnit,
                i.DensityVolumeValue,
                i.DensityVolumeUnit,

                // NEW: how many of *this user's recipes* include this ingredient
                _db.RecipeIngredients.Count(ri =>
                    ri.IngredientId == i.Id &&
                    ri.Recipe.UserId == userId
                )
            ))
            .ToListAsync();
    }

    public async Task<PagedResult<IngredientListItem>> GetPagedAsync(
    ClaimsPrincipal user,
    string? q,
    int page,
    int pageSize,
    string? sort,
    string? dir)
    {
        var userId = await UserIdOrThrow(user);

        page = page < 1 ? 1 : page;
        pageSize = pageSize < 1 ? 25 : pageSize;
        pageSize = pageSize > 200 ? 200 : pageSize;

        var qTrim = (q ?? "").Trim();
        var sortKey = (sort ?? "updatedUtc").Trim().ToLowerInvariant();
        var dirKey = (dir ?? "desc").Trim().ToLowerInvariant();
        var desc = dirKey != "asc";

        IQueryable<Ingredient> baseQuery = _db.Ingredients
            .AsNoTracking()
            .Where(i => i.UserId == userId);

        // search (Name + Brand)
        if (!string.IsNullOrWhiteSpace(qTrim))
        {
            var qLower = qTrim.ToLower();
            baseQuery = baseQuery.Where(i =>
                i.Name.ToLower().Contains(qLower) ||
                (i.Brand != null && i.Brand.ToLower().Contains(qLower))
            );
        }

        var total = await baseQuery.CountAsync();
        var totalPages = (int)Math.Ceiling(total / (double)pageSize);
        if (totalPages == 0) totalPages = 1;
        if (page > totalPages) page = totalPages;

        // ORDER BY BEFORE projecting into IngredientListItem
        if (sortKey == "recipescount")
        {
            // sort by correlated count (works), then stable tie-breakers
            baseQuery = desc
                ? baseQuery
                    .OrderByDescending(i => _db.RecipeIngredients.Count(ri =>
                        ri.IngredientId == i.Id &&
                        ri.Recipe.UserId == userId
                    ))
                    .ThenBy(i => i.Name)
                : baseQuery
                    .OrderBy(i => _db.RecipeIngredients.Count(ri =>
                        ri.IngredientId == i.Id &&
                        ri.Recipe.UserId == userId
                    ))
                    .ThenBy(i => i.Name);
        }
        else
        {
            // all other sorts are pure Ingredient fields
            baseQuery = (sortKey, desc) switch
            {
                ("name", false) => baseQuery.OrderBy(i => i.Name),
                ("name", true) => baseQuery.OrderByDescending(i => i.Name),

                ("defaultunit", false) => baseQuery.OrderBy(i => i.DefaultUnit).ThenBy(i => i.Name),
                ("defaultunit", true) => baseQuery.OrderByDescending(i => i.DefaultUnit).ThenBy(i => i.Name),

                ("updatedutc", false) => baseQuery.OrderBy(i => i.UpdatedUtc).ThenBy(i => i.Name),
                ("updatedutc", true) => baseQuery.OrderByDescending(i => i.UpdatedUtc).ThenBy(i => i.Name),

                ("brand", false) => baseQuery.OrderBy(i => i.Brand).ThenBy(i => i.Name),
                ("brand", true) => baseQuery.OrderByDescending(i => i.Brand).ThenBy(i => i.Name),

                _ => baseQuery.OrderByDescending(i => i.UpdatedUtc).ThenBy(i => i.Name),
            };
        }

        // paging on entity query
        var pageQuery = baseQuery
            .Skip((page - 1) * pageSize)
            .Take(pageSize);

        // project AFTER paging
        var items = await pageQuery
            .Select(i => new IngredientListItem(
                i.Id,
                i.Name,
                i.DefaultUnit,
                i.UpdatedUtc,
                i.IsGeneral,
                i.Brand,
                i.DensityMassValue,
                i.DensityMassUnit,
                i.DensityVolumeValue,
                i.DensityVolumeUnit,
                _db.RecipeIngredients.Count(ri =>
                    ri.IngredientId == i.Id &&
                    ri.Recipe.UserId == userId
                )
            ))
            .ToListAsync();

        return new PagedResult<IngredientListItem>(
            items,
            page,
            pageSize,
            total,
            totalPages
        );
    }

    public async Task CreateAsync(System.Security.Claims.ClaimsPrincipal user, CreateIngredientRequest req)
    {
        var userId = await UserIdOrThrow(user);

        var ingredient = new Ingredient
        {
            Id = Guid.NewGuid(),
            UserId = userId,

            Name = req.Name.Trim(),
            DefaultUnit = req.DefaultUnit.Trim(),
            UpdatedUtc = DateTime.UtcNow,

            IsGeneral = req.IsGeneral,
            Brand = req.IsGeneral ? null : (string.IsNullOrWhiteSpace(req.Brand) ? null : req.Brand.Trim()),

            DensityMassValue = req.DensityMassValue,
            DensityMassUnit = string.IsNullOrWhiteSpace(req.DensityMassUnit) ? null : req.DensityMassUnit.Trim(),
            DensityVolumeValue = req.DensityVolumeValue,
            DensityVolumeUnit = string.IsNullOrWhiteSpace(req.DensityVolumeUnit) ? null : req.DensityVolumeUnit.Trim(),
        };

        _db.Ingredients.Add(ingredient);
        await _db.SaveChangesAsync();
    }


    public async Task UpdateAsync(System.Security.Claims.ClaimsPrincipal user, Guid id, UpdateIngredientRequest req)
    {
        var userId = await UserIdOrThrow(user);

        var ingredient = await _db.Ingredients
            .FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId)
            ?? throw new KeyNotFoundException();

        ingredient.Name = req.Name.Trim();
        ingredient.DefaultUnit = req.DefaultUnit.Trim();
        ingredient.UpdatedUtc = DateTime.UtcNow;

        ingredient.IsGeneral = req.IsGeneral;
        ingredient.Brand = req.IsGeneral ? null : (string.IsNullOrWhiteSpace(req.Brand) ? null : req.Brand.Trim());

        ingredient.DensityMassValue = req.DensityMassValue;
        ingredient.DensityMassUnit = string.IsNullOrWhiteSpace(req.DensityMassUnit) ? null : req.DensityMassUnit.Trim();
        ingredient.DensityVolumeValue = req.DensityVolumeValue;
        ingredient.DensityVolumeUnit = string.IsNullOrWhiteSpace(req.DensityVolumeUnit) ? null : req.DensityVolumeUnit.Trim();

        await _db.SaveChangesAsync();
    }


    public async Task DeleteAsync(System.Security.Claims.ClaimsPrincipal user, Guid id)
    {
        var userId = await UserIdOrThrow(user);

        var ingredient = await _db.Ingredients
            .FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId)
            ?? throw new KeyNotFoundException();

        _db.Ingredients.Remove(ingredient);
        await _db.SaveChangesAsync();
    }


    public async Task<QuickCreateIngredientResponse> QuickCreateAsync(
    ClaimsPrincipal user,
    QuickCreateIngredientRequest req)
    {
        var userId = await UserIdOrThrow(user);

        var name = (req.Name ?? "").Trim();
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Name is required.", nameof(req));

        var defaultUnit = string.IsNullOrWhiteSpace(req.DefaultUnit) ? "g" : req.DefaultUnit.Trim();

        var isGeneral = req.IsGeneral;
        var brand = isGeneral ? null : (string.IsNullOrWhiteSpace(req.Brand) ? null : req.Brand.Trim());

        // Optional: prevent dupes (same user + same name + same brand-ish)
        // If you DON'T want this behavior, delete this block.
        var existing = await _db.Ingredients
            .Where(i => i.UserId == userId)
            .Where(i => i.Name.ToLower() == name.ToLower())
            .Where(i => (i.Brand ?? "") == (brand ?? ""))
            .FirstOrDefaultAsync();

        if (existing != null)
        {
            // keep it simple: return the existing one
            return new QuickCreateIngredientResponse(
                existing.Id,
                existing.Name,
                existing.DefaultUnit,
                existing.IsGeneral,
                existing.Brand
            );
        }

        var ingredient = new Ingredient
        {
            Id = Guid.NewGuid(),
            UserId = userId,

            Name = name,
            DefaultUnit = defaultUnit,
            UpdatedUtc = DateTime.UtcNow,

            IsGeneral = isGeneral,
            Brand = brand,

            // Quick-create: explicitly no density logic
            DensityMassValue = null,
            DensityMassUnit = null,
            DensityVolumeValue = null,
            DensityVolumeUnit = null,
        };

        _db.Ingredients.Add(ingredient);
        await _db.SaveChangesAsync();

        return new QuickCreateIngredientResponse(
            ingredient.Id,
            ingredient.Name,
            ingredient.DefaultUnit,
            ingredient.IsGeneral,
            ingredient.Brand
        );
    }
}
