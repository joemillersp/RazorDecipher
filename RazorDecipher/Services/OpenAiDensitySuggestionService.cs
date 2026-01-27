using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using RazorDecipher.Domain.Density;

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

    private static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    public OpenAiDensitySuggestionService(HttpClient http, IConfiguration config)
    {
        _http = http;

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

        try
        {
            var jsonText = await SendAndExtractOutputTextAsync(jsonSchemaPayload, ct);
            return DeserializeOrThrow(jsonText);
        }
        catch (OpenAiBadRequest ex) when (LooksLikeUnsupportedStructuredOutputs(ex.RawBody))
        {
            // 2) Fallback: JSON mode (valid JSON, but not schema-guaranteed)
            // Still better than failing the whole feature.
            var jsonObjectPayload = BuildJsonObjectPayload(_model, instructions, userText);

            var jsonText = await SendAndExtractOutputTextAsync(jsonObjectPayload, ct);
            return DeserializeOrThrow(jsonText);
        }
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

    private static object BuildJsonObjectPayload(string model, string instructions, string userText)
        => new
        {
            model,
            // Force the literal token "JSON" in the request:
            instructions = instructions + "\n\nReturn your response as valid JSON only.",
            input = new object[]
            {
            new
            {
                role = "user",
                // Force the literal token "json" in the message too:
                content = userText + "\n\nRespond in JSON only."
            }
            },
            text = new
            {
                format = new
                {
                    type = "json_object"
                }
            }
        };


    // ---------- HTTP + parsing ----------

    private async Task<string> SendAndExtractOutputTextAsync(object payload, CancellationToken ct)
    {
        using var msg = new HttpRequestMessage(HttpMethod.Post, ResponsesUri);
        msg.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);
        msg.Content = new StringContent(JsonSerializer.Serialize(payload, Json), Encoding.UTF8, "application/json");

        using var res = await _http.SendAsync(msg, ct);
        var body = await res.Content.ReadAsStringAsync(ct);

        if (!res.IsSuccessStatusCode)
        {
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

    private static bool LooksLikeUnsupportedStructuredOutputs(string rawBody)
        => rawBody.Contains("json_schema", StringComparison.OrdinalIgnoreCase)
           || rawBody.Contains("structured", StringComparison.OrdinalIgnoreCase)
           || rawBody.Contains("Unsupported", StringComparison.OrdinalIgnoreCase);

    // ---------- prompt + schema ----------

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
                            massUnit = new Dictionary<string, object> { ["type"] = "string", ["enum"] = allowedMass },
                            volumeValue = new { type = "number" },
                            volumeUnit = new Dictionary<string, object> { ["type"] = "string", ["enum"] = allowedVol },
                            confidence = new Dictionary<string, object> { ["type"] = "string", ["enum"] = new[] { "high", "medium", "low" } },
                            note = new { type = "string" }
                        },
                        required = new[] { "massValue", "massUnit", "volumeValue", "volumeUnit", "confidence" }
                    }
                }
            },
            required = new[] { "suggestions" }
        };

        var instructions =
            "You are a food science assistant. Provide 1–3 common mass/volume density ratios for cooking/baking. " +
            "If ambiguous (packed vs loose), include multiple options and lower confidence. " +
            "Return ONLY JSON.";

        var userText = new StringBuilder()
            .AppendLine($"Ingredient: {req.IngredientName}")
            .AppendLine($"Locale: {req.Locale}")
            .AppendLine(string.IsNullOrWhiteSpace(req.Brand) ? null : $"Brand: {req.Brand}")
            .AppendLine(string.IsNullOrWhiteSpace(req.Notes) ? null : $"Notes: {req.Notes}")
            .AppendLine("Output: suggestions of massValue+massUnit per volumeValue+volumeUnit with confidence.")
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
