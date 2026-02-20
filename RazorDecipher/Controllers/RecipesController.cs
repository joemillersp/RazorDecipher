using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RazorDecipher.DTOs;
using RazorDecipher.Stores;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class RecipesController : ControllerBase
{
    private readonly RecipeStore _recipeStore;

    public RecipesController(RecipeStore recipeStore)
    {
        _recipeStore = recipeStore;
    }

    [HttpGet]
    public async Task<IActionResult> Get()
        => Ok(await _recipeStore.GetAllAsync(User));

    [HttpPost]
    public async Task<IActionResult> Create(CreateRecipeRequest req)
    {
        var id = await _recipeStore.CreateAsync(User, req);
        return Ok(new { Id = id });
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetOne(Guid id)
    {
        var recipe = await _recipeStore.GetOneAsync(User, id);
        return recipe is null ? NotFound() : Ok(recipe);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, UpdateRecipeRequest req)
    {
        await _recipeStore.UpdateAsync(User, id, req);
        return NoContent();
    }

    [HttpGet("{id:guid}/ingredients")]
    public async Task<IActionResult> GetIngredients(Guid id)
        => Ok(await _recipeStore.GetIngredientsAsync(User, id));

    [HttpPost("{id:guid}/ingredients")]
    public async Task<IActionResult> AddIngredient(Guid id, AddRecipeIngredientRequest req)
    {
        var riId = await _recipeStore.AddIngredientAsync(User, id, req);
        return Ok(new { Id = riId });
    }

    [HttpPut("{id:guid}/ingredients/{riId:guid}")]
    public async Task<IActionResult> UpdateIngredient(
        Guid id,
        Guid riId,
        UpdateRecipeIngredientRequest req
    )
    {
        await _recipeStore.UpdateIngredientAsync(User, id, riId, req);
        return NoContent();
    }

    [HttpDelete("{id:guid}/ingredients/{riId:guid}")]
    public async Task<IActionResult> RemoveIngredient(Guid id, Guid riId)
    {
        await _recipeStore.RemoveIngredientAsync(User, id, riId);
        return NoContent();
    }

    [HttpPut("{id:guid}/ingredients/reorder")]
    public async Task<IActionResult> ReorderIngredients(Guid id, [FromBody] ReorderRecipeIngredientsRequest req)
    {
        await _recipeStore.ReorderIngredientsAsync(User, id, req);
        return NoContent();
    }


    [HttpGet("{id:guid}/steps")]
    public async Task<IActionResult> GetSteps(Guid id)
    => Ok(await _recipeStore.GetStepsAsync(User, id));

    [HttpPost("{id:guid}/steps")]
    public async Task<IActionResult> AddStep(Guid id, AddRecipeStepRequest req)
    {
        var stepId = await _recipeStore.AddStepAsync(User, id, req);
        return Ok(new { Id = stepId });
    }

    [HttpPut("{id:guid}/steps/{stepId:guid}")]
    public async Task<IActionResult> UpdateStep(Guid id, Guid stepId, UpdateRecipeStepRequest req)
    {
        await _recipeStore.UpdateStepAsync(User, id, stepId, req);
        return NoContent();
    }

    [HttpDelete("{id:guid}/steps/{stepId:guid}")]
    public async Task<IActionResult> RemoveStep(Guid id, Guid stepId)
    {
        await _recipeStore.RemoveStepAsync(User, id, stepId);
        return NoContent();
    }

    [HttpPut("{id:guid}/steps/reorder")]
    public async Task<IActionResult> ReorderSteps(Guid id, [FromBody] ReorderRecipeStepsRequest req)
    {
        await _recipeStore.ReorderStepsAsync(User, id, req);
        return NoContent();
    }

}
