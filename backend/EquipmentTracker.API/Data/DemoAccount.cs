using Microsoft.AspNetCore.Identity;

namespace EquipmentTracker.API.Data;

internal static class DemoAccount
{
    public static async Task<int> CreateAsync(UserManager<IdentityUser> users)
    {
        var userName = Environment.GetEnvironmentVariable("TRACKER_SETUP_USERNAME");
        var email = Environment.GetEnvironmentVariable("TRACKER_SETUP_EMAIL");
        var password = Environment.GetEnvironmentVariable("TRACKER_SETUP_PASSWORD");

        if (!Console.IsInputRedirected)
        {
            if (userName is null)
            {
                Console.Write("Username: ");
                userName = Console.ReadLine();
            }
            if (email is null)
            {
                Console.Write("Email: ");
                email = Console.ReadLine();
            }
            if (password is null)
            {
                Console.Write("Password: ");
                var characters = new List<char>();
                ConsoleKeyInfo key;
                while ((key = Console.ReadKey(intercept: true)).Key != ConsoleKey.Enter)
                {
                    if (key.Key == ConsoleKey.Backspace && characters.Count > 0)
                    {
                        characters.RemoveAt(characters.Count - 1);
                    }
                    else if (!char.IsControl(key.KeyChar) && characters.Count < 129)
                    {
                        characters.Add(key.KeyChar);
                    }
                }
                Console.WriteLine();
                password = string.Concat(characters);
            }
        }

        if (string.IsNullOrWhiteSpace(userName) || userName.Trim().Length > 100 ||
            string.IsNullOrWhiteSpace(email) || email.Trim().Length > 254 ||
            string.IsNullOrEmpty(password) || password.Length > 128)
        {
            Console.Error.WriteLine("Provide a username (up to 100 characters), email, and password (up to 128 characters).");
            return 1;
        }

        var result = await users.CreateAsync(new IdentityUser { UserName = userName.Trim(), Email = email.Trim() }, password);
        if (!result.Succeeded)
        {
            foreach (var error in result.Errors)
            {
                Console.Error.WriteLine(error.Description);
            }
            return 1;
        }

        Console.WriteLine("Account created.");
        return 0;
    }
}
