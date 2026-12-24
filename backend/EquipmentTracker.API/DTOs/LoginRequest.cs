using System.ComponentModel.DataAnnotations;

namespace EquipmentTracker.API.DTOs;

public sealed record LoginRequest(
    [Required, StringLength(254)] string Login,
    [Required, StringLength(128)] string Password);
