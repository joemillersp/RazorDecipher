namespace RazorDecipher.DTOs
{
    public record CreateIngredientRequest(
        string Name,
        string DefaultUnit
    );
}
