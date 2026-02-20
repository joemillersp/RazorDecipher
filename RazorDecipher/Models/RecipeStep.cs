using System.ComponentModel.DataAnnotations;

namespace RazorDecipher.Models;

public class RecipeStep
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid RecipeId { get; set; }
    public Recipe Recipe { get; set; } = default!;

    // This is effectively "SortOrder" (1-based).
    public int StepNumber { get; set; }

    [Required, MaxLength(4000)]
    public string Text { get; set; } = default!;

    public DateTime CreatedUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedUtc { get; set; } = DateTime.UtcNow;
}
