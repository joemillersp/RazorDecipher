namespace RazorDecipher.DTOs
{
    public record CreateRecipeRequest
    (
        string Name,
        decimal YieldQty,
        string YieldUnit
    );

    public record UpdateRecipeRequest(
        string Name,
        decimal YieldQty,
        string YieldUnit
    );
}
