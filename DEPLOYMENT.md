# Genuin Implementation Playbook Generator — Deployment Guide

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                   Team Member Browser                    │
│              (Web App URL — HTML UI)                    │
└────────────────────────┬────────────────────────────────┘
                         │ google.script.run
┌────────────────────────▼────────────────────────────────┐
│              Google Apps Script (Server)                 │
│                                                         │
│  UIHandler.gs        ← serves UI, handles form submit   │
│  DocParser.gs        ← reads + caches master Google Doc │
│  DocGenerator.gs     ← creates customer Google Doc      │
│  SheetGenerator.gs   ← creates project tracking sheet   │
│  DriveManager.gs     ← manages Drive folder structure   │
│  Config.gs           ← all configuration constants      │
│  Code.gs             ← setup, triggers, utilities       │
└────┬──────────────────────────────────┬─────────────────┘
     │                                  │
┌────▼──────────────┐        ┌──────────▼────────────────┐
│  Master Google Doc │        │   Google Drive            │
│  (source of truth) │        │                           │
│  • Pillars         │        │  📁 Genuin Impl. System   │
│  • Strategies      │        │   └─ 📁 Customers         │
│  • Steps           │        │       └─ 📁 Acme — date   │
└────────────────────┘        │           ├─ 📄 Playbook  │
                              │           └─ 📊 Tracker   │
                              │   └─ 📁 Archive           │
                              │   └─ 📁 Templates         │
                              └───────────────────────────┘
```

---

## File Structure

```
appscript/
├── Config.gs            # Central configuration (update MASTER_DOC_ID here)
├── Code.gs              # Entry point: setup(), triggers, utilities
├── DocParser.gs         # Parses master Google Doc dynamically
├── DocGenerator.gs      # Generates customer-facing Google Doc
├── SheetGenerator.gs    # Generates project tracking Google Sheet
├── UIHandler.gs         # Serves HTML web app, handles form submission
├── DriveManager.gs      # Drive folder & file operations
├── index.html           # Main UI template
├── Stylesheet.html      # CSS (included via <?!= include() ?>)
└── JavaScript.html      # Client JS (included via <?!= include() ?>)
```

---

## Step-by-Step Setup

### Step 1 — Create the Apps Script Project

1. Go to [script.google.com](https://script.google.com) → **New Project**
2. Rename it: `Genuin Implementation Playbook Generator`

### Step 2 — Upload Files

Copy each `.gs` and `.html` file into the Apps Script editor:

- For `.gs` files: Create new **Script** files
- For `.html` files: Create new **HTML** files (File → New → HTML file)

**File name mapping** (no extension needed in the editor):

| File on disk        | Apps Script file name |
|---------------------|----------------------|
| Config.gs           | Config               |
| Code.gs             | Code                 |
| DocParser.gs        | DocParser            |
| DocGenerator.gs     | DocGenerator         |
| SheetGenerator.gs   | SheetGenerator       |
| UIHandler.gs        | UIHandler            |
| DriveManager.gs     | DriveManager         |
| index.html          | index                |
| Stylesheet.html     | Stylesheet           |
| JavaScript.html     | JavaScript           |

> **Tip:** Use [clasp](https://github.com/google/clasp) to push files directly:
> ```bash
> npm install -g @google/clasp
> clasp login
> clasp create --title "Genuin Implementation Playbook Generator" --type webapp
> clasp push
> ```

### Step 3 — Configure `Config.gs`

The `MASTER_DOC_ID` is already set:
```js
MASTER_DOC_ID: '1qEWrlyAT1kn-5KjMsNOz71TVNBkuspjcbl2oHRDEODs',
```
No other changes are required before initial setup.

### Step 4 — Grant Permissions

Run the `setup()` function once from the editor:
- **Run → Run function → setup**
- Approve all permission prompts:
  - Google Drive (create/edit files)
  - Google Docs (read/create docs)
  - Google Sheets (create spreadsheets)
  - Gmail (send notification emails)
  - External services (UrlFetch — used internally)

### Step 5 — Run Setup

After permissions are granted, run `setup()` again:
- Check the **Execution log** for output
- You should see: pillar/strategy counts, root folder URL

### Step 6 — Deploy as Web App

1. **Deploy → New deployment**
2. Type: **Web app**
3. Settings:
   - **Execute as:** Me
   - **Who has access:** Anyone within [YourOrg] (or "Anyone" for external)
4. Click **Deploy** → Copy the Web App URL
5. Share the URL with your team

### Step 7 — Install onEdit Trigger (optional)

To enable auto-timestamps when status changes in tracker sheets:

1. Go to **Triggers** (clock icon in left sidebar)
2. **+ Add Trigger**:
   - Function: `onEditTrigger`
   - Event source: From spreadsheet
   - Event type: On edit
3. Save

---

## Master Document Heading Convention

The parser reads the master doc using Google Doc heading levels:

| Heading Level | Meaning    |
|---------------|------------|
| Heading 1     | Pillar     |
| Heading 2     | Strategy   |
| Heading 3     | Step/Task  |
| Heading 4     | Sub-step   |
| Normal text   | Description (attached to the step/strategy above it) |
| Bulleted list | Steps or sub-steps (nested levels = sub-steps)       |

**Editing the master doc:** Changes take effect immediately. The system caches the structure for 1 hour. To force-refresh, either:
- Click **"Refresh from master doc"** in the UI, or
- Run `clearDocCache()` from the Apps Script editor

---

## Google Drive Folder Structure

```
📁 Genuin Implementation System/          ← root (auto-created)
   📁 Customers/
      📁 Acme Corp — 2026-05-11/
         📄 Acme Corp - Genuin Implementation Playbook
         📊 Acme Corp - Project Tracker
      📁 TechCo — 2026-05-12/
         📄 ...
   📁 Archive/                            ← for old/closed customers
   📁 Templates/                          ← for future template storage
   📊 Genuin — Implementation Activity Log  ← central log (auto-created)
