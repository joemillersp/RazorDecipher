using System.ComponentModel.DataAnnotations;

namespace RazorDecipher.Models;

public class Recipe
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public string UserId { get; set; } = default!;

    [Required, MaxLength(200)]
    public string Name { get; set; } = default!;

    [MaxLength(2000)]
    public string? Description { get; set; }

    public decimal YieldQty { get; set; } = 1;
    [MaxLength(50)]
    public string YieldUnit { get; set; } = "portion";

    public decimal? SalePrice { get; set; }

    public DateTime CreatedUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedUtc { get; set; } = DateTime.UtcNow;

    public List<RecipeIngredient> Ingredients { get; set; } = new();
    public List<RecipeStep> Steps { get; set; } = new();
}
