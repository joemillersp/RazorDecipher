# RazorDecipher

A recipe-costing project built with ASP.NET Core, React and SQL Server. It manages recipes, ingredients and purchases, with OpenAI receipt parsing and ingredient density suggestions. Recipe totals and cost per serving are not implemented yet.

## Development

Use .NET 8, SQL Server or LocalDB, Node.js 22.12+ and the EF Core 8 CLI. The default database is LocalDB; set `ConnectionStrings__DefaultConnection` to use another development database. Set `OPENAI_API_KEY` in the server environment to enable the AI features. Keep credentials out of committed files.

Run `dotnet ef database update --project RazorDecipher`, then `dotnet run --project RazorDecipher --launch-profile https`. In `RazorDecipher.Client`, run `npm ci` and `npm run dev`. Vite proxies API and Identity requests to the backend on port 7287.

Register through the login page. Development shows an account-confirmation link; deployment requires an email sender. Uploaded receipts are stored locally outside the web root and sent to OpenAI for parsing. Use synthetic receipts for demos.

Check changes with `dotnet build`, `npm run build` and `npm run lint` (run npm commands in `RazorDecipher.Client`).
