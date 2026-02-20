using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using RazorDecipher.Data;
using RazorDecipher.DTOs;
using RazorDecipher.Models;
using System.Security.Claims;

namespace RazorDecipher.Stores;

public class PurchaseStore
{
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _users;

    public PurchaseStore(ApplicationDbContext db, UserManager<ApplicationUser> users)
    {
        _db = db;
        _users = users;
    }

    private async Task<string> UserIdOrThrow(ClaimsPrincipal user)
        => (await _users.GetUserAsync(user))?.Id
           ?? throw new UnauthorizedAccessException();

    public async Task<List<PurchaseListItem>> GetAllAsync(ClaimsPrincipal user)
    {
        var userId = await UserIdOrThrow(user);

        return await _db.Purchases
            .Where(p => p.UserId == userId)
            .OrderByDescending(p => p.PurchasedAtUtc)
            .Select(p => new PurchaseListItem(
                p.Id,
                p.PurchasedAtUtc,
                p.VendorName,
                p.ReferenceNumber,
                p.UpdatedUtc,
                p.Lines.Count,
                p.Lines.Sum(x => x.LineTotal)
            ))
            .ToListAsync();
    }

    public async Task<PurchaseDetail?> GetOneAsync(ClaimsPrincipal user, Guid id)
    {
        var userId = await UserIdOrThrow(user);

        return await _db.Purchases
            .AsNoTracking()
            .Where(p => p.Id == id && p.UserId == userId)
            .Select(p => new PurchaseDetail(
                p.Id,
                p.PurchasedAtUtc,
                p.VendorName,
                p.ReferenceNumber,
                p.Notes,
                p.CreatedUtc,
                p.UpdatedUtc,
                p.Lines
                    .OrderBy(l => l.CreatedUtc)
                    .Select(l => new PurchaseLineDto(
                        l.Id,
                        l.IngredientId,
                        l.Ingredient.Name,   // this works because EF translates it via join
                        l.Quantity,
                        l.Unit,
                        l.LineTotal,
                        l.PackSizeText,
                        l.UpdatedUtc
                    ))
                    .ToList()
            ))
            .FirstOrDefaultAsync();
    }


    public async Task<Guid> CreateAsync(ClaimsPrincipal user, CreatePurchaseRequest req)
    {
        var userId = await UserIdOrThrow(user);

        var p = new Purchase
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            PurchasedAtUtc = req.PurchasedAtUtc == default ? DateTime.UtcNow : req.PurchasedAtUtc,
            VendorName = string.IsNullOrWhiteSpace(req.VendorName) ? null : req.VendorName.Trim(),
            ReferenceNumber = string.IsNullOrWhiteSpace(req.ReferenceNumber) ? null : req.ReferenceNumber.Trim(),
            Notes = string.IsNullOrWhiteSpace(req.Notes) ? null : req.Notes.Trim(),
            CreatedUtc = DateTime.UtcNow,
            UpdatedUtc = DateTime.UtcNow
        };

