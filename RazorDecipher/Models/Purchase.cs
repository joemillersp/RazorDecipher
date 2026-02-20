using System.ComponentModel.DataAnnotations;

namespace RazorDecipher.Models;

public class Purchase
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public string UserId { get; set; } = default!;

    public DateTime PurchasedAtUtc { get; set; } = DateTime.UtcNow;

    [MaxLength(200)]
    public string? VendorName { get; set; }

    [MaxLength(100)]
    public string? ReferenceNumber { get; set; }

    [MaxLength(1000)]
    public string? Notes { get; set; }

    public DateTime CreatedUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedUtc { get; set; } = DateTime.UtcNow;

    public List<PurchaseLine> Lines { get; set; } = new();
}
