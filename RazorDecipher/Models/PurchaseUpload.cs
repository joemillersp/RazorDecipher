using System.ComponentModel.DataAnnotations;

namespace RazorDecipher.Models;

public enum PurchaseUploadStatus
{
    Uploaded = 0,
    Parsed = 1,
    Confirmed = 2,
    Failed = 3
}

public class PurchaseUpload
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public string UserId { get; set; } = default!;

    [Required, MaxLength(260)]
    public string OriginalFileName { get; set; } = default!;

    [Required, MaxLength(100)]
    public string ContentType { get; set; } = default!;

    public long SizeBytes { get; set; }

    // Where the file lives (disk/S3/etc). For now: disk path key.
    [Required, MaxLength(500)]
    public string StorageKey { get; set; } = default!;

    public PurchaseUploadStatus Status { get; set; } = PurchaseUploadStatus.Uploaded;

    // Raw JSON returned by model (and/or your draft schema)
    public string? ParsedJson { get; set; }

    [MaxLength(2000)]
    public string? ErrorMessage { get; set; }

    // If Confirmed, link to created purchase
    public Guid? PurchaseId { get; set; }

    public DateTime CreatedUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedUtc { get; set; } = DateTime.UtcNow;
}