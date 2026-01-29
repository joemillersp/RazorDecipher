namespace RazorDecipher.DTOs
{
    public record AddRecipeIngredientRequest(
        Guid IngredientId,
        decimal Qty,
        string Unit,
        int? SortOrder
    );
    public record UpdateRecipeIngredientRequest(
        decimal Qty,
        string Unit,
        int SortOrder
    );

    public record RecipeIngredientListItem(
        Guid Id,
        Guid IngredientId,
        string IngredientName,
        decimal Qty,
        string Unit,
        int SortOrder
    );

    public record ReorderRecipeIngredientsRequest(
        List<Guid> OrderedIds
    );
}
