# Equipment Tracker

Equipment Tracker is an internal inventory application for a marine robotics team. Operators can record equipment, search by name, type or ID, filter by status, and see changes from other signed-in tabs as they happen.

## Features

- Create, view, edit and delete equipment with a confirmation before deletion.
- Track **Available**, **In use** and **Maintenance** equipment with dashboard counts.
- Sign in with a username or email. Accounts are provisioned through a backend command.
- View inventory on desktop or mobile, with keyboard-accessible dialogs, loading states, and error and success feedback.
- Persist inventory and accounts in SQL Server. Run locally against SQL Express or use the Compose stack.

## Stack and architecture

React 19, JavaScript, Vite 8, CSS and Lucide React provide the UI. ASP.NET Core .NET 10 exposes a controller-based REST API and an OpenAPI document. EF Core uses SQL Server for inventory and ASP.NET Core Identity accounts.

The browser uses one origin. Vite proxies `/api` and `/hubs/equipment` in development. Nginx serves the built frontend and proxies the same paths in Compose. The backend is responsible for authorization, validation and database access. The React bundle contains no credentials or server-side secrets.

```text
backend/EquipmentTracker.API/
  Controllers/  DTOs/  Filters/  Hubs/  Models/
  Data/         Migrations/      Properties/
  Program.cs    appsettings.json Dockerfile
frontend/
  src/          tests/           playwright.config.js
  vite.config.js nginx.conf      Dockerfile
scripts/Test-EquipmentApi.ps1
docker-compose.yml
dotnet-tools.json
SUBMISSION.md
```

## Run locally on Windows

Install the .NET 10 SDK, Node.js 22.12+ on the 22.x line or Node.js 24+, npm, Git, and SQL Server Express. The project was developed with .NET SDK 10.0.405, Node.js 24.12.0 and npm 11.6.2. VS Code can open the repository root.

### SQL Server and backend

The default connection uses Windows Authentication with `localhost\SQLEXPRESS` and database `EquipmentTrackerDB`. Run the migration as a Windows account that can create the database and its schema, or have a database administrator run it first. Override `ConnectionStrings__EquipmentTracker` in the backend environment for another instance. The local connection enables encryption and trusts the instance's development certificate. Use a trusted certificate for a deployed SQL Server.

Apply the migrations and launch the API from the repository root.

```powershell
dotnet tool restore
dotnet ef database update --project backend/EquipmentTracker.API
dotnet run --project backend/EquipmentTracker.API --launch-profile local
```

The migration creates the database if necessary, then creates the equipment and Identity tables in the `tracker` schema. The project tracks its migrations in `tracker.__EFMigrationsHistory`. A previously installed copy using another schema can coexist without its data being imported. The API listens on `http://127.0.0.1:5080`. The development OpenAPI document is at `/openapi/v1.json` on that port.

### Create an account

After migrating, open a separate interactive terminal at the repository root to create an account. This command exits when account creation finishes. Keep the API server running in its own terminal.

```powershell
dotnet run --project backend/EquipmentTracker.API --no-launch-profile -- --create-user
```

Enter a username, a unique email, and a password when prompted. The password prompt hides input. Identity requires at least 12 characters with an uppercase letter, a lowercase letter, a digit and a symbol. For provisioning in a controlled automation environment, supply `TRACKER_SETUP_USERNAME`, `TRACKER_SETUP_EMAIL` and `TRACKER_SETUP_PASSWORD` through the process environment, then clear them after use.

Sign-in uses a server-protected, HTTP-only, SameSite Strict session cookie with a 30-minute absolute lifetime. Unsafe API requests require an ASP.NET Core antiforgery token. Login is rate limited and repeated failures lock the account temporarily. HTTPS and Secure cookies are required by default. The local development profile and loopback Compose configuration allow HTTP explicitly.

### Frontend

Install and start the frontend in a second terminal at the repository root.

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open `http://127.0.0.1:5173` and sign in. Keep both the API and Vite running while using the app. If the sign-in page reports that the backend is unavailable, start it with `dotnet run --project backend/EquipmentTracker.API --launch-profile local` from the repository root, then click **Try again**.

If the API uses a different port, copy `frontend/.env.example` to `frontend/.env.local` and set `API_PROXY_TARGET`. Changing the frontend origin also requires updating the backend's comma-separated `Authentication__WebSocketOrigins` setting, which defaults to the localhost and loopback Vite origins.

## REST API

