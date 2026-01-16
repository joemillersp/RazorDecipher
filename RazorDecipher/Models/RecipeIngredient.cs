using System.ComponentModel.DataAnnotations;

namespace RazorDecipher.Models;

public class RecipeIngredient
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid RecipeId { get; set; }
    public Recipe Recipe { get; set; } = default!;

    public Guid IngredientId { get; set; }
    public Ingredient Ingredient { get; set; } = default!;

    public decimal Qty { get; set; }

    [MaxLength(50)]
    public string Unit { get; set; } = "g";

    public int SortOrder { get; set; }
}
