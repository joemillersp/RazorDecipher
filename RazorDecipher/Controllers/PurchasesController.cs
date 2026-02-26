using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RazorDecipher.DTOs;
using RazorDecipher.Services;
using RazorDecipher.Stores;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PurchasesController : ControllerBase
{
    private readonly PurchaseStore _store;
    private readonly IReceiptParseService _parser;
    private readonly IWebHostEnvironment _env;

    public PurchasesController(PurchaseStore store, IReceiptParseService parser, IWebHostEnvironment env)
    {
        _store = store;
        _parser = parser;
        _env = env;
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

    // ----------------------------
    // NEW: Upload + Parse
    // POST /api/purchases/upload (multipart/form-data)
    // ----------------------------
    [HttpPost("upload")]
    [RequestSizeLimit(15_000_000)] // 15MB
    public async Task<ActionResult<PurchaseUploadParseResponse>> UploadAndParse([FromForm] PurchaseUploadRequest req)
    {
        var file = req.File;
        var locale = req.Locale ?? "US";

        if (file == null || file.Length == 0)
            return BadRequest("File is required.");

        if (file.Length > 15_000_000)
            return BadRequest("File too large (max 15MB).");

        var ct = (file.ContentType ?? "").Trim();
        if (string.IsNullOrWhiteSpace(ct))
            ct = "application/octet-stream";

        // Liberal accept list (store anything reasonable, but parse only images for now)
        var allowed = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "application/pdf",
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/heic",
            "image/heif"
        };

        if (!allowed.Contains(ct))
            return BadRequest($"Unsupported content type: {ct}");

        // Save file to disk (dev MVP). storageKey is relative.
        var uploadsRoot = Path.Combine(_env.ContentRootPath, "App_Data", "uploads");
        Directory.CreateDirectory(uploadsRoot);

        var uploadId = Guid.NewGuid();
        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext)) ext = ".bin";

        var storageKey = Path.Combine("App_Data", "uploads", $"{uploadId}{ext}");
        var fullPath = Path.Combine(_env.ContentRootPath, storageKey);

        await using (var fs = System.IO.File.Create(fullPath))
        {
            await file.CopyToAsync(fs);
        }

        // Create upload record
        var upload = await _store.CreateUploadAsync(
            User,
            file.FileName,
            ct,
            file.Length,
            storageKey.Replace("\\", "/")
        );

        try
        {
            var bytes = await System.IO.File.ReadAllBytesAsync(fullPath);

            var draft = await _parser.ParseAsync(bytes, ct, file.FileName, locale ?? "US");

            await _store.UpdateUploadParsedAsync(User, upload.Id, draft);

            return Ok(new PurchaseUploadParseResponse(
                upload.Id,
                upload.OriginalFileName,
                upload.ContentType,
                upload.SizeBytes,
                draft
            ));
        }
        catch (Exception ex)
        {
            await _store.MarkUploadFailedAsync(User, upload.Id, ex.Message);
            return BadRequest(ex.Message);
        }
    }

    // ----------------------------
    // NEW: Confirm parsed draft into real Purchase + Lines
    // POST /api/purchases/confirm
    // ----------------------------
    [HttpPost("confirm")]
    public async Task<ActionResult<PurchaseConfirmResponse>> Confirm([FromBody] PurchaseConfirmRequest req)
    {
        var id = await _store.ConfirmUploadAsync(User, req);
        return Ok(new PurchaseConfirmResponse(id));
    }

    // GET /api/purchases/paged?q=costco&page=1&pageSize=25&sort=purchasedAtUtc&dir=desc
    [HttpGet("paged")]
    public async Task<ActionResult<PagedResult<PurchaseListItem>>> GetPaged(
        [FromQuery] string? q,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        [FromQuery] string? sort = "purchasedAtUtc",
        [FromQuery] string? dir = "desc")
    {
        var result = await _store.GetPagedAsync(User, q, page, pageSize, sort, dir);
        return Ok(result);
    }
}