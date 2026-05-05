# Local CRM

Simple offline CRM prototype for consulting leads.

## Current State

- `app/index.html` is the active app.
- `CRM/crm.html` is preserved as the original single-file prototype.
- Data is stored locally in the browser with IndexedDB, with a legacy `localStorage` fallback.
- Backups can be exported and restored as JSON.
- The app runs locally with a tiny Node server.

## Run Locally

```bash
npm run dev
```

Then open:

```txt
http://localhost:4173
```

## Check Files

```bash
npm run check
```

## Important Product Decisions

### Local single-user mode

Best when one person uses the CRM on one computer.

- simpler to install
- cheaper to maintain
- private by default
- no server required
- no automatic sync between computers

### Multi-user / multi-computer mode

Needed when several people need to share the same leads from different computers or locations.

- requires a shared database or cloud sync
- needs users, permissions, conflict handling, and backups
- more expensive to build and maintain
- better for teams

## Near-Term Upgrade Path

1. Stabilize the current HTML app with import/export and clearer backup behavior.
2. Split the app into a maintainable project structure.
3. Move storage from `localStorage` to a stronger local database.
4. Package it for Windows and macOS.
5. Add CSV import/export when customers need it.

## Notes

The number of folders is not what makes this serious. The important parts are reliable data storage, backup/restore, packaging, and a clear install story.
