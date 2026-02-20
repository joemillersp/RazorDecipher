using System.ComponentModel.DataAnnotations;

namespace RazorDecipher.Models;

public class PurchaseLine
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public Guid PurchaseId { get; set; }
    public Purchase Purchase { get; set; } = default!;

    [Required]
    public Guid IngredientId { get; set; }
    public Ingredient Ingredient { get; set; } = default!;

    public decimal Quantity { get; set; }

    [Required, MaxLength(50)]
    public string Unit { get; set; } = default!; // canonical abbreviation, e.g. "g", "lb", "ml"

    public decimal LineTotal { get; set; }

    [MaxLength(200)]
    public string? PackSizeText { get; set; }

    public DateTime CreatedUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedUtc { get; set; } = DateTime.UtcNow;
}
