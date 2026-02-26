using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using RazorDecipher.Data;
using RazorDecipher.DTOs;
using RazorDecipher.Models;
using System.Security.Claims;
using RazorDecipher.Services;
using System.Text.Json;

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

    public async Task<PagedResult<PurchaseListItem>> GetPagedAsync(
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
        var sortKey = (sort ?? "purchasedAtUtc").Trim().ToLowerInvariant();
        var dirKey = (dir ?? "desc").Trim().ToLowerInvariant();
        var desc = dirKey != "asc";

        IQueryable<Purchase> baseQuery = _db.Purchases
            .AsNoTracking()
            .Where(p => p.UserId == userId);

        // search (VendorName + ReferenceNumber + Notes)
        if (!string.IsNullOrWhiteSpace(qTrim))
        {
            var qLower = qTrim.ToLower();
            baseQuery = baseQuery.Where(p =>
                (p.VendorName != null && p.VendorName.ToLower().Contains(qLower)) ||
                (p.ReferenceNumber != null && p.ReferenceNumber.ToLower().Contains(qLower)) ||
                (p.Notes != null && p.Notes.ToLower().Contains(qLower))
            );
        }

        var total = await baseQuery.CountAsync();
        var totalPages = (int)Math.Ceiling(total / (double)pageSize);
        if (totalPages == 0) totalPages = 1;
        if (page > totalPages) page = totalPages;

        // ORDER BY BEFORE projecting
        // Supported sort keys:
        // purchasedAtUtc, updatedUtc, vendorName, referenceNumber, linesCount, total
        if (sortKey == "linescount")
        {
            baseQuery = desc
                ? baseQuery.OrderByDescending(p => p.Lines.Count).ThenByDescending(p => p.PurchasedAtUtc)
                : baseQuery.OrderBy(p => p.Lines.Count).ThenByDescending(p => p.PurchasedAtUtc);
        }
        else if (sortKey == "total")
        {
            // Note: Sum over empty collection -> 0 (EF typically translates fine)
            baseQuery = desc
                ? baseQuery.OrderByDescending(p => p.Lines.Sum(l => l.LineTotal)).ThenByDescending(p => p.PurchasedAtUtc)
                : baseQuery.OrderBy(p => p.Lines.Sum(l => l.LineTotal)).ThenByDescending(p => p.PurchasedAtUtc);
        }
        else
        {
            baseQuery = (sortKey, desc) switch
            {
                ("purchasedatutc", false) => baseQuery.OrderBy(p => p.PurchasedAtUtc),
                ("purchasedatutc", true) => baseQuery.OrderByDescending(p => p.PurchasedAtUtc),

                ("updatedutc", false) => baseQuery.OrderBy(p => p.UpdatedUtc).ThenByDescending(p => p.PurchasedAtUtc),
                ("updatedutc", true) => baseQuery.OrderByDescending(p => p.UpdatedUtc).ThenByDescending(p => p.PurchasedAtUtc),

                ("vendorname", false) => baseQuery.OrderBy(p => p.VendorName).ThenByDescending(p => p.PurchasedAtUtc),
                ("vendorname", true) => baseQuery.OrderByDescending(p => p.VendorName).ThenByDescending(p => p.PurchasedAtUtc),

                ("referencenumber", false) => baseQuery.OrderBy(p => p.ReferenceNumber).ThenByDescending(p => p.PurchasedAtUtc),
                ("referencenumber", true) => baseQuery.OrderByDescending(p => p.ReferenceNumber).ThenByDescending(p => p.PurchasedAtUtc),

                _ => baseQuery.OrderByDescending(p => p.PurchasedAtUtc),
            };
        }

        // paging on entity query
        var pageQuery = baseQuery
            .Skip((page - 1) * pageSize)
            .Take(pageSize);

        // project AFTER paging
        var items = await pageQuery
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

        return new PagedResult<PurchaseListItem>(
            items,
            page,
            pageSize,
            total,
            totalPages
        );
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

    public async Task<PurchaseUpload> CreateUploadAsync(
        ClaimsPrincipal user,
        string originalFileName,
        string contentType,
        long sizeBytes,
        string storageKey)
    {
        var userId = await UserIdOrThrow(user);

        var u = new PurchaseUpload
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            OriginalFileName = originalFileName,
            ContentType = contentType,
            SizeBytes = sizeBytes,
            StorageKey = storageKey,
            Status = PurchaseUploadStatus.Uploaded,
            CreatedUtc = DateTime.UtcNow,
            UpdatedUtc = DateTime.UtcNow
        };

        _db.PurchaseUploads.Add(u);
        await _db.SaveChangesAsync();
        return u;
    }

    public async Task UpdateUploadParsedAsync(ClaimsPrincipal user, Guid uploadId, PurchaseParseDraft draft)
    {
        var userId = await UserIdOrThrow(user);

        var u = await _db.PurchaseUploads
            .FirstOrDefaultAsync(x => x.Id == uploadId && x.UserId == userId)
            ?? throw new KeyNotFoundException("Upload not found.");

        u.ParsedJson = JsonSerializer.Serialize(draft);
        u.Status = PurchaseUploadStatus.Parsed;
        u.ErrorMessage = null;
        u.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
    }

    public async Task MarkUploadFailedAsync(ClaimsPrincipal user, Guid uploadId, string error)
    {
        var userId = await UserIdOrThrow(user);

        var u = await _db.PurchaseUploads
            .FirstOrDefaultAsync(x => x.Id == uploadId && x.UserId == userId)
            ?? throw new KeyNotFoundException("Upload not found.");

        u.Status = PurchaseUploadStatus.Failed;
        u.ErrorMessage = (error ?? "Unknown error").Trim();
        u.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
    }

    // Confirm = create Purchase + lines (and create missing Ingredients as requested)
    public async Task<Guid> ConfirmUploadAsync(ClaimsPrincipal user, PurchaseConfirmRequest req)
    {
        var userId = await UserIdOrThrow(user);

        var upload = await _db.PurchaseUploads
            .FirstOrDefaultAsync(x => x.Id == req.UploadId && x.UserId == userId)
            ?? throw new KeyNotFoundException("Upload not found.");

        if (upload.Status == PurchaseUploadStatus.Confirmed && upload.PurchaseId.HasValue)
            return upload.PurchaseId.Value;

        if (req.Lines == null || req.Lines.Count == 0)
            throw new ArgumentException("At least one line is required.");

        // Transaction keeps it clean
        using var tx = await _db.Database.BeginTransactionAsync();

        var purchase = new Purchase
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

        _db.Purchases.Add(purchase);

        foreach (var l in req.Lines)
        {
            if (l.LineTotal < 0) throw new ArgumentException("LineTotal must be >= 0.");
            if (l.Quantity <= 0) throw new ArgumentException("Quantity must be > 0.");
            if (string.IsNullOrWhiteSpace(l.Unit)) throw new ArgumentException("Unit is required.");

            Guid ingredientId;

            if (l.IngredientId.HasValue)
            {
                var ok = await _db.Ingredients.AnyAsync(i => i.Id == l.IngredientId.Value && i.UserId == userId);
                if (!ok) throw new KeyNotFoundException("Ingredient not found.");
                ingredientId = l.IngredientId.Value;
            }
            else if (l.CreateIngredient is not null)
            {
                // Use your existing quick-create logic style, but inline to avoid dependency loops.
                var name = (l.CreateIngredient.Name ?? "").Trim();
                if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("CreateIngredient.Name required.");

                var defaultUnit = string.IsNullOrWhiteSpace(l.CreateIngredient.DefaultUnit) ? "g" : l.CreateIngredient.DefaultUnit.Trim();
                var isGeneral = l.CreateIngredient.IsGeneral;
                var brand = isGeneral ? null : (string.IsNullOrWhiteSpace(l.CreateIngredient.Brand) ? null : l.CreateIngredient.Brand.Trim());

                var existing = await _db.Ingredients
                    .Where(i => i.UserId == userId)
                    .Where(i => i.Name.ToLower() == name.ToLower())
                    .Where(i => (i.Brand ?? "") == (brand ?? ""))
                    .FirstOrDefaultAsync();

                if (existing != null)
                {
                    ingredientId = existing.Id;
                }
                else
                {
                    var ing = new Ingredient
                    {
                        Id = Guid.NewGuid(),
                        UserId = userId,
                        Name = name,
                        DefaultUnit = defaultUnit,
                        UpdatedUtc = DateTime.UtcNow,
                        IsGeneral = isGeneral,
                        Brand = brand
                    };
                    _db.Ingredients.Add(ing);
                    ingredientId = ing.Id;
                }
            }
            else
            {
                throw new ArgumentException("Each line must have IngredientId or CreateIngredient.");
            }

            var pl = new PurchaseLine
            {
                Id = Guid.NewGuid(),
                PurchaseId = purchase.Id,
                IngredientId = ingredientId,
                Quantity = l.Quantity,
                Unit = l.Unit.Trim(),
                LineTotal = l.LineTotal,
                PackSizeText = string.IsNullOrWhiteSpace(l.PackSizeText) ? null : l.PackSizeText.Trim(),
                CreatedUtc = DateTime.UtcNow,
                UpdatedUtc = DateTime.UtcNow
            };

            _db.PurchaseLines.Add(pl);
        }

        await _db.SaveChangesAsync();

        upload.Status = PurchaseUploadStatus.Confirmed;
        upload.PurchaseId = purchase.Id;
        upload.UpdatedUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        await tx.CommitAsync();

        return purchase.Id;
    }
}
