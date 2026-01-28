using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using RazorDecipher.DTOs;

namespace RazorDecipher.Services;

public interface IDensitySuggestionService
{
    Task<DensitySuggestResponse> SuggestAsync(DensitySuggestRequest req, CancellationToken ct);
}

public sealed class OpenAiDensitySuggestionService : IDensitySuggestionService
{
    private static readonly Uri ResponsesUri = new("https://api.openai.com/v1/responses");

    private readonly HttpClient _http;
    private readonly string _apiKey;
    private readonly string _model;
    private readonly ILogger<OpenAiDensitySuggestionService> _log;


    private static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    public OpenAiDensitySuggestionService(HttpClient http, IConfiguration config, ILogger<OpenAiDensitySuggestionService> log)
    {
        _http = http;
        _log = log;
        _apiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY")
                 ?? throw new InvalidOperationException("OPENAI_API_KEY is not set.");

        // IMPORTANT: json_schema structured outputs are supported starting with GPT-4o family models.
        // Use gpt-4o-mini by default to avoid "unsupported" errors. :contentReference[oaicite:2]{index=2}
        _model = config["OpenAI:Model"] ?? "gpt-4o-mini";
    }

    public async Task<DensitySuggestResponse> SuggestAsync(DensitySuggestRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.IngredientName))
            throw new ArgumentException("IngredientName is required.", nameof(req));

        var (instructions, userText, schemaObject) = BuildPromptAndSchema(req);

        // 1) Try strict structured outputs (json_schema)
        var jsonSchemaPayload = BuildJsonSchemaPayload(_model, instructions, userText, schemaObject);

        var jsonText = await SendAndExtractOutputTextAsync(jsonSchemaPayload, ct);
        return DeserializeOrThrow(jsonText);
    }

    // ---------- payload builders ----------

    private static object BuildJsonSchemaPayload(string model, string instructions, string userText, object strictSchema)
        => new
        {
            model,
            instructions,
            // Input can be string OR array. We use array with simple string content. :contentReference[oaicite:3]{index=3}
            input = new object[]
            {
                new { role = "user", content = userText }
            },
            text = new
            {
                format = new
                {
                    type = "json_schema",
                    name = "density_suggestions",
                    strict = true,
                    schema = strictSchema
                }
            }
        };

    // ---------- HTTP + parsing ----------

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
            _log.LogError("OpenAI error {Status}: {Body}", (int)res.StatusCode, body);

            if (res.StatusCode == HttpStatusCode.BadRequest)
                throw new OpenAiBadRequest(body);

            throw new InvalidOperationException($"OpenAI error {(int)res.StatusCode}: {body}");
        }

        using var doc = JsonDocument.Parse(body);
        return ExtractOutputText(doc) ?? throw new InvalidOperationException("OpenAI returned no output text.");
    }

    private static string? ExtractOutputText(JsonDocument doc)
    {
        var root = doc.RootElement;

        // Prefer top-level convenience if present (some responses include it)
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
                // We care about blocks that carry text. Many blocks include "text" regardless of "type".
                if (block.TryGetProperty("text", out var textEl) && textEl.ValueKind == JsonValueKind.String)
                {
                    var t = textEl.GetString();
                    if (!string.IsNullOrWhiteSpace(t)) return t;
                }
            }
        }

        return null;
    }

    private static DensitySuggestResponse DeserializeOrThrow(string jsonText)
    {
        var parsed = JsonSerializer.Deserialize<DensitySuggestResponse>(jsonText, new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true
        });

        return parsed ?? throw new InvalidOperationException("Failed to parse OpenAI JSON into DensitySuggestResponse.");
    }

    private static (string instructions, string userText, object schema) BuildPromptAndSchema(DensitySuggestRequest req)
    {
        var allowedMass = new[] { "g", "oz", "lb" };
        var allowedVol = new[] { "ml", "tsp", "tbsp", "cup", "pt", "qt", "gal", "l" };

        // Strict JSON Schema (no extra keys)
        var schema = new
        {
            type = "object",
            additionalProperties = false,
            properties = new
            {
                suggestions = new
                {
                    type = "array",
                    minItems = 1,
                    maxItems = 3,
                    items = new
                    {
                        type = "object",
                        additionalProperties = false,
                        properties = new
                        {
                            massValue = new { type = "number" },
                            massUnit = new { type = "string", @enum = allowedMass },
                            volumeValue = new { type = "number" },
                            volumeUnit = new { type = "string", @enum = allowedVol },
                            confidence = new { type = "string", @enum = new[] { "high", "medium", "low" } },

                            // MUST be required, but can be null
                            note = new { type = new object[] { "string", "null" } }
                        },
                        required = new[]
                        {
                            "massValue", "massUnit", "volumeValue", "volumeUnit", "confidence", "note"
                        }
                    }
                }
            },
            required = new[] { "suggestions" }
        };

        var instructions =
          "Return ONLY valid JSON matching the provided JSON Schema. " +
          "Top-level must be an object with exactly one key: suggestions. " +
          "Use unit abbreviations only (g, oz, lb, ml, tsp, tbsp, cup, pt, qt, gal, l). " +
          "confidence must be one of: high, medium, low.";

        var userText = new StringBuilder()
            .AppendLine($"Ingredient: {req.IngredientName}")
            .AppendLine($"Locale: {req.Locale}")
            .ToString();

        return (instructions, userText, schema);
    }

    // ---------- local exception type ----------

    private sealed class OpenAiBadRequest : Exception
    {
        public string RawBody { get; }
        public OpenAiBadRequest(string rawBody) : base($"OpenAI 400 Bad Request: {rawBody}")
            => RawBody = rawBody;
    }
}
