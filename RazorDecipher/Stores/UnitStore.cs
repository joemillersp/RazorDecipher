using System.Security.Claims;
using RazorDecipher.Common.Units; // adjust namespace to your Units.cs location
using RazorDecipher.DTOs;

namespace RazorDecipher.Stores;

public sealed class UnitStore
{
    public List<UnitDto> GetAll()
    {
        // Assuming Units.All is IEnumerable<UnitDefinition>
        // and UnitDefinition has Code, Name, Abbreviation, Kind (enum).
        return Units.All
            .Select(u => new UnitDto(
                u.Name,
                u.Abbreviation,
                u.Kind.ToString().ToLowerInvariant()
            ))
            .ToList();
    }
}
