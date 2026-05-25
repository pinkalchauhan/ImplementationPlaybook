/**
 * ============================================================
 * Code.gs — Main entry point, triggers, and setup utilities
 * ============================================================
 * QUICK START:
 *   1. Open this project in Apps Script editor
 *   2. Run  setup()  once — creates Drive folder structure
 *   3. Run  testDocParsing()  to verify master doc parsing
 *   4. Deploy as Web App → Execute as: Me, Who can access: Anyone in org
 *   5. Share the Web App URL with your team
 * ============================================================
 */

// ── One-Time Setup ────────────────────────────────────────────

/**
 * Run this ONCE after first deployment.
 * Creates the root Drive folder structure and validates the master doc.
 */
function setup() {
  Logger.log('=== Genuin Implementation System — Setup ===');

  // 1. Initialize Drive structure
  const root = getRootFolder();
  Logger.log('✅ Root folder: ' + getFolderUrl(root.getId()));

  // 2. Validate master doc access
  let structure;
  try {
    structure = parseMasterDocument();
    Logger.log('✅ Master doc parsed. Found ' + structure.pillars.length + ' pillars:');
    structure.pillars.forEach(function(p) {
      Logger.log('   Pillar ' + p.index + ': ' + p.name + ' — ' + p.strategies.length + ' strategies');
      p.strategies.forEach(function(s) {
        Logger.log('      ▸ ' + s.name + ' (' + s.steps.length + ' steps)');
      });
    });
  } catch (e) {
    Logger.log('❌ Master doc parsing failed: ' + e.message);
    Logger.log('   Make sure the script has access to the doc (share with the script\'s service account or open the doc URL once).');
    return;
  }

  // 3. Confirm web app URL
  try {
    Logger.log('✅ Web App URL: ' + ScriptApp.getService().getUrl());
  } catch (_) {
    Logger.log('ℹ️  Web App not yet deployed — deploy first, then run setup() again for the URL.');
  }

  Logger.log('=== Setup complete ===');
  return {
    rootFolderUrl: getFolderUrl(root.getId()),
    pillarsFound:  structure.pillars.length,
  };
}

// ── Triggers ──────────────────────────────────────────────────

/**
 * Installable onEdit trigger — add via:
 *   Triggers → Add Trigger → onEditTrigger → From spreadsheet → On edit
 *
 * Tracks status changes on any customer tracker sheet:
 *   • Stamps "Last Updated" timestamp when Status changes
 *   • Stamps "Completed Date" when Status → Completed
 */
function onEditTrigger(e) {
  try {
    const sheet     = e.source.getActiveSheet();
    const sheetName = sheet.getName();

    if (sheetName !== CONFIG.SHEET_TABS.TASKS) return;
    if (e.range.getRow() < 2) return;

    const col = e.range.getColumn();
    const row = e.range.getRow();

    // Status column = 6 (F), Last Updated = 13 (M), Completed Date = 11 (K)
    if (col === 6) {
      const ts = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MM/dd/yyyy HH:mm');
      sheet.getRange(row, 13).setValue(ts);
      if (e.value === 'Completed') {
        sheet.getRange(row, 11).setValue(
          Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MM/dd/yyyy')
        );
      } else if (e.value !== 'Completed' && sheet.getRange(row, 11).getValue()) {
        // Clear completed date if status moved back
        sheet.getRange(row, 11).clearContent();
      }
    }
  } catch (_) {}
}

/**
 * Register the onEdit trigger programmatically.
 * Run this once — check Triggers panel to avoid duplicates.
 */
function installOnEditTrigger() {
  // Remove any existing triggers with same name
  ScriptApp.getProjectTriggers()
    .filter(function(t) { return t.getHandlerFunction() === 'onEditTrigger'; })
    .forEach(function(t) { ScriptApp.deleteTrigger(t); });

  ScriptApp.newTrigger('onEditTrigger')
    .forUserCalendar(Session.getActiveUser().getEmail())
    .onOpen()
    .create();

  Logger.log('onEditTrigger installed.');
}

// ── Developer Utilities ───────────────────────────────────────

/** Clears the 1-hour doc structure cache. Call after editing the master doc. */
function clearDocCache() {
  CacheService.getScriptCache().remove('DOC_STRUCTURE');
  Logger.log('Cache cleared. Next call to getDocStructure() will re-parse the master doc.');
}

/** Returns the deployed Web App URL */
function getWebAppUrl() {
  return ScriptApp.getService().getUrl();
}

/** Prints script property keys (for debugging) */
function listScriptProperties() {
  const props = PropertiesService.getScriptProperties().getProperties();
  Logger.log(JSON.stringify(props, null, 2));
}

/** Resets all stored IDs (root folder, activity log). Use with caution. */
function resetScriptProperties() {
  PropertiesService.getScriptProperties().deleteAllProperties();
  Logger.log('Script properties reset. Run setup() again.');
}
