using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using RazorDecipher.DTOs;

namespace RazorDecipher.Services;

// Optional but recommended so you can register like AddHttpClient<IReceiptParseService, OpenAiReceiptParseService>()
public interface IReceiptParseService
{
    Task<PurchaseParseDraft> ParseAsync(
        byte[] fileBytes,
        string contentType,
        string fileName,
        string locale = "US",
        CancellationToken ct = default);
}

public sealed class OpenAiReceiptParseService : IReceiptParseService
{
    private static readonly Uri ResponsesUri = new("https://api.openai.com/v1/responses");

    private readonly HttpClient _http;
    private readonly string _apiKey;
    private readonly string _model;

    private static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    public OpenAiReceiptParseService(HttpClient http, IConfiguration config)
    {
        _http = http;

        _apiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY")
                 ?? throw new InvalidOperationException("OPENAI_API_KEY is not set.");

        // Keep consistent with your density service default.
        _model = config["OpenAI:Model"] ?? "gpt-4o-mini";
    }

    public async Task<PurchaseParseDraft> ParseAsync(
        byte[] fileBytes,
        string contentType,
        string fileName,
        string locale = "US",
        CancellationToken ct = default)
    {
        if (fileBytes is null || fileBytes.Length == 0)
            throw new ArgumentException("File is empty.", nameof(fileBytes));

        var isPdf = contentType.Equals("application/pdf", StringComparison.OrdinalIgnoreCase);
        var isImage = contentType.StartsWith("image/", StringComparison.OrdinalIgnoreCase);

        if (!isPdf && !isImage)
            throw new NotSupportedException($"Unsupported content type for parsing: {contentType}");

        var b64 = Convert.ToBase64String(fileBytes);

        // Strict JSON schema for draft
        var schema = new
        {
            type = "object",
            additionalProperties = false,
            properties = new
            {
                vendorName = new { type = new object[] { "string", "null" } },
                purchasedAtUtc = new { type = new object[] { "string", "null" }, description = "ISO8601 datetime if present" },
                referenceNumber = new { type = new object[] { "string", "null" } },
                subtotal = new { type = new object[] { "number", "null" } },
                tax = new { type = new object[] { "number", "null" } },
                total = new { type = new object[] { "number", "null" } },
                notes = new { type = new object[] { "string", "null" } },
                lines = new
                {
                    type = "array",
                    items = new
                    {
                        type = "object",
                        additionalProperties = false,
                        properties = new
                        {
                            description = new { type = "string" },
                            quantity = new { type = new object[] { "number", "null" } },
                            unit = new { type = new object[] { "string", "null" } },
                            unitPrice = new { type = new object[] { "number", "null" } },
                            lineTotal = new { type = new object[] { "number", "null" } }
                        },
                        required = new[] { "description", "quantity", "unit", "unitPrice", "lineTotal" }
                    }
                }
            },
            required = new[] { "vendorName", "purchasedAtUtc", "referenceNumber", "subtotal", "tax", "total", "lines", "notes" }
        };

        var instructions = """
Return ONLY valid JSON matching the provided JSON Schema. Do not include commentary.
Rules:
- If you cannot confidently read a value, return null (not guesses).
- 'purchasedAtUtc' should be ISO8601. If the receipt has a local date/time only, still output ISO8601 without timezone.
- Lines should be purchase items (ignore payment method/tender lines).
- 'description' should be concise (e.g., "Whole milk", "Chicken thighs").
""";

        var userText = $"""
Locale: {locale}
Filename: {fileName}
Extract merchant/vendor, date/time, totals (if visible), and line items.
""";

        object filePart =
            isPdf
                ? new
                {
                    type = "input_file",
                    filename = string.IsNullOrWhiteSpace(fileName) ? "receipt.pdf" : fileName,
                    file_data = $"data:application/pdf;base64,{b64}",
                }
                : new
                {
                    type = "input_image",
                    image_url = $"data:{contentType};base64,{b64}",
                };

        // Match your density-service payload style: instructions + input + text.format
        var payload = new
        {
            model = _model,
            instructions,
            input = new object[]
            {
                new
                {
                    role = "user",
                    content = new object[]
                    {
                        new { type = "input_text", text = userText },
                        filePart
                    }
                }
            },
            text = new
            {
                format = new
                {
                    type = "json_schema",
                    name = "receipt_parse",
                    strict = true,
                    schema
                }
            }
        };

        var jsonText = await SendAndExtractOutputTextAsync(payload, ct);

        var draft = JsonSerializer.Deserialize<PurchaseParseDraft>(
            jsonText,
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true }
        ) ?? throw new InvalidOperationException("Failed to deserialize receipt parse draft.");

        // Normalize: drop empty lines
        draft = draft with
        {
            Lines = (draft.Lines ?? new List<PurchaseParseLineDraft>())
                .Where(l => !string.IsNullOrWhiteSpace(l.Description))
                .ToList()
        };

        return draft;
    }

    private async Task<string> SendAndExtractOutputTextAsync(object payload, CancellationToken ct)
    {
        using var msg = new HttpRequestMessage(HttpMethod.Post, ResponsesUri);
        msg.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);
        msg.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        msg.Content = new StringContent(JsonSerializer.Serialize(payload, Json), Encoding.UTF8, "application/json");

        using var res = await _http.SendAsync(msg, ct);
        var body = await res.Content.ReadAsStringAsync(ct);

        if (!res.IsSuccessStatusCode)
        {
            if (res.StatusCode == HttpStatusCode.BadRequest)
                throw new InvalidOperationException($"OpenAI 400 Bad Request: {body}");

            throw new InvalidOperationException($"OpenAI error {(int)res.StatusCode}: {body}");
        }

        using var doc = JsonDocument.Parse(body);
        return ExtractOutputText(doc) ?? throw new InvalidOperationException("OpenAI returned no output text.");
    }

    private static string? ExtractOutputText(JsonDocument doc)
    {
        var root = doc.RootElement;

        // Prefer top-level convenience if present
        if (root.TryGetProperty("output_text", out var outputTextEl) && outputTextEl.ValueKind == JsonValueKind.String)
        {
            var s = outputTextEl.GetString();
            if (!string.IsNullOrWhiteSpace(s)) return s;
        }

        // Otherwise scan output blocks safely
        if (!root.TryGetProperty("output", out var outputEl) || outputEl.ValueKind != JsonValueKind.Array)
            return null;

        foreach (var item in outputEl.EnumerateArray())
        {
            if (!item.TryGetProperty("content", out var contentEl) || contentEl.ValueKind != JsonValueKind.Array)
                continue;

            foreach (var block in contentEl.EnumerateArray())
            {
                if (block.TryGetProperty("text", out var textEl) && textEl.ValueKind == JsonValueKind.String)
                {
                    var t = textEl.GetString();
                    if (!string.IsNullOrWhiteSpace(t)) return t;
                }
            }
        }

        return null;
    }
}