namespace RazorDecipher.DTOs
{
    public record UpdateIngredientRequest(
        string Name,
        string DefaultUnit
    );
}
