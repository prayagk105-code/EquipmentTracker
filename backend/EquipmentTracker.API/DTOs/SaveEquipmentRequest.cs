using System.ComponentModel.DataAnnotations;
using EquipmentTracker.API.Models;

namespace EquipmentTracker.API.DTOs;

public sealed record SaveEquipmentRequest(
    [Required, StringLength(Equipment.TextLimit)] string Name,
    [Required, StringLength(Equipment.TextLimit)] string Type,
    [Required, AllowedValues(Equipment.Available, Equipment.InUse, Equipment.Maintenance,
        ErrorMessage = "Choose Available, In use, or Maintenance.")] string Status);
