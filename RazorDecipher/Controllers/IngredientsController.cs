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

    // POST /api/ingredients/quick
    // UI-first: used by the "create ingredient on the fly" flow.
    // Returns the created ingredient so the client can auto-select it.
    [HttpPost("quick")]
    public async Task<ActionResult<QuickCreateIngredientResponse>> QuickCreate(
        QuickCreateIngredientRequest req)
    {
        var created = await _ingredientStore.QuickCreateAsync(User, req);
        return Ok(created);
    }

    // GET /api/ingredients/paged?q=tom&page=1&pageSize=25&sort=updatedUtc&dir=desc
    [HttpGet("paged")]
    public async Task<ActionResult<PagedResult<IngredientListItem>>> GetPaged(
        [FromQuery] string? q,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        [FromQuery] string? sort = "updatedUtc",
        [FromQuery] string? dir = "desc")
    {
        var result = await _ingredientStore.GetPagedAsync(User, q, page, pageSize, sort, dir);
        return Ok(result);
    }
}
