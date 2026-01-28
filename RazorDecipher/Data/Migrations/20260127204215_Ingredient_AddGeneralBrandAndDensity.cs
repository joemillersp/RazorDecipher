using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace RazorDecipher.Data.Migrations
{
    /// <inheritdoc />
    public partial class Ingredient_AddGeneralBrandAndDensity : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Brand",
                table: "Ingredients",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DensityMassUnit",
                table: "Ingredients",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "DensityMassValue",
                table: "Ingredients",
                type: "decimal(18,6)",
                precision: 18,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DensityVolumeUnit",
                table: "Ingredients",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "DensityVolumeValue",
                table: "Ingredients",
                type: "decimal(18,6)",
                precision: 18,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsGeneral",
                table: "Ingredients",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Brand",
                table: "Ingredients");

            migrationBuilder.DropColumn(
                name: "DensityMassUnit",
                table: "Ingredients");

            migrationBuilder.DropColumn(
                name: "DensityMassValue",
                table: "Ingredients");

            migrationBuilder.DropColumn(
                name: "DensityVolumeUnit",
                table: "Ingredients");

            migrationBuilder.DropColumn(
                name: "DensityVolumeValue",
                table: "Ingredients");

            migrationBuilder.DropColumn(
                name: "IsGeneral",
                table: "Ingredients");
        }
    }
}
