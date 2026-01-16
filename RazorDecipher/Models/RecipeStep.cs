using System.ComponentModel.DataAnnotations;

namespace RazorDecipher.Models;

public class RecipeStep
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid RecipeId { get; set; }
    public Recipe Recipe { get; set; } = default!;

    public int StepNumber { get; set; }

    [Required, MaxLength(4000)]
    public string Text { get; set; } = default!;
}
