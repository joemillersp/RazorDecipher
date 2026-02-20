namespace RazorDecipher.DTOs
{
    public record PurchaseListItem(
        Guid Id,
        DateTime PurchasedAtUtc,
        string? VendorName,
        string? ReferenceNumber,
        DateTime UpdatedUtc,
        int LineCount,
        decimal Total
    );

    public record PurchaseLineDto(
        Guid Id,
        Guid IngredientId,
        string IngredientName,
        decimal Quantity,
        string Unit,
        decimal LineTotal,
        string? PackSizeText,
        DateTime UpdatedUtc
    );

    public record PurchaseDetail(
        Guid Id,
        DateTime PurchasedAtUtc,
        string? VendorName,
        string? ReferenceNumber,
        string? Notes,
        DateTime CreatedUtc,
        DateTime UpdatedUtc,
        List<PurchaseLineDto> Lines
    );

    public record CreatePurchaseRequest(
        DateTime PurchasedAtUtc,
        string? VendorName,
        string? ReferenceNumber,
        string? Notes
    );

    public record UpdatePurchaseRequest(
        DateTime PurchasedAtUtc,
        string? VendorName,
        string? ReferenceNumber,
        string? Notes
    );

    public record AddPurchaseLineRequest(
        Guid IngredientId,
        decimal Quantity,
        string Unit,
        decimal LineTotal,
        string? PackSizeText
    );

    public record UpdatePurchaseLineRequest(
        Guid IngredientId,
        decimal Quantity,
        string Unit,
        decimal LineTotal,
        string? PackSizeText
    );
}
