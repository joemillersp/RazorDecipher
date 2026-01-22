using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace RazorDecipher.Data.Migrations
{
    /// <inheritdoc />
    public partial class DumbDownIngredient_RemoveCostSkuVendor : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CostPerUnit",
                table: "Ingredients");

            migrationBuilder.DropColumn(
                name: "Sku",
                table: "Ingredients");

            migrationBuilder.DropColumn(
                name: "Vendor",
                table: "Ingredients");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "CostPerUnit",
                table: "Ingredients",
                type: "decimal(18,6)",
                precision: 18,
                scale: 6,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "Sku",
                table: "Ingredients",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Vendor",
                table: "Ingredients",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);
        }
    }
}
