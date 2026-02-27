# RazorDecipher

A recipe-costing application that connects ingredient purchases to the recipes that use them. A purchase records what a cook paid. Recipes can use a different unit, including a volume measure for an ingredient bought by weight.

## Implementation

- The [unit model](RazorDecipher/Common/Units) distinguishes mass, volume and count. Density is ingredient-specific.
- The [purchase store](RazorDecipher/Stores/PurchaseStore.cs) and [recipe store](RazorDecipher/Stores/RecipeStore.cs) handle persistence through Entity Framework Core.
- The React client supports receipt uploads and purchase review. The [parser](RazorDecipher/Services/OpenAiReceiptParseService.cs) uses OpenAI. Use synthetic receipts when demonstrating this feature. Sample customer documents are intentionally excluded.

## Development

Use .NET 8, SQL Server or LocalDB, and Node.js. Configure `ConnectionStrings__DefaultConnection` for a development database. Apply the migrations with `dotnet ef database update --project RazorDecipher` using the EF Core 8 CLI. The AI services use the server-side `OPENAI_API_KEY` environment variable.

Start the API with `dotnet run --project RazorDecipher --launch-profile https`. In `RazorDecipher.Client`, run `npm ci` followed by `npm run dev`. Vite proxies API and Identity requests to the local backend on port 7287.
