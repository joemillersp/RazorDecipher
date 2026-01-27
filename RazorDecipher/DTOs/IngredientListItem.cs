namespace RazorDecipher.DTOs
{
    public record IngredientListItem(
        Guid Id,
        string Name,
        string DefaultUnit,
        DateTime UpdatedUtc
    );
}
