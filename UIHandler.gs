/**
 * ============================================================
 * UIHandler.gs — Serves the HTML UI and handles form submissions
 * ============================================================
 */

// ── Web App Entry Point ───────────────────────────────────────

function doGet() {
  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('Genuin — Implementation Playbook Generator')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Allows <?= include('Stylesheet') ?> in index.html */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ── Client-Callable Functions ─────────────────────────────────

/** Called on page load to populate strategy dropdowns */
function getDocStructureForUI() {
  try {
    return { success: true, data: getDocStructure(false) };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/** Force re-parse the master doc (clears cache) */
function refreshDocStructure() {
  try {
    return { success: true, data: getDocStructure(true) };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/** Main creation handler — called when the form is submitted */
function createCustomerPlaybook(formData) {
  const lock = LockService.getScriptLock();
  try {
    lock.tryLock(60000);

    // ── Validate ──
    if (!formData.customerName || !formData.customerName.trim()) {
      return { success: false, error: 'Customer name is required.' };
    }
    if (!formData.selectedStrategies || formData.selectedStrategies.length === 0) {
      return { success: false, error: 'Please select at least one strategy.' };
    }
    if (formData.customerEmail && !_validEmail(formData.customerEmail)) {
      return { success: false, error: 'Invalid customer email format.' };
    }

    // ── Build customer record ──
    const customerData = {
      name:               formData.customerName.trim(),
      company:            (formData.companyName || formData.customerName).trim(),
      email:              formData.customerEmail  || '',
      pm:                 formData.pm             || '',
      startDate:          formData.startDate      || '',
      timeline:           formData.timeline       || '',
      selectedStrategies: formData.selectedStrategies,
      createdAt:          new Date().toISOString(),
      createdBy:          Session.getActiveUser().getEmail(),
    };

    // ── Parse master doc ──
    const docStructure = getDocStructure(false);

    // ── Create Drive folder ──
    const folder = createCustomerFolder(customerData.name);

    // ── Generate artifacts ──
    const docResult   = generateCustomerDoc(customerData, docStructure, folder);
    const sheetResult = generateCustomerSheet(customerData, docStructure, folder);

    // ── Auto-share with customer (optional) ──
    if (CONFIG.FEATURES.AUTO_SHARE_WITH_CUSTOMER && customerData.email) {
      DriveApp.getFileById(docResult.id)
              .addViewer(customerData.email);
    }

    // ── Activity log ──
    if (CONFIG.FEATURES.LOG_ACTIVITY) {
      _logActivity(customerData, docResult, sheetResult, folder.getId());
    }

    // ── Notification email ──
    if (CONFIG.FEATURES.SEND_EMAIL_ON_CREATION) {
      _sendEmail(customerData, docResult, sheetResult, folder.getId());
    }

    return {
      success:     true,
      customerName: customerData.name,
      docUrl:      docResult.url,
      sheetUrl:    sheetResult.url,
      folderUrl:   getFolderUrl(folder.getId()),
      docName:     docResult.name,
      sheetName:   sheetResult.name,
    };

  } catch (e) {
    Logger.log('createCustomerPlaybook error: ' + e.toString() + '\n' + e.stack);
    return { success: false, error: 'Creation failed: ' + e.message };
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

// ── Private Helpers ───────────────────────────────────────────

function _validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function _logActivity(cd, doc, sheet, folderId) {
  try {
    const logSheet = getActivityLogSheet();
    const nextRow  = logSheet.getLastRow() + 1;
    const pillars  = cd.selectedStrategies.map(function(s) { return s.strategyName; }).join(' | ');
    logSheet.getRange(nextRow, 1, 1, 11).setValues([[
      new Date(), cd.createdBy, cd.name, cd.company, cd.pm,
      cd.startDate, cd.timeline,
      doc.url, sheet.url, getFolderUrl(folderId), pillars
    ]]);
  } catch (e) {
    Logger.log('Activity log error (non-fatal): ' + e.message);
  }
}

function _sendEmail(cd, doc, sheet, folderId) {
  try {
    const recipient = Session.getActiveUser().getEmail();
    const subject   = CONFIG.EMAIL.SUBJECT_TEMPLATE.replace('{customerName}', cd.name);

    const pillarRows = cd.selectedStrategies.map(function(s, i) {
      return '<tr><td style="padding:6px 12px;border:1px solid #dee2e6;font-weight:bold;background:#f0f4ff;">Pillar ' + (i+1) + '</td>' +
             '<td style="padding:6px 12px;border:1px solid #dee2e6;">' + s.strategyName + '</td></tr>';
    }).join('');

    const html = [
      '<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#202124">',
      '<div style="background:#1a1a2e;color:#fff;padding:24px;border-radius:8px 8px 0 0">',
      '<h2 style="margin:0">✅ Implementation Playbook Created</h2>',
      '</div>',
      '<div style="background:#f8f9fa;padding:24px;border-radius:0 0 8px 8px">',
      '<p>A new playbook has been generated for <strong>' + cd.name + '</strong>.</p>',
      '<table style="width:100%;border-collapse:collapse;margin:16px 0">',
      '<tr><td style="padding:6px 12px;border:1px solid #dee2e6;font-weight:bold;background:#f0f4ff;">Customer</td><td style="padding:6px 12px;border:1px solid #dee2e6;">' + cd.name + '</td></tr>',
      '<tr><td style="padding:6px 12px;border:1px solid #dee2e6;font-weight:bold;background:#f0f4ff;">Company</td><td style="padding:6px 12px;border:1px solid #dee2e6;">' + cd.company + '</td></tr>',
      '<tr><td style="padding:6px 12px;border:1px solid #dee2e6;font-weight:bold;background:#f0f4ff;">PM / Owner</td><td style="padding:6px 12px;border:1px solid #dee2e6;">' + (cd.pm || '—') + '</td></tr>',
      '<tr><td style="padding:6px 12px;border:1px solid #dee2e6;font-weight:bold;background:#f0f4ff;">Created By</td><td style="padding:6px 12px;border:1px solid #dee2e6;">' + cd.createdBy + '</td></tr>',
      '</table>',
      '<p><strong>Selected Strategies:</strong></p>',
      '<table style="width:100%;border-collapse:collapse;margin:8px 0">' + pillarRows + '</table>',
      '<div style="margin:24px 0">',
      '<a href="' + doc.url + '" style="display:inline-block;background:#1a73e8;color:#fff;padding:10px 20px;border-radius:4px;text-decoration:none;margin-right:8px">📄 View Playbook</a>',
      '<a href="' + sheet.url + '" style="display:inline-block;background:#34a853;color:#fff;padding:10px 20px;border-radius:4px;text-decoration:none;margin-right:8px">📊 Project Tracker</a>',
      '<a href="' + getFolderUrl(folderId) + '" style="display:inline-block;background:#5f6368;color:#fff;padding:10px 20px;border-radius:4px;text-decoration:none">📁 View Folder</a>',
      '</div>',
      '</div></div>',
    ].join('');

    MailApp.sendEmail({ to: recipient, subject: subject, htmlBody: html });
  } catch (e) {
    Logger.log('Email error (non-fatal): ' + e.message);
  }
}
