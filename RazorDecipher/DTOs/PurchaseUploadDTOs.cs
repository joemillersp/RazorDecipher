namespace RazorDecipher.DTOs;

// What we return to the UI after parse
public record PurchaseParseDraft(
    string? VendorName,
    DateTime? PurchasedAtUtc,
    string? ReferenceNumber,
    decimal? Subtotal,
    decimal? Tax,
    decimal? Total,
    List<PurchaseParseLineDraft> Lines,
    string? Notes
);

public record PurchaseParseLineDraft(
    string Description,
    decimal? Quantity,
    string? Unit,
    decimal? UnitPrice,
    decimal? LineTotal
);

// POST /api/purchases/upload (response)
public record PurchaseUploadParseResponse(
    Guid UploadId,
    string OriginalFileName,
    string ContentType,
    long SizeBytes,
    PurchaseParseDraft Draft
);

// For the confirm step, UI sends either an IngredientId OR “create ingredient”
public record PurchaseConfirmLine(
    string Description,
    Guid? IngredientId,
    QuickCreateIngredientRequest? CreateIngredient, // reuse your existing DTO
    decimal Quantity,
    string Unit,
    decimal LineTotal,
    string? PackSizeText
);

// POST /api/purchases/confirm
public record PurchaseConfirmRequest(
    Guid UploadId,
    DateTime PurchasedAtUtc,
    string? VendorName,
    string? ReferenceNumber,
    string? Notes,
    List<PurchaseConfirmLine> Lines
);

public record PurchaseConfirmResponse(
    Guid PurchaseId
);