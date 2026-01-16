using System.ComponentModel.DataAnnotations;

namespace RazorDecipher.Models;

public class Ingredient
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public string UserId { get; set; } = default!;

    [Required, MaxLength(200)]
    public string Name { get; set; } = default!;

    [MaxLength(50)]
    public string DefaultUnit { get; set; } = "g";

    // Cost per DefaultUnit (e.g., $ per g)
    public decimal CostPerUnit { get; set; }

    [MaxLength(200)]
    public string? Vendor { get; set; }

    [MaxLength(100)]
    public string? Sku { get; set; }

    public DateTime UpdatedUtc { get; set; } = DateTime.UtcNow;

    public List<RecipeIngredient> RecipeIngredients { get; set; } = new();
}
