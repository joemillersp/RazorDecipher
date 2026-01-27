namespace RazorDecipher.DTOs
{
    public record AddRecipeIngredientRequest(
        Guid IngredientId,
        decimal Qty,
        string Unit,
        int? SortOrder
    );
}
