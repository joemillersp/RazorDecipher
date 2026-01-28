using System.ComponentModel.DataAnnotations;

namespace RazorDecipher.Models;

public class Ingredient
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public string UserId { get; set; } = default!;

    [Required, MaxLength(200)]
    public string Name { get; set; } = default!;

    [Required, MaxLength(50)]
    public string DefaultUnit { get; set; } = "g";

    public DateTime UpdatedUtc { get; set; } = DateTime.UtcNow;

    // ----------------------------
    // NEW: General / Brand
    // ----------------------------

    // If true, Brand should be hidden and stored as null.
    public bool IsGeneral { get; set; } = true;

    [MaxLength(200)]
    public string? Brand { get; set; }

    // ----------------------------
    // NEW: Optional density display pair
    // ----------------------------

    public decimal? DensityMassValue { get; set; }      // e.g. 120
    [MaxLength(20)]
    public string? DensityMassUnit { get; set; }        // e.g. "g", "oz", "lb"

    public decimal? DensityVolumeValue { get; set; }    // e.g. 1
    [MaxLength(20)]
    public string? DensityVolumeUnit { get; set; }      // e.g. "cup", "tbsp", "ml"

    // ----------------------------
    // EF navigation
    // ----------------------------
    public List<RecipeIngredient> RecipeIngredients { get; set; } = [];
}
