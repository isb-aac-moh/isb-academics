---
name: backup
description: Back up the ISB Academics database (structure, app data and sign-in accounts) to the AAC folder. Use when the user runs /backup, asks for a backup, or before a risky database change.
---

# Back up the database

The project is on Supabase's free plan, which keeps no backups you can restore. Back up monthly and before risky changes.

1. Folder: `ISB_BACKUP_DIR` if set, else ask the user. It must be outside the repository and AAC-controlled (for example the AAC OneDrive). The files hold students' personal data.
2. Run `scripts/backup.sh "<folder>"`. It writes `isb-academics-YYYY-MM-DD-schema.sql` and `-data.sql`.
3. Confirm both files exist and aren't empty (`ls -l`). Report the paths and sizes only; never open or print their contents.
4. Delete backups older than a year from that folder only if the user asks.

Restore steps are in `docs/HANDOVER.md` → Backups.
