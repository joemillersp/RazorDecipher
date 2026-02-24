namespace RazorDecipher.DTOs
{
    public record CreateIngredientRequest(
        string Name,
        string DefaultUnit,
        bool IsGeneral,
        string? Brand,
        decimal? DensityMassValue,
        string? DensityMassUnit,
        decimal? DensityVolumeValue,
        string? DensityVolumeUnit
    );

    public record UpdateIngredientRequest(
        string Name,
        string DefaultUnit,
        bool IsGeneral,
        string? Brand,
        decimal? DensityMassValue,
        string? DensityMassUnit,
        decimal? DensityVolumeValue,
        string? DensityVolumeUnit
    );

    public record IngredientListItem(
        Guid Id,
        string Name,
        string DefaultUnit,
        DateTime UpdatedUtc,
        bool IsGeneral,
        string? Brand,
        decimal? DensityMassValue,
        string? DensityMassUnit,
        decimal? DensityVolumeValue,
        string? DensityVolumeUnit,
        int RecipesCount
    );

    public record QuickCreateIngredientRequest(
        string Name,
        string DefaultUnit,
        bool IsGeneral,
        string? Brand
    );

    public record QuickCreateIngredientResponse(
        Guid Id,
        string Name,
        string DefaultUnit,
        bool IsGeneral,
        string? Brand
    );
}