| Method | Route | Success |
| --- | --- | --- |
| GET | `/api/auth/csrf` | `200` with a request token and a verification cookie |
| POST | `/api/auth/login` | `200` with the username and a session cookie |
| GET | `/api/auth/session` | `200` with the signed-in username |
| POST | `/api/auth/logout` | `204` |
| GET | `/api/equipment` | `200` with the inventory |
| GET | `/api/equipment/{id}` | `200` with one item |
| POST | `/api/equipment` | `201` with the new item and a Location header |
| PUT | `/api/equipment/{id}` | `200` with the updated item |
| DELETE | `/api/equipment/{id}` | `204` |

Send equipment details as JSON.

```json
{ "name": "Inspection ROV", "type": "Underwater vehicle", "status": "Available" }
```

Name and type are required and support up to 120 characters each. Status must match one of the three permitted values. SQL Server generates the ID. Invalid input returns `400`, a missing item returns `404`, and protected endpoints return `401` when the session is absent or expired.

An API client should keep a cookie jar, fetch `/api/auth/csrf`, and send its `token` as the `X-CSRF-TOKEN` header when posting `{ "login": "<username or email>", "password": "<password>" }` to the login endpoint. After login, fetch a fresh token with the signed-in cookie before sending a POST, PUT or DELETE.

## SignalR

The authenticated WebSocket hub is at `/hubs/equipment`. After a successful database write, it broadcasts an `EquipmentChanged` event. Each connected dashboard refetches the REST list and recalculates its statistics. The event carries no equipment data. The dashboard reports Connecting, Live, Reconnecting or Offline and refetches after reconnecting. Connections close when their authentication expires.

## Docker Compose

Use Docker with Linux containers and Compose v2 on an x86-64 host supported by SQL Server. Create a local `.env` from the example. Set a strong, unique `MSSQL_SA_PASSWORD` in single quotes so Compose treats special characters literally.

```powershell
Copy-Item .env.example .env
# Edit .env before continuing.
docker compose config --quiet
docker compose up --build -d
docker compose ps -a
docker compose exec backend dotnet EquipmentTracker.API.dll --create-user
```

SQL Server starts first. The migration service waits for its health check, applies pending migrations and exits. The API then starts behind Nginx. Open `http://127.0.0.1:8080` unless you changed `TRACKER_PORT`.

Compose publishes only the frontend on loopback. Named volumes retain SQL data and the API's Data Protection keys. `docker compose down` stops the stack and retains those volumes. Use `docker compose logs sql migrate backend frontend` to diagnose startup failures. SQL Server Developer edition and its `sa` login are used for this loopback demo. A production installation requires managed secrets, least-privilege SQL credentials, protected data volumes, and HTTPS.

## Build and test

Run the production builds and dependency audits from the repository root with network access to the package registries.

```powershell
dotnet build backend/EquipmentTracker.API --configuration Release
npm --prefix frontend run build
dotnet package list --project backend/EquipmentTracker.API --vulnerable --include-transitive
npm --prefix frontend audit
```

For API and browser tests, first create a dedicated test account. Tests use the configured database, create uniquely named equipment and remove it on completion. Set the credentials for the current shell before running the API suite.

```powershell
$env:TRACKER_TEST_LOGIN = Read-Host "Test username or email"
$secret = Read-Host "Test password" -AsSecureString
$env:TRACKER_TEST_PASSWORD = ([System.Net.NetworkCredential]::new('', $secret)).Password
dotnet build backend/EquipmentTracker.API
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/Test-EquipmentApi.ps1 -Port 5081
```

The API script launches its own instance. For Playwright, keep the normal backend and Vite servers running in separate terminals while running the browser suite.

```powershell
Set-Location frontend
npx playwright install chromium
npm run test:e2e
Remove-Item Env:TRACKER_TEST_LOGIN, Env:TRACKER_TEST_PASSWORD
Remove-Variable secret
```

If Chrome is already installed, set `TRACKER_CHROME_CHANNEL=chrome` before the Playwright run to use it. Set `TRACKER_TEST_URL` to test an alternate frontend origin. The browser suite exercises authenticated CRUD, reload persistence, search/filtering, mobile overflow, loading and retry, cross-tab updates, and WebSocket reconnection.

For a manual demonstration, open two signed-in tabs. Add an item in the first, change its status, and confirm both the status and counts change in the second tab without a refresh.

## Known limitations

- Docker was unavailable during development. Compose configuration and the migration command were checked locally, with container startup and networking still to be verified on a Docker host.
- Accounts are provisioned by an operator. The app has a shared inventory and one permission level for signed-in users.
- The API targets a single instance. Multiple instances would require shared Data Protection keys and a SignalR scale-out setup.