        _db.Purchases.Add(p);
        await _db.SaveChangesAsync();
        return p.Id;
    }

    public async Task UpdateAsync(ClaimsPrincipal user, Guid id, UpdatePurchaseRequest req)
    {
        var userId = await UserIdOrThrow(user);

        var p = await _db.Purchases
            .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId)
            ?? throw new KeyNotFoundException();

        p.PurchasedAtUtc = req.PurchasedAtUtc == default ? p.PurchasedAtUtc : req.PurchasedAtUtc;
        p.VendorName = string.IsNullOrWhiteSpace(req.VendorName) ? null : req.VendorName.Trim();
        p.ReferenceNumber = string.IsNullOrWhiteSpace(req.ReferenceNumber) ? null : req.ReferenceNumber.Trim();
        p.Notes = string.IsNullOrWhiteSpace(req.Notes) ? null : req.Notes.Trim();
        p.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
    }

    public async Task DeleteAsync(ClaimsPrincipal user, Guid id)
    {
        var userId = await UserIdOrThrow(user);

        var p = await _db.Purchases
            .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId)
            ?? throw new KeyNotFoundException();

        _db.Purchases.Remove(p);
        await _db.SaveChangesAsync();
    }

    public async Task<Guid> AddLineAsync(ClaimsPrincipal user, Guid purchaseId, AddPurchaseLineRequest req)
    {
        var userId = await UserIdOrThrow(user);

        // Verify purchase exists + owned by user (NO tracking needed)
        var purchaseOk = await _db.Purchases.AnyAsync(p => p.Id == purchaseId && p.UserId == userId);
        if (!purchaseOk) throw new KeyNotFoundException("Purchase not found.");

        // Verify ingredient exists + owned by user
        var ingredientOk = await _db.Ingredients.AnyAsync(i => i.Id == req.IngredientId && i.UserId == userId);
        if (!ingredientOk) throw new KeyNotFoundException("Ingredient not found.");

        if (string.IsNullOrWhiteSpace(req.Unit)) throw new ArgumentException("Unit is required.");
        if (req.Quantity <= 0) throw new ArgumentException("Quantity must be > 0.");
        if (req.LineTotal < 0) throw new ArgumentException("LineTotal must be >= 0.");

        var line = new PurchaseLine
        {
            Id = Guid.NewGuid(),
            PurchaseId = purchaseId,
            IngredientId = req.IngredientId,
            Quantity = req.Quantity,
            Unit = req.Unit.Trim(),
            LineTotal = req.LineTotal,
            PackSizeText = string.IsNullOrWhiteSpace(req.PackSizeText) ? null : req.PackSizeText.Trim(),
            CreatedUtc = DateTime.UtcNow,
            UpdatedUtc = DateTime.UtcNow
        };

        _db.PurchaseLines.Add(line);
        await _db.SaveChangesAsync();

        return line.Id;
    }


    public async Task UpdateLineAsync(ClaimsPrincipal user, Guid purchaseId, Guid lineId, UpdatePurchaseLineRequest req)
    {
        var userId = await UserIdOrThrow(user);

        var purchase = await _db.Purchases
            .Include(p => p.Lines)
            .FirstOrDefaultAsync(p => p.Id == purchaseId && p.UserId == userId)
            ?? throw new KeyNotFoundException("Purchase not found.");

        var line = purchase.Lines.FirstOrDefault(l => l.Id == lineId)
            ?? throw new KeyNotFoundException("Purchase line not found.");

        var ingredientOk = await _db.Ingredients.AnyAsync(i => i.Id == req.IngredientId && i.UserId == userId);
        if (!ingredientOk) throw new KeyNotFoundException("Ingredient not found.");

        if (string.IsNullOrWhiteSpace(req.Unit)) throw new ArgumentException("Unit is required.");
        if (req.Quantity <= 0) throw new ArgumentException("Quantity must be > 0.");
        if (req.LineTotal < 0) throw new ArgumentException("LineTotal must be >= 0.");

        line.IngredientId = req.IngredientId;
        line.Quantity = req.Quantity;
        line.Unit = req.Unit.Trim();
        line.LineTotal = req.LineTotal;
        line.PackSizeText = string.IsNullOrWhiteSpace(req.PackSizeText) ? null : req.PackSizeText.Trim();
        line.UpdatedUtc = DateTime.UtcNow;

        purchase.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
    }

    public async Task RemoveLineAsync(ClaimsPrincipal user, Guid purchaseId, Guid lineId)
    {
        var userId = await UserIdOrThrow(user);

        var purchase = await _db.Purchases
            .Include(p => p.Lines)
            .FirstOrDefaultAsync(p => p.Id == purchaseId && p.UserId == userId)
            ?? throw new KeyNotFoundException("Purchase not found.");

        var line = purchase.Lines.FirstOrDefault(l => l.Id == lineId)
            ?? throw new KeyNotFoundException("Purchase line not found.");

        purchase.Lines.Remove(line);
        purchase.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
    }
}
