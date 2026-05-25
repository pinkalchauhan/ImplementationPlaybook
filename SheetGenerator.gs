/**
 * ============================================================
 * SheetGenerator.gs — Generates the customer project tracking sheet
 * ============================================================
 * Tabs created:
 *   📊 Overview        — live progress dashboard
 *   ✅ Detailed Tasks  — all tasks with dropdowns & conditional formatting
 *   ⚠️ Risks & Blockers — risk register
 *   📝 Notes           — meeting notes log
 */

function generateCustomerSheet(customerData, docStructure, customerFolder) {
  const sheetName = customerData.name + ' ' + CONFIG.NAMING.SHEET_SUFFIX;
  const ss        = SpreadsheetApp.create(sheetName);

  moveFileTo(ss.getId(), customerFolder);

  const allTasks = _buildTaskList(customerData, docStructure);

  _createOverviewTab(ss, customerData, allTasks, docStructure);
  _createTasksTab(ss, customerData, allTasks);
  _createRisksTab(ss);
  _createNotesTab(ss, customerData);

  // Remove default sheet if still present
  const def = ss.getSheetByName('Sheet1');
  if (def) ss.deleteSheet(def);

  ss.setActiveSheet(ss.getSheetByName(CONFIG.SHEET_TABS.OVERVIEW));
  SpreadsheetApp.flush();

  return { id: ss.getId(), url: ss.getUrl(), name: sheetName };
}

// ── Task List Builder ─────────────────────────────────────────

function _buildTaskList(cd, ds) {
  const tasks = [];
  cd.selectedStrategies.forEach(function(sel, pi) {
    const pillar   = ds.pillars.find(function(p) { return p.id === sel.pillarId; });
    const strategy = pillar && pillar.strategies.find(function(s) { return s.id === sel.strategyId; });
    if (!pillar || !strategy) return;

    const pillarLabel = 'Pillar ' + (pi + 1) + ': ' + pillar.name;
    strategy.steps.forEach(function(step, si) {
      tasks.push({
        taskId:      'P' + (pi + 1) + '-' + (si + 1),
        pillar:      pillarLabel,
        pillarIndex: pi + 1,
        strategy:    strategy.name,
        stepName:    step.name,
        description: step.description || '',
        status:      'Pending',
        priority:    '🟡 Medium',
        owner:       '',
        startDate:   '',
        dueDate:     '',
        completedDate: '',
        notes:       '',
      });
    });
  });
  return tasks;
}

// ── Overview Tab ──────────────────────────────────────────────

