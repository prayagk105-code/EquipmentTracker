using System.Threading.RateLimiting;
using EquipmentTracker.API.Data;
using EquipmentTracker.API.Filters;
using EquipmentTracker.API.Hubs;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args is ["--migrate" or "--create-user"] ? [] : args);
var connection = new SqlConnectionStringBuilder(builder.Configuration.GetConnectionString("EquipmentTracker")
    ?? throw new InvalidOperationException("Configure the EquipmentTracker database connection."));
if (builder.Configuration["Database:Password"] is { Length: > 0 } databasePassword)
{
    connection.Password = databasePassword;
}
var allowHttp = builder.Configuration.GetValue<bool>("Authentication:AllowHttp");
var cookieSecurity = allowHttp ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;

builder.Services.AddControllers(options => options.Filters.Add<ValidateCsrfFilter>());
builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-CSRF-TOKEN";
    options.Cookie.Name = "equipment.csrf";
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = cookieSecurity;
});
builder.Services.AddSignalR();
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(connection.ConnectionString,
        sql => sql.MigrationsHistoryTable("__EFMigrationsHistory", "tracker")));

builder.Services.AddIdentityCore<IdentityUser>(options =>
{
    options.User.RequireUniqueEmail = true;
    options.User.AllowedUserNameCharacters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._";
    options.Password.RequiredLength = 12;
    options.Lockout.MaxFailedAccessAttempts = 5;
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
}).AddEntityFrameworkStores<AppDbContext>().AddSignInManager();

builder.Services.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies();
builder.Services.ConfigureApplicationCookie(options =>
{
    options.Cookie.Name = "equipment.session";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = cookieSecurity;
    options.ExpireTimeSpan = TimeSpan.FromMinutes(30);
    options.SlidingExpiration = false;
});
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
});

var app = builder.Build();

if (args is ["--migrate"])
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
    return;
}
if (args is ["--create-user"])
{
    await using var scope = app.Services.CreateAsyncScope();
    Environment.ExitCode = await DemoAccount.CreateAsync(scope.ServiceProvider.GetRequiredService<UserManager<IdentityUser>>());
    return;
}

app.UseExceptionHandler();
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

var sockets = new Microsoft.AspNetCore.Builder.WebSocketOptions();
foreach (var origin in (app.Configuration["Authentication:WebSocketOrigins"] ?? "")
    .Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries))
{
    sockets.AllowedOrigins.Add(origin);
}
if (sockets.AllowedOrigins.Count == 0)
{
    throw new InvalidOperationException("Configure at least one trusted WebSocket origin.");
}
app.UseWebSockets(sockets);
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers();
app.MapHub<EquipmentHub>("/hubs/equipment", options =>
{
    options.Transports = HttpTransportType.WebSockets;
    options.CloseOnAuthenticationExpiration = true;
}).RequireAuthorization();

app.Run();
