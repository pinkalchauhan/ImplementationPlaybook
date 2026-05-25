/**
 * ============================================================
 * DriveManager.gs — Google Drive folder & file operations
 * ============================================================
 */

// ── Root Folder ───────────────────────────────────────────────

function getRootFolder() {
  const props = PropertiesService.getScriptProperties();
  let rootId = props.getProperty('ROOT_FOLDER_ID');

  if (rootId) {
    try { return DriveApp.getFolderById(rootId); }
    catch (_) { rootId = null; }
  }

  // Search for existing folder first
  const existing = DriveApp.getFoldersByName(CONFIG.FOLDER_NAMES.ROOT);
  if (existing.hasNext()) {
    const folder = existing.next();
    props.setProperty('ROOT_FOLDER_ID', folder.getId());
    return folder;
  }

  // Create fresh structure
  const root = DriveApp.createFolder(CONFIG.FOLDER_NAMES.ROOT);
  root.createFolder(CONFIG.FOLDER_NAMES.CUSTOMERS);
  root.createFolder(CONFIG.FOLDER_NAMES.ARCHIVE);
  root.createFolder(CONFIG.FOLDER_NAMES.TEMPLATES);
  props.setProperty('ROOT_FOLDER_ID', root.getId());
  return root;
}

function getCustomersFolder() {
  const root = getRootFolder();
  const it = root.getFoldersByName(CONFIG.FOLDER_NAMES.CUSTOMERS);
  return it.hasNext() ? it.next() : root.createFolder(CONFIG.FOLDER_NAMES.CUSTOMERS);
}

// ── Customer Folder ───────────────────────────────────────────

function createCustomerFolder(customerName) {
  const parent  = getCustomersFolder();
  const date    = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const safe    = customerName.replace(/[^a-zA-Z0-9 _-]/g, '').trim();
  return parent.createFolder(`${safe} — ${date}`);
}

// ── File Relocation ───────────────────────────────────────────

function moveFileTo(fileId, targetFolder) {
  const file = DriveApp.getFileById(fileId);
  targetFolder.addFile(file);
  // Remove from every parent except targetFolder
  const parents = file.getParents();
  while (parents.hasNext()) {
    const p = parents.next();
    if (p.getId() !== targetFolder.getId()) p.removeFile(file);
  }
}

// ── Utilities ─────────────────────────────────────────────────

function getFolderUrl(folderId) {
  return 'https://drive.google.com/drive/folders/' + folderId;
}

function getActivityLogSheet() {
  const props = PropertiesService.getScriptProperties();
  let logId   = props.getProperty('ACTIVITY_LOG_ID');

  if (logId) {
    try { return SpreadsheetApp.openById(logId).getSheetByName('Activity Log'); }
    catch (_) { logId = null; }
  }

  // Create log spreadsheet
  const ss   = SpreadsheetApp.create('Genuin — Implementation Activity Log');
  moveFileTo(ss.getId(), getRootFolder());

  const sheet = ss.getActiveSheet();
  sheet.setName('Activity Log');

  const hdrs = ['Timestamp','Created By','Customer','Company','PM','Start Date','Timeline',
                'Doc URL','Sheet URL','Folder URL','Pillars Selected'];
  const hRange = sheet.getRange(1, 1, 1, hdrs.length);
  hRange.setValues([hdrs]);
  hRange.setBackground(CONFIG.COLORS.HEADER_BG)
        .setFontColor(CONFIG.COLORS.HEADER_TEXT)
        .setFontWeight('bold');
  sheet.setFrozenRows(1);
  sheet.setColumnWidth(8, 300);
  sheet.setColumnWidth(9, 300);
  sheet.setColumnWidth(10, 250);

  props.setProperty('ACTIVITY_LOG_ID', ss.getId());
  return sheet;
}
