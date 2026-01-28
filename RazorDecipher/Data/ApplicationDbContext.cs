using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using RazorDecipher.Models;

namespace RazorDecipher.Data
{
    public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
            : base(options)
        {
        }

        // ----------------------------
        // Recipe costing domain
        // ----------------------------
        public DbSet<Recipe> Recipes => Set<Recipe>();
        public DbSet<Ingredient> Ingredients => Set<Ingredient>();
        public DbSet<RecipeIngredient> RecipeIngredients => Set<RecipeIngredient>();
        public DbSet<RecipeStep> RecipeSteps => Set<RecipeStep>();

        protected override void OnModelCreating(ModelBuilder builder)
        {
            base.OnModelCreating(builder);

            builder.Entity<RecipeIngredient>()
                .HasOne(x => x.Recipe)
                .WithMany(r => r.Ingredients)
                .HasForeignKey(x => x.RecipeId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<RecipeIngredient>()
                .HasOne(x => x.Ingredient)
                .WithMany(i => i.RecipeIngredients)
                .HasForeignKey(x => x.IngredientId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<RecipeStep>()
                .HasOne(x => x.Recipe)
                .WithMany(r => r.Steps)
                .HasForeignKey(x => x.RecipeId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<Recipe>()
                .Property(x => x.YieldQty)
                .HasPrecision(18, 3);

            builder.Entity<RecipeIngredient>()
                .Property(x => x.Qty)
                .HasPrecision(18, 3);

            builder.Entity<Ingredient>()
                .Property(x => x.DensityMassValue)
                .HasPrecision(18, 6);

            builder.Entity<Ingredient>()
                .Property(x => x.DensityVolumeValue)
                .HasPrecision(18, 6);


        }
    }
}
