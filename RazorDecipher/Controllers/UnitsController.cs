using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RazorDecipher.DTOs;
using RazorDecipher.Stores;

namespace RazorDecipher.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public sealed class UnitsController : ControllerBase
{
    private readonly UnitStore _unitStore;

    public UnitsController(UnitStore unitStore)
        => _unitStore = unitStore;

    [HttpGet]
    public ActionResult<List<UnitDto>> Get()
        => Ok(_unitStore.GetAll());
}
