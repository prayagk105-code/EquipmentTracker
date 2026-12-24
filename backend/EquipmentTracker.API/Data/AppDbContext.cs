using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using EquipmentModel = EquipmentTracker.API.Models.Equipment;

namespace EquipmentTracker.API.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityUserContext<IdentityUser>(options)
{
    public DbSet<EquipmentModel> Equipment => Set<EquipmentModel>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasDefaultSchema("tracker");
        modelBuilder.Entity<IdentityUser>().HasIndex(user => user.NormalizedEmail)
            .IsUnique().HasFilter("[NormalizedEmail] IS NOT NULL");
        modelBuilder.Entity<EquipmentModel>(entity =>
        {
            entity.ToTable("Equipment", table =>
            {
                table.HasCheckConstraint("CK_Equipment_Name", "LEN(LTRIM(RTRIM([Name]))) > 0");
                table.HasCheckConstraint("CK_Equipment_Type", "LEN(LTRIM(RTRIM([Type]))) > 0");
                table.HasCheckConstraint("CK_Equipment_Status",
                    $"[Status] COLLATE Latin1_General_100_BIN2 IN ('{EquipmentModel.Available}', '{EquipmentModel.InUse}', '{EquipmentModel.Maintenance}')");
            });
            entity.Property(item => item.Name).IsRequired().HasMaxLength(EquipmentModel.TextLimit);
            entity.Property(item => item.Type).IsRequired().HasMaxLength(EquipmentModel.TextLimit);
            entity.Property(item => item.Status).IsRequired().HasMaxLength(16);
        });
    }
}
