using EquipmentTracker.API.Data;
using EquipmentTracker.API.DTOs;
using EquipmentTracker.API.Hubs;
using EquipmentTracker.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace EquipmentTracker.API.Controllers;

[ApiController]
[Authorize]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[Route("api/equipment")]
public sealed class EquipmentController(
    AppDbContext db,
    IHubContext<EquipmentHub, IEquipmentClient> hub,
    ILogger<EquipmentController> logger) : ControllerBase
{
    [HttpGet]
    public async Task<IReadOnlyList<Equipment>> List(CancellationToken cancellationToken) =>
        await db.Equipment.AsNoTracking().OrderByDescending(item => item.Id).ToListAsync(cancellationToken);

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Equipment>> Get(int id, CancellationToken cancellationToken)
    {
        var item = await db.Equipment.AsNoTracking()
            .SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
        return item is null ? MissingEquipment() : item;
    }

    [HttpPost]
    public async Task<ActionResult<Equipment>> Create(SaveEquipmentRequest request, CancellationToken cancellationToken)
    {
        var item = new Equipment
        {
            Name = request.Name.Trim(),
            Type = request.Type.Trim(),
            Status = request.Status
        };

        db.Equipment.Add(item);
        await db.SaveChangesAsync(cancellationToken);
        await NotifyClients();
        return CreatedAtAction(nameof(Get), new { id = item.Id }, item);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<Equipment>> Update(int id, SaveEquipmentRequest request, CancellationToken cancellationToken)
    {
        var item = await db.Equipment.FindAsync([id], cancellationToken);
        if (item is null)
        {
            return MissingEquipment();
        }

        item.Name = request.Name.Trim();
        item.Type = request.Type.Trim();
        item.Status = request.Status;

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return MissingEquipment();
        }

        await NotifyClients();
        return item;
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var deleted = await db.Equipment.Where(item => item.Id == id).ExecuteDeleteAsync(cancellationToken);
        if (deleted == 0)
        {
            return MissingEquipment();
        }

        await NotifyClients();
        return NoContent();
    }

    private async Task NotifyClients()
    {
        try
        {
            await hub.Clients.All.EquipmentChanged();
        }
        catch (Exception error)
        {
            logger.LogWarning(error, "Equipment was saved, but the live notification failed.");
        }
    }

    private ObjectResult MissingEquipment() => Problem(
        statusCode: StatusCodes.Status404NotFound, title: "Equipment not found.");
}
