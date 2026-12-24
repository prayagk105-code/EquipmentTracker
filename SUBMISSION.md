# EyeROV submission

## Assignment requirements

| Requirement | Where to verify it |
| --- | --- |
| Add, edit, delete, and list equipment by name, type, and status | Use the inventory dashboard. The REST API stores records in SQL Server. |
| See status changes live in every open tab | Sign in on two tabs and edit a status. SignalR sends the update over WebSockets. |
| Bonus sign-in | Create a local account using the README setup command and sign in with its username or email. |
| Bonus Docker setup | See the Compose setup and local verification limits in the README. |

## 2 minute 40 second demo script

| Time | Show and say |
| --- | --- |
| 0:00–0:25 | Open the sign-in page. “Equipment Tracker gives a marine robotics team one place to see which equipment is available, in use, or in maintenance.” Sign in using the demo account. Keep the password masked. |
| 0:25–0:55 | Show the four dashboard counts and the Live indicator. Add an “Inspection ROV” with type “Underwater vehicle” and status “Available”. Point to the new row and updated count. Search for the ROV and select the Available filter. |
| 0:55–1:30 | Open a second signed-in tab or window beside the first. In the first, edit the ROV and set its status to “In use”. Clear any filters on the second tab and show the status and counts changing there without a reload. “The API commits the update to SQL Server before SignalR tells each tab to refresh its inventory.” |
| 1:30–1:55 | Reload and show that the change persists. Open the delete dialog and cancel once. Open it again, confirm deletion, and show the item disappearing from both views. |
| 1:55–2:20 | Open the README. Point to the React frontend, ASP.NET Core API, EF migrations and setup instructions. “Identity stores password hashes, and the session protects both the API and WebSocket.” |
| 2:20–2:40 | Switch to a narrow viewport. Show the list and its actions. Sign out and show the sign-in screen in the second tab. |

## Submission checklist

- [ ] Run the local setup from a fresh checkout and verify the README commands.
- [ ] Verify the Compose stack on a machine with Docker, or retain the documented limitation.
- [ ] Confirm the repository contains source, migrations, the npm lockfile, tests, documentation and placeholder-only environment files.
- [ ] Review the files and Git history for credentials before publishing.
- [ ] Record the 2–3 minute demonstration and check that the password stays masked.
- [ ] After approval, publish the GitHub repository and verify that the reviewer can open the repository and video links.
- [ ] After approval, send both links to merina.k@eyerov.com within 72 hours of receiving the assignment.
