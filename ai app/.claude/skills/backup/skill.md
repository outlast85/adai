---
name: backup
description: "Backup the adai-web-v2 application. Replaces the existing backup with a fresh copy. Use when you want to save the current state of the app before making changes."
---

# Backup Skill

Create a full backup of the adai-web-v2 application, replacing any existing backup.

---

## The Job

Create a complete backup of the `adai-web-v2` directory to preserve the current state before making significant changes. The backup:
- **Location**: `C:\Users\g2a4l\adai\ai app\adai-web-v2-backup`
- **Replaces**: Any existing backup at that location
- **Excludes**: `node_modules` and `.next` directories (can be regenerated)

---

## Execution Steps

### Step 1: Remove Existing Backup (if any)

```bash
rm -rf "C:/Users/g2a4l/adai/ai app/adai-web-v2-backup"
```

### Step 2: Create Fresh Backup

Use robocopy (Windows) with exclusions for large regenerable directories:

```bash
robocopy "C:/Users/g2a4l/adai/ai app/adai-web-v2" "C:/Users/g2a4l/adai/ai app/adai-web-v2-backup" /E /XD node_modules .next .data
```

**Robocopy flags:**
- `/E` - Copy subdirectories, including empty ones
- `/XD node_modules .next .data` - Exclude node_modules, .next build cache, and .data job storage

### Step 3: Verify Backup

List the backup directory to confirm:

```bash
ls -la "C:/Users/g2a4l/adai/ai app/adai-web-v2-backup"
```

### Step 4: Report Summary

After backup completes, report:
- Backup location
- Key directories backed up (src, public, etc.)
- What was excluded
- Timestamp of backup

---

## User Interaction

**On completion, report:**

```
✅ Backup completed successfully!

📁 Backup location: C:\Users\g2a4l\adai\ai app\adai-web-v2-backup

Backed up:
- src/ (application source code)
- public/ (static assets)
- prompts/ (agent prompts)
- Configuration files (package.json, tsconfig.json, etc.)

Excluded (regenerable):
- node_modules/ (run npm install to restore)
- .next/ (run npm run build to restore)
- .data/ (video job storage)

To restore: Copy the backup over the original directory.
```

---

## Restoring from Backup

If you need to restore:

```bash
# Remove current state
rm -rf "C:/Users/g2a4l/adai/ai app/adai-web-v2"

# Restore from backup
cp -r "C:/Users/g2a4l/adai/ai app/adai-web-v2-backup" "C:/Users/g2a4l/adai/ai app/adai-web-v2"

# Reinstall dependencies
cd "C:/Users/g2a4l/adai/ai app/adai-web-v2" && npm install
```

---

## Notes

- Backup replaces any existing backup (one backup at a time)
- node_modules excluded to save space and time (~500MB+)
- .next excluded as it's a build cache that can be regenerated
- .data excluded as it contains temporary video job data
- Run this skill before making risky or experimental changes
