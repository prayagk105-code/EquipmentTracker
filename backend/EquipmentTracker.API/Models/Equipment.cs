namespace EquipmentTracker.API.Models;

public sealed class Equipment
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Status { get; set; } = Available;

    public const int TextLimit = 120;
    public const string Available = "Available";
    public const string InUse = "In use";
    public const string Maintenance = "Maintenance";
}
