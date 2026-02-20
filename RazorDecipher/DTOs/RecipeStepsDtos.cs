using System.ComponentModel.DataAnnotations;

namespace RazorDecipher.DTOs;

public record RecipeStepListItem(
    Guid Id,
    int StepNumber,
    string Text
);

public class AddRecipeStepRequest
{
    [Required, MaxLength(4000)]
    public string Text { get; set; } = default!;

    // Optional insert position (rarely needed now; default is append)
    public int? StepNumber { get; set; }
}

public class UpdateRecipeStepRequest
{
    [Required, MaxLength(4000)]
    public string Text { get; set; } = default!;

    public int? StepNumber { get; set; }
}

public class ReorderRecipeStepsRequest
{
    [Required]
    public List<Guid> OrderedIds { get; set; } = new();
}
