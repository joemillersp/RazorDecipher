namespace RazorDecipher.Common.Units;

/// <summary>
/// Canonical list of culinary units used by the application.
/// 
/// IMPORTANT:
/// - All volume units are US Customary (NOT Imperial).
/// - Metric units are SI.
/// - Colloquial units require density or heuristics.
/// </summary>
public static class Units
{
    // =========================
    // Mass (weight)
    // =========================
    public static readonly Unit Gram = new("g", "Gram", UnitKind.Mass);
    public static readonly Unit Kilogram = new("kg", "Kilogram", UnitKind.Mass);
    public static readonly Unit Milligram = new("mg", "Milligram", UnitKind.Mass);
    public static readonly Unit Ounce = new("oz", "Ounce", UnitKind.Mass);
    public static readonly Unit Pound = new("lb", "Pound", UnitKind.Mass);

    // =========================
    // Volume (US Customary)
    // =========================
    public static readonly Unit Milliliter = new("ml", "Milliliter", UnitKind.Volume);
    public static readonly Unit Liter = new("l", "Liter", UnitKind.Volume);

    public static readonly Unit Teaspoon = new("tsp", "Teaspoon (US)", UnitKind.Volume);
    public static readonly Unit Tablespoon = new("tbsp", "Tablespoon (US)", UnitKind.Volume);
    public static readonly Unit FluidOunce = new("fl oz", "Fluid Ounce (US)", UnitKind.Volume);
    public static readonly Unit Cup = new("cup", "Cup (US)", UnitKind.Volume);
    public static readonly Unit Pint = new("pt", "Pint (US)", UnitKind.Volume);
    public static readonly Unit Quart = new("qt", "Quart (US)", UnitKind.Volume);
    public static readonly Unit Gallon = new("gal", "Gallon (US)", UnitKind.Volume);

    // =========================
    // Colloquial / Non-Exact
    // =========================
    public static readonly Unit Qty = new("qty", "Quantity", UnitKind.Colloquial);
    public static readonly Unit Pinch = new("pinch", "Pinch", UnitKind.Colloquial);
    public static readonly Unit Dash = new("dash", "Dash", UnitKind.Colloquial);
    public static readonly Unit Drop = new("drop", "Drop", UnitKind.Colloquial);
    public static readonly Unit Clove = new("clove", "Clove", UnitKind.Colloquial);

    // =========================
    // Collections
    // =========================
    public static readonly IReadOnlyList<Unit> All = new[]
    {
        // Mass
        Gram, Kilogram, Milligram, Ounce, Pound,

        // Volume
        Milliliter, Liter,
        Teaspoon, Tablespoon, FluidOunce,
        Cup, Pint, Quart, Gallon,

        // Colloquial
        Qty, Pinch, Dash, Drop, Clove
    };

    public static readonly IReadOnlyList<Unit> MassUnits =
        All.Where(u => u.Kind == UnitKind.Mass).ToList();

    public static readonly IReadOnlyList<Unit> VolumeUnits =
        All.Where(u => u.Kind == UnitKind.Volume).ToList();

    public static readonly IReadOnlyList<Unit> ColloquialUnits =
        All.Where(u => u.Kind == UnitKind.Colloquial).ToList();

    public static Unit? FromAbbreviation(string abbr)
        => All.FirstOrDefault(u => u.Abbreviation == abbr);
}