```

**Naming convention:**
- Doc: `{Customer Name} - Genuin Implementation Playbook`
- Sheet: `{Customer Name} - Project Tracker`
- Folder: `{Customer Name} — {YYYY-MM-DD}`

---

## Permissions Required

| Permission | Why |
|---|---|
| `https://www.googleapis.com/auth/drive` | Create customer folders and files |
| `https://www.googleapis.com/auth/documents` | Read master doc, create playbook docs |
| `https://www.googleapis.com/auth/spreadsheets` | Create project tracking sheets |
| `https://www.googleapis.com/auth/gmail.send` | Send notification emails |
| `https://www.googleapis.com/auth/script.external_request` | Cache service |
| `https://www.googleapis.com/auth/userinfo.email` | Identify creator |

---

## Feature Flags (Config.gs)

| Flag | Default | Description |
|------|---------|-------------|
| `SEND_EMAIL_ON_CREATION` | `true` | Email the creator with links when a playbook is generated |
| `AUTO_SHARE_WITH_CUSTOMER` | `false` | Set `true` to auto-share the playbook doc with customer email as a Viewer |
| `LOG_ACTIVITY` | `true` | Log every creation to the central activity log sheet |
| `CACHE_DOC_STRUCTURE` | `true` | Cache parsed doc structure for 1 hour (reduces API calls) |

---

## Project Tracking Sheet — Tab Guide

| Tab | Purpose |
|-----|---------|
| 📊 Overview | Live progress dashboard with formulas — do not edit manually |
| ✅ Detailed Tasks | All implementation steps; edit Status, Owner, Dates, Notes here |
| ⚠️ Risks & Blockers | Risk register with impact/likelihood scoring |
| 📝 Notes | Meeting notes and action items log |

**Status values (dropdown):** Pending → In Progress → Blocked → Completed  
**Priority values (dropdown):** 🔴 High / 🟡 Medium / 🟢 Low

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| "Cannot open master document" | Make sure the Google account running the script has access to the doc. Open the doc URL once while logged in as that account. |
| Dropdowns show "Loading…" forever | Open the browser console. Usually a permission error — re-run `setup()` and re-approve all permissions. |
| Missing pillars/strategies | Check the master doc heading levels. Pillar = Heading 1, Strategy = Heading 2. Run `testDocParsing()` and check the log. |
| "Script timeout" on large docs | The master doc is very large. Consider splitting into fewer pillars or enabling caching. |
| Emails not sending | Check that `MailApp` quota is not exhausted (100/day for free, 1500/day for Workspace). |

---

## Future Improvements

1. **Google Form frontend** — alternative to the Web App for orgs preferring Forms
2. **PDF export** — auto-export the generated Doc as PDF using Drive API
3. **Status webhook** — push status updates to Slack when tasks are completed
4. **Multi-select strategies** — allow choosing multiple strategies per pillar
5. **Version history** — track which master doc version was used per customer
6. **Customer portal** — read-only view aggregating all customer progress
7. **Template inheritance** — pre-fill owner/timeline based on customer tier
8. **Bulk import** — create multiple playbooks from a CSV input sheet
