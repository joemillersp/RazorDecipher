namespace RazorDecipher.Domain.Density;

public record DensitySuggestRequest(
    string IngredientName,
    string? Brand = null,
    string? Notes = null,
    string Locale = "US"
);

public record DensitySuggestion(
    decimal MassValue,
    string MassUnit,     // e.g. "g", "oz", "lb"
    decimal VolumeValue,
    string VolumeUnit,   // e.g. "ml", "tsp", "tbsp", "cup"
    string Confidence,   // "high" | "medium" | "low"
    string? Note = null
);

public record DensitySuggestResponse(
    List<DensitySuggestion> Suggestions
);
