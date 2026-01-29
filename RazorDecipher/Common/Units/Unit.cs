namespace RazorDecipher.Common.Units;

public sealed record Unit(
    string Abbreviation,
    string Name,
    UnitKind Kind
);
