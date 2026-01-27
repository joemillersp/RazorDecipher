namespace RazorDecipher.DTOs
{
    public record UpdateRecipeIngredientRequest(
        decimal Qty,
        string Unit,
        int SortOrder
    );
}
