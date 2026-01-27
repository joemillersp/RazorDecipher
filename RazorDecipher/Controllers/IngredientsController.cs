using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RazorDecipher.DTOs;
using RazorDecipher.Stores;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class IngredientsController : ControllerBase
{
    private readonly IngredientStore _ingredientStore;

    public IngredientsController(IngredientStore store)
    {
        _ingredientStore = store;
    }

    [HttpGet]
    public async Task<ActionResult<List<IngredientListItem>>> Get()
        => Ok(await _ingredientStore.GetAllAsync(User));

    [HttpPost]
    public async Task<ActionResult> Create(CreateIngredientRequest req)
    {
        await _ingredientStore.CreateAsync(User, req);
        return Ok();
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult> Update(Guid id, UpdateIngredientRequest req)
    {
        await _ingredientStore.UpdateAsync(User, id, req);
        return Ok();
    }

    [HttpDelete("{id:guid}")]
    public async Task<ActionResult> Delete(Guid id)
    {
        await _ingredientStore.DeleteAsync(User, id);
        return NoContent();
    }
}
