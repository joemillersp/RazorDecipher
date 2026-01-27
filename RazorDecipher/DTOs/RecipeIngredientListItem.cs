namespace RazorDecipher.DTOs
{
    public record RecipeIngredientListItem(
        Guid Id,
        Guid IngredientId,
        string IngredientName,
        decimal Qty,
        string Unit,
        int SortOrder
    );
}
