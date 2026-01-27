namespace RazorDecipher.DTOs
{
    public record UpdateRecipeRequest(
        string Name,
        decimal YieldQty,
        string YieldUnit
        );
}
