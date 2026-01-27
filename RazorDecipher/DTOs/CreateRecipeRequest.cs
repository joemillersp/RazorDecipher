namespace RazorDecipher.DTOs
{
    public record CreateRecipeRequest
    (
        string Name,
        decimal YieldQty,
        string YieldUnit
    );
}
