using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RazorDecipher.DTOs;
using RazorDecipher.Stores;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PurchasesController : ControllerBase
{
    private readonly PurchaseStore _store;

    public PurchasesController(PurchaseStore store)
    {
        _store = store;
    }

    [HttpGet]
    public async Task<IActionResult> Get()
        => Ok(await _store.GetAllAsync(User));

    [HttpPost]
    public async Task<IActionResult> Create(CreatePurchaseRequest req)
    {
        var id = await _store.CreateAsync(User, req);
        return Ok(new { Id = id });
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetOne(Guid id)
    {
        var p = await _store.GetOneAsync(User, id);
        return p is null ? NotFound() : Ok(p);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, UpdatePurchaseRequest req)
    {
        await _store.UpdateAsync(User, id, req);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        await _store.DeleteAsync(User, id);
        return NoContent();
    }

    // Lines (nested)
    [HttpPost("{id:guid}/lines")]
    public async Task<IActionResult> AddLine(Guid id, AddPurchaseLineRequest req)
    {
        var lineId = await _store.AddLineAsync(User, id, req);
        return Ok(new { Id = lineId });
    }

    [HttpPut("{id:guid}/lines/{lineId:guid}")]
    public async Task<IActionResult> UpdateLine(Guid id, Guid lineId, UpdatePurchaseLineRequest req)
    {
        await _store.UpdateLineAsync(User, id, lineId, req);
        return NoContent();
    }

    [HttpDelete("{id:guid}/lines/{lineId:guid}")]
    public async Task<IActionResult> RemoveLine(Guid id, Guid lineId)
    {
        await _store.RemoveLineAsync(User, id, lineId);
        return NoContent();
    }
}
