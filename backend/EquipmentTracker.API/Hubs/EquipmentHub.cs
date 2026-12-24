using Microsoft.AspNetCore.SignalR;

namespace EquipmentTracker.API.Hubs;

public interface IEquipmentClient
{
    Task EquipmentChanged();
}

public sealed class EquipmentHub : Hub<IEquipmentClient>;
