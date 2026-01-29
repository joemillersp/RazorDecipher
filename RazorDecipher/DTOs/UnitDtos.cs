namespace RazorDecipher.DTOs;

public record UnitDto(
    string Name,          // "gram"
    string Abbreviation,  // "g"
    string Kind           // "mass" | "volume" | "count" etc (string for now)
);