function _createOverviewTab(ss, cd, allTasks, ds) {
  const sheet = ss.insertSheet(CONFIG.SHEET_TABS.OVERVIEW, 0);
  sheet.setTabColor(CONFIG.COLORS.PILLAR_1);

  // ── Title banner ──
  sheet.setRowHeight(1, 70);
  const banner = sheet.getRange('A1:H1');
  banner.merge();
  banner.setValue(cd.name + '\nGenuin Implementation Tracker');
  banner.setBackground(CONFIG.COLORS.HEADER_BG)
        .setFontColor(CONFIG.COLORS.HEADER_TEXT)
        .setFontSize(18)
        .setFontWeight('bold')
        .setVerticalAlignment('middle')
        .setHorizontalAlignment('center')
        .setWrap(true);

  // ── Metadata block ──
  const meta = [
    ['Customer:',  cd.name,                   '', 'Company:',   cd.company || cd.name],
    ['PM / Owner:', cd.pm || 'TBD',            '', 'Start Date:', cd.startDate || 'TBD'],
    ['Timeline:',  cd.timeline || 'TBD',       '', 'Created:',   Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MMM dd, yyyy')],
  ];
  meta.forEach(function(row, i) {
    const r = i + 2;
    sheet.getRange(r, 1).setValue(row[0]).setFontWeight('bold').setBackground('#f0f4ff');
    sheet.getRange(r, 2).setValue(row[1]);
    sheet.getRange(r, 4).setValue(row[3]).setFontWeight('bold').setBackground('#f0f4ff');
    sheet.getRange(r, 5).setValue(row[4]);
  });

  // ── Dashboard header ──
  sheet.setRowHeight(6, 8);
  const dashHdr = sheet.getRange('A7:H7');
  dashHdr.merge();
  dashHdr.setValue('📊  PROGRESS DASHBOARD');
  dashHdr.setBackground(CONFIG.COLORS.HEADER_BG)
         .setFontColor(CONFIG.COLORS.HEADER_TEXT)
         .setFontWeight('bold')
         .setFontSize(13)
         .setHorizontalAlignment('center');

  // ── Metric column headers ──
  const metricLabels = ['Total Tasks','Completed','In Progress','Blocked','Pending','Completion %','Active Days','Status'];
  metricLabels.forEach(function(lbl, i) {
    sheet.getRange(8, i + 1)
         .setValue(lbl)
         .setFontWeight('bold')
         .setBackground('#e8f0fe')
         .setHorizontalAlignment('center')
         .setFontSize(9)
         .setWrap(true);
  });

  // ── Metric values ──
  sheet.setRowHeight(9, 55);
  const t   = CONFIG.SHEET_TABS.TASKS;
  const tot = allTasks.length;
  const metricFormulas = [
    tot.toString(),
    '=COUNTIF(\'' + t + '\'!F:F,"Completed")',
    '=COUNTIF(\'' + t + '\'!F:F,"In Progress")',
    '=COUNTIF(\'' + t + '\'!F:F,"Blocked")',
    '=COUNTIF(\'' + t + '\'!F:F,"Pending")',
    '=IF(' + tot + '=0,0,COUNTIF(\'' + t + '\'!F:F,"Completed")/' + tot + ')',
    '=IFERROR(TODAY()-MIN(IF(\'' + t + '\'!I2:I200<>"",\'' + t + '\'!I2:I200)),"-")',
    '=IF(COUNTIF(\'' + t + '\'!F:F,"Blocked")>0,"⚠️ Has Blockers",IF(COUNTIF(\'' + t + '\'!F:F,"Completed")=' + tot + ',"✅ Complete","🔄 In Progress"))',
  ];
  metricFormulas.forEach(function(f, i) {
    const cell = sheet.getRange(9, i + 1);
    if (f.startsWith('=')) {
      cell.setFormula(f);
    } else {
      cell.setValue(parseInt(f));
    }
    cell.setFontSize(15)
        .setFontWeight('bold')
        .setHorizontalAlignment('center')
        .setVerticalAlignment('middle')
        .setBorder(true, true, true, true, false, false);
  });
  sheet.getRange('F9').setNumberFormat('0%');

  // ── Per-Pillar progress ──
  sheet.setRowHeight(11, 8);
  const pillarHdr = sheet.getRange('A12:H12');
  pillarHdr.merge();
  pillarHdr.setValue('📋  PROGRESS BY PILLAR');
  pillarHdr.setBackground(CONFIG.COLORS.HEADER_BG)
           .setFontColor(CONFIG.COLORS.HEADER_TEXT)
           .setFontWeight('bold')
           .setFontSize(13)
           .setHorizontalAlignment('center');

  const pHdrs = ['Pillar','Strategy','Total','Completed','In Progress','Blocked','Pending','Progress %'];
  pHdrs.forEach(function(h, i) {
    sheet.getRange(13, i + 1)
         .setValue(h)
         .setFontWeight('bold')
         .setBackground('#e8f0fe')
         .setHorizontalAlignment('center');
  });

  const pillarColors = [CONFIG.COLORS.PILLAR_1, CONFIG.COLORS.PILLAR_2, CONFIG.COLORS.PILLAR_3, CONFIG.COLORS.PILLAR_4];

  cd.selectedStrategies.forEach(function(sel, i) {
    const pillar   = ds.pillars.find(function(p) { return p.id === sel.pillarId; });
    const strategy = pillar && pillar.strategies.find(function(s) { return s.id === sel.strategyId; });
    if (!pillar || !strategy) return;

    const r          = 14 + i;
    const pLabel     = 'Pillar ' + (i + 1) + ': ' + pillar.name;
    const pillarTot  = allTasks.filter(function(tk) { return tk.pillarIndex === i + 1; }).length;
    const color      = pillarColors[i] || '#999999';

    sheet.getRange(r, 1).setValue(pLabel).setFontWeight('bold').setBackground(color + '30');
    sheet.getRange(r, 2).setValue(strategy.name);
    sheet.getRange(r, 3).setValue(pillarTot).setHorizontalAlignment('center');
    sheet.getRange(r, 4).setFormula('=COUNTIFS(\'' + t + '\'!B:B,"' + pLabel + '",\'' + t + '\'!F:F,"Completed")').setHorizontalAlignment('center');
    sheet.getRange(r, 5).setFormula('=COUNTIFS(\'' + t + '\'!B:B,"' + pLabel + '",\'' + t + '\'!F:F,"In Progress")').setHorizontalAlignment('center');
    sheet.getRange(r, 6).setFormula('=COUNTIFS(\'' + t + '\'!B:B,"' + pLabel + '",\'' + t + '\'!F:F,"Blocked")').setHorizontalAlignment('center');
    sheet.getRange(r, 7).setFormula('=COUNTIFS(\'' + t + '\'!B:B,"' + pLabel + '",\'' + t + '\'!F:F,"Pending")').setHorizontalAlignment('center');
    sheet.getRange(r, 8).setFormula(
      '=IF(' + pillarTot + '=0,0,COUNTIFS(\'' + t + '\'!B:B,"' + pLabel + '",\'' + t + '\'!F:F,"Completed")/' + pillarTot + ')'
    ).setNumberFormat('0%').setHorizontalAlignment('center');
  });

  // ── Column widths ──
  sheet.setColumnWidth(1, 270);
  sheet.setColumnWidth(2, 200);
  sheet.setColumnWidths(3, 6, 100);
  sheet.setFrozenRows(1);
}

// ── Tasks Tab ─────────────────────────────────────────────────

function _createTasksTab(ss, cd, allTasks) {
  const sheet = ss.insertSheet(CONFIG.SHEET_TABS.TASKS, 1);
  sheet.setTabColor(CONFIG.COLORS.PILLAR_2);

  const hdrs = [
    'Task ID','Pillar','Strategy','Step / Task Name','Description',
    'Status','Priority','Owner',
    'Start Date','Due Date','Completed Date',
    'Notes','Last Updated'
  ];

  // Header row
  const hdrRange = sheet.getRange(1, 1, 1, hdrs.length);
  hdrRange.setValues([hdrs]);
  hdrRange.setBackground(CONFIG.COLORS.HEADER_BG)
          .setFontColor(CONFIG.COLORS.HEADER_TEXT)
          .setFontWeight('bold');
  sheet.setFrozenRows(1);

  // Data rows
  if (allTasks.length > 0) {
    const rows = allTasks.map(function(tk) {
      return [
        tk.taskId, tk.pillar, tk.strategy, tk.stepName, tk.description,
        tk.status, tk.priority, tk.owner,
        tk.startDate, tk.dueDate, tk.completedDate,
        tk.notes, ''
      ];
    });
    sheet.getRange(2, 1, rows.length, hdrs.length).setValues(rows);

    // Alternating row colors
    rows.forEach(function(_, i) {
      if (i % 2 === 0) {
        sheet.getRange(i + 2, 1, 1, hdrs.length).setBackground(CONFIG.COLORS.ROW_ALT);
      }
    });

    // ── Data validation ──
    const statusRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(CONFIG.STATUS_OPTIONS, true).setAllowInvalid(false).build();
    sheet.getRange(2, 6, allTasks.length, 1).setDataValidation(statusRule);

    const priorityRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(CONFIG.PRIORITY_OPTIONS, true).setAllowInvalid(false).build();
    sheet.getRange(2, 7, allTasks.length, 1).setDataValidation(priorityRule);

    // ── Conditional formatting ──
    const dataRange = sheet.getRange(2, 1, allTasks.length + 200, hdrs.length);
    sheet.setConditionalFormatRules([
      SpreadsheetApp.newConditionalFormatRule()
        .whenFormulaSatisfied('=$F2="Completed"')
        .setBackground(CONFIG.COLORS.COMPLETED).setRanges([dataRange]).build(),
      SpreadsheetApp.newConditionalFormatRule()
        .whenFormulaSatisfied('=$F2="In Progress"')
        .setBackground(CONFIG.COLORS.IN_PROGRESS).setRanges([dataRange]).build(),
      SpreadsheetApp.newConditionalFormatRule()
        .whenFormulaSatisfied('=$F2="Blocked"')
        .setBackground(CONFIG.COLORS.BLOCKED).setRanges([dataRange]).build(),
    ]);

    // Date formatting
    [9, 10, 11].forEach(function(c) {
      sheet.getRange(2, c, allTasks.length, 1).setNumberFormat('MM/dd/yyyy');
    });

    // Filter
    sheet.getRange(1, 1, allTasks.length + 1, hdrs.length).createFilter();
  }

  // ── Column widths ──
  sheet.setColumnWidth(1, 80);
  sheet.setColumnWidth(2, 230);
  sheet.setColumnWidth(3, 190);
  sheet.setColumnWidth(4, 280);
  sheet.setColumnWidth(5, 300);
  sheet.setColumnWidth(6, 115);
  sheet.setColumnWidth(7, 115);
  sheet.setColumnWidth(8, 160);
  sheet.setColumnWidth(9, 110);
  sheet.setColumnWidth(10, 110);
  sheet.setColumnWidth(11, 130);
  sheet.setColumnWidth(12, 250);
  sheet.setColumnWidth(13, 160);
}

// ── Risks Tab ─────────────────────────────────────────────────

function _createRisksTab(ss) {
  const sheet = ss.insertSheet(CONFIG.SHEET_TABS.RISKS, 2);
  sheet.setTabColor(CONFIG.COLORS.PILLAR_4);

  const hdrs = ['Risk ID','Description','Category','Impact','Likelihood','Risk Score',
                'Mitigation Plan','Owner','Status','Date Identified','Notes'];
  sheet.getRange(1, 1, 1, hdrs.length)
       .setValues([hdrs])
       .setBackground(CONFIG.COLORS.HEADER_BG)
       .setFontColor(CONFIG.COLORS.HEADER_TEXT)
       .setFontWeight('bold');
  sheet.setFrozenRows(1);

  // Dropdowns
  sheet.getRange('D2:D100').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['High','Medium','Low'], true).build()
  );
  sheet.getRange('E2:E100').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['High','Medium','Low'], true).build()
  );
  sheet.getRange('I2:I100').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Open','Mitigating','Resolved','Accepted'], true).build()
  );

  // Risk score formula (auto-fills down)
  for (var r = 2; r <= 100; r++) {
    sheet.getRange(r, 6).setFormula(
      '=IF(AND(D' + r + '<>"",E' + r + '<>""),' +
      'IF(D' + r + '="High",3,IF(D' + r + '="Medium",2,1))*' +
      'IF(E' + r + '="High",3,IF(E' + r + '="Medium",2,1)),"")'
    );
  }

  // Conditional formatting on Risk Score
  const scoreRange = sheet.getRange('F2:F100');
  sheet.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenNumberGreaterThan(6).setBackground('#fce5cd').setRanges([scoreRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenNumberBetween(3, 6).setBackground(CONFIG.COLORS.IN_PROGRESS).setRanges([scoreRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenNumberLessThan(3).setBackground(CONFIG.COLORS.COMPLETED).setRanges([scoreRange]).build(),
  ]);

  sheet.setColumnWidth(1, 80);
  sheet.setColumnWidth(2, 320);
  sheet.setColumnWidth(3, 150);
  [4, 5, 6].forEach(function(c) { sheet.setColumnWidth(c, 100); });
  sheet.setColumnWidth(7, 320);
  sheet.setColumnWidth(8, 150);
  sheet.setColumnWidth(9, 120);
  sheet.setColumnWidth(10, 130);
  sheet.setColumnWidth(11, 220);

  sheet.getRange(1, 1, 1, hdrs.length).createFilter();
}

// ── Notes Tab ─────────────────────────────────────────────────

function _createNotesTab(ss, cd) {
  const sheet = ss.insertSheet(CONFIG.SHEET_TABS.NOTES, 3);
  sheet.setTabColor(CONFIG.COLORS.PILLAR_3);

  // Banner
  const banner = sheet.getRange('A1:E1');
  banner.merge();
  banner.setValue('📝  MEETING NOTES & UPDATES — ' + cd.name);
  banner.setBackground(CONFIG.COLORS.HEADER_BG)
        .setFontColor(CONFIG.COLORS.HEADER_TEXT)
        .setFontWeight('bold')
        .setFontSize(13)
        .setHorizontalAlignment('center');

  const hdrs = ['Date','Meeting Type','Attendees','Notes / Action Items','Follow-up By'];
  sheet.getRange(2, 1, 1, hdrs.length)
       .setValues([hdrs])
       .setBackground('#e8f0fe')
       .setFontWeight('bold');
  sheet.setFrozenRows(2);

  // Sample row
  sheet.getRange('A3').setValue(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MM/dd/yyyy'));
  sheet.getRange('B3').setValue('Kickoff Call');
  sheet.getRange('D3').setValue('Initial kickoff for ' + cd.name + ' implementation.');

  sheet.getRange('B3:B200').setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList(['Kickoff Call','Weekly Status','Training','Review','Ad-hoc','Other'], true)
      .build()
  );
  sheet.getRange('A3:A200').setNumberFormat('MM/dd/yyyy');
  sheet.getRange(3, 1, 100, hdrs.length).createFilter();

  sheet.setColumnWidth(1, 110);
  sheet.setColumnWidth(2, 150);
  sheet.setColumnWidth(3, 220);
  sheet.setColumnWidth(4, 450);
  sheet.setColumnWidth(5, 160);
}
