using System.Text.Json.Serialization;

namespace RazorDecipher.DTOs;

public record DensitySuggestRequest(
    string IngredientName,
    string? Brand = null,
    string? Notes = null,
    string Locale = "US",
    string? DefaultUnitAbbreviation = null // NEW (can be mass OR volume)
);


public record DensitySuggestion(
    [property: JsonPropertyName("massValue")]
    decimal MassValue,

    [property: JsonPropertyName("massUnit")]
    string MassUnit,

    [property: JsonPropertyName("volumeValue")]
    decimal VolumeValue,

    [property: JsonPropertyName("volumeUnit")]
    string VolumeUnit,

    [property: JsonPropertyName("confidence")]
    string Confidence,

    [property: JsonPropertyName("note")]
    string? Note = null
);

public record DensitySuggestResponse(
    [property: JsonPropertyName("suggestions")]
    List<DensitySuggestion> Suggestions
);
