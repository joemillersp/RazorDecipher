using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using RazorDecipher.Data;
using RazorDecipher.Services;
using RazorDecipher.Stores;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(connectionString));

builder.Services.AddDatabaseDeveloperPageExceptionFilter();

builder.Services.AddDefaultIdentity<ApplicationUser>(options => options.SignIn.RequireConfirmedAccount = true)
    .AddEntityFrameworkStores<ApplicationDbContext>();



// ? For /api/* return 401/403 instead of redirecting to /Identity/Account/Login
builder.Services.ConfigureApplicationCookie(options =>
{
    options.Events = new CookieAuthenticationEvents
    {
        OnRedirectToLogin = ctx =>
        {
            if (ctx.Request.Path.StartsWithSegments("/api"))
            {
                ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
                return Task.CompletedTask;
            }
            ctx.Response.Redirect(ctx.RedirectUri);
            return Task.CompletedTask;
        },
        OnRedirectToAccessDenied = ctx =>
        {
            if (ctx.Request.Path.StartsWithSegments("/api"))
            {
                ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
                return Task.CompletedTask;
            }
            ctx.Response.Redirect(ctx.RedirectUri);
            return Task.CompletedTask;
        }
    };
});

builder.Services.AddRazorPages();

// ? Add API controllers (so Swagger has something to describe besides Razor Pages)
builder.Services.AddControllers();

// Services
builder.Services.AddHttpClient<IDensitySuggestionService, OpenAiDensitySuggestionService>();
builder.Services.AddHttpClient<IReceiptParseService, OpenAiReceiptParseService>();

//Stores
builder.Services.AddScoped<IngredientStore>();
builder.Services.AddScoped<RecipeStore>();
builder.Services.AddScoped<PurchaseStore>();
builder.Services.AddSingleton<UnitStore>(); // Singleton is fine because it’s static data.

// ? Swagger services
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseMigrationsEndPoint();

    // ? Swagger on launch (Dev only)
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseExceptionHandler("/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();

app.UseRouting();

// ? Identity auth pipeline (order matters)
app.UseAuthentication();
app.UseAuthorization();

// ? Map API + Razor Pages
app.MapControllers();
app.MapRazorPages();

app.Run();
