/**
 * ============================================================
 * DocGenerator.gs — Generates the customer-facing Google Doc
 * ============================================================
 */

function generateCustomerDoc(customerData, docStructure, customerFolder) {
  const docName = customerData.name + ' ' + CONFIG.NAMING.DOC_SUFFIX;
  const doc     = DocumentApp.create(docName);
  const body    = doc.getBody();

  // Set default font
  body.setAttributes(_attr({ FONT_FAMILY: 'Arial', FONT_SIZE: 11 }));

  // Move file to customer folder
  moveFileTo(doc.getId(), customerFolder);

  _buildTitle(body, customerData);
  _buildMetaTable(body, customerData);
  _buildExecutiveSummary(body, customerData);
  _buildOverviewTable(body, customerData, docStructure);
  if (customerData.startDate || customerData.timeline) {
    _buildTimeline(body, customerData);
  }
  _buildDetailedRoadmap(body, customerData, docStructure);
  _buildSuccessMetrics(body);
  _buildNextSteps(body);
  _buildFooter(body, customerData);

  doc.saveAndClose();

  return {
    id:   doc.getId(),
    url:  'https://docs.google.com/document/d/' + doc.getId() + '/edit',
    name: docName,
  };
}

// ── Section Builders ──────────────────────────────────────────

function _buildTitle(body, cd) {
  body.appendParagraph(cd.name)
      .setHeading(DocumentApp.ParagraphHeading.TITLE);
  body.appendParagraph('Genuin Implementation Playbook')
      .setHeading(DocumentApp.ParagraphHeading.SUBTITLE);
  body.appendParagraph('');
}

function _buildMetaTable(body, cd) {
  _sectionHeading(body, '📋 Project Details', 'HEADING1');

  const rows = [
    ['Customer Name',    cd.name],
    ['Company',          cd.company || cd.name],
    ['Customer Owner / PM', cd.pm || 'TBD'],
    ['Start Date',       cd.startDate || 'TBD'],
    ['Timeline',         cd.timeline  || 'TBD'],
    ['Document Version', '1.0'],
    ['Date Created',     Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MMMM dd, yyyy')],
    ['Prepared By',      cd.createdBy || 'Genuin Team'],
  ];

  const table = body.appendTable();
  rows.forEach(function(row) {
    const tr = table.appendTableRow();
    const lc = tr.appendTableCell(row[0]);
    lc.setAttributes(_attr({ BOLD: true, BACKGROUND_COLOR: '#f0f4ff' }));
    lc.getChild(0).asParagraph().setAttributes(_attr({ BOLD: true }));
    tr.appendTableCell(row[1]);
  });

  body.appendParagraph('');
}

function _buildExecutiveSummary(body, cd) {
  _sectionHeading(body, '📌 Executive Summary', 'HEADING1');

  const strategies = cd.selectedStrategies.map(function(s) { return s.strategyName; }).join(', ');
  body.appendParagraph(
    'This implementation playbook defines the strategic roadmap for ' + cd.name + ' to ' +
    'successfully onboard and leverage the Genuin platform. The strategies below have been ' +
    'tailored to your organization\'s specific goals and operational context.\n\n' +
    'Selected approach: ' + strategies + '.'
  );
  body.appendParagraph('');
}

function _buildOverviewTable(body, cd, ds) {
  _sectionHeading(body, '🗺️ Implementation Strategy Overview', 'HEADING1');

  const table  = body.appendTable();
  const hdrRow = table.appendTableRow();
  ['#', 'Pillar', 'Selected Strategy', 'Description'].forEach(function(h) {
    const cell = hdrRow.appendTableCell(h);
    cell.setAttributes(_attr({ BOLD: true, BACKGROUND_COLOR: CONFIG.COLORS.HEADER_BG, FOREGROUND_COLOR: CONFIG.COLORS.HEADER_TEXT }));
    cell.getChild(0).asParagraph().setAttributes(_attr({ BOLD: true, FOREGROUND_COLOR: CONFIG.COLORS.HEADER_TEXT }));
  });

  cd.selectedStrategies.forEach(function(sel, i) {
    const pillar   = ds.pillars.find(function(p) { return p.id === sel.pillarId; });
    const strategy = pillar && pillar.strategies.find(function(s) { return s.id === sel.strategyId; });
    if (!pillar || !strategy) return;

    const row = table.appendTableRow();
    row.appendTableCell(String(i + 1));
    row.appendTableCell('Pillar ' + (i + 1) + ': ' + pillar.name);
    row.appendTableCell(strategy.name);
    row.appendTableCell(strategy.description || 'See detailed steps in the section below.');
  });

  body.appendParagraph('');
}

function _buildTimeline(body, cd) {
  _sectionHeading(body, '📅 Project Timeline', 'HEADING1');

  const items = [
    cd.startDate ? 'Project Start Date: ' + cd.startDate : null,
    cd.timeline  ? 'Estimated Duration: ' + cd.timeline  : null,
    'Phase 1 (Weeks 1–2): Initial setup, access provisioning, and configuration',
    'Phase 2 (Weeks 3–4): Team onboarding and platform training',
    'Phase 3 (Weeks 5–8): Full strategy rollout and optimization',
    'Phase 4 (Ongoing):   Continuous improvement, reviews, and support',
  ].filter(Boolean);

  items.forEach(function(item) {
    body.appendListItem(item)
        .setGlyphType(DocumentApp.GlyphType.BULLET);
  });

  body.appendParagraph('');
}

function _buildDetailedRoadmap(body, cd, ds) {
  _sectionHeading(body, '🚀 Detailed Implementation Roadmap', 'HEADING1');

  const pillarColors = [
    CONFIG.COLORS.PILLAR_1,
    CONFIG.COLORS.PILLAR_2,
    CONFIG.COLORS.PILLAR_3,
    CONFIG.COLORS.PILLAR_4,
  ];

  cd.selectedStrategies.forEach(function(sel, i) {
    const pillar   = ds.pillars.find(function(p) { return p.id === sel.pillarId; });
    const strategy = pillar && pillar.strategies.find(function(s) { return s.id === sel.strategyId; });
    if (!pillar || !strategy) return;

    body.appendParagraph('');

    // Pillar heading
    const pillarPara = body.appendParagraph('Pillar ' + (i + 1) + ': ' + pillar.name);
    pillarPara.setHeading(DocumentApp.ParagraphHeading.HEADING2);

    // Strategy heading
    body.appendParagraph('Strategy: ' + strategy.name)
        .setHeading(DocumentApp.ParagraphHeading.HEADING3);

    // Strategy description
    if (strategy.description) {
      const descPara = body.appendParagraph(strategy.description);
      descPara.setAttributes(_attr({ ITALIC: true, FOREGROUND_COLOR: '#5f6368' }));
    }

    body.appendParagraph('');

    if (strategy.steps.length === 0) {
      body.appendParagraph('(No steps defined in master document for this strategy.)');
      return;
    }

    // Steps heading
    body.appendParagraph('Implementation Steps:')
        .setHeading(DocumentApp.ParagraphHeading.HEADING4);

    strategy.steps.forEach(function(step) {
      // Numbered step
      const stepItem = body.appendListItem(step.name);
      stepItem.setGlyphType(DocumentApp.GlyphType.DECIMAL);

      // Description block
      if (step.description) {
        const d = body.appendParagraph(step.description);
        d.setIndentStart(36);
        d.setAttributes(_attr({ ITALIC: true, FONT_SIZE: 10, FOREGROUND_COLOR: '#5f6368' }));
      }

      // Sub-steps
      step.subSteps.forEach(function(sub) {
        body.appendListItem(sub.name)
            .setGlyphType(DocumentApp.GlyphType.BULLET)
            .setNestingLevel(1);
      });
    });

    body.appendParagraph('');
  });
}

function _buildSuccessMetrics(body) {
  _sectionHeading(body, '📈 Success Metrics & KPIs', 'HEADING1');

  [
    'Time to first value (platform adoption milestone reached)',
    'Team onboarding completion rate (target: 100% within 4 weeks)',
    'Feature utilization rate per implementation pillar',
    'Customer satisfaction score (CSAT ≥ 4.5/5.0)',
    'Implementation timeline adherence (< 10% variance)',
    'Number of active use-cases live within 60 days',
  ].forEach(function(m) {
    body.appendListItem(m).setGlyphType(DocumentApp.GlyphType.BULLET);
  });

  body.appendParagraph('');
}

function _buildNextSteps(body) {
  _sectionHeading(body, '✅ Agreed Next Steps', 'HEADING1');

  [
    'Review and approve this implementation playbook with your Genuin manager',
    'Schedule kickoff call and confirm team attendees',
    'Complete pre-implementation access checklist',
    'Identify internal champions for each implementation pillar',
    'Begin Phase 1 tasks (ref: Project Tracker sheet)',
  ].forEach(function(s, i) {
    body.appendListItem(s).setGlyphType(DocumentApp.GlyphType.DECIMAL);
  });

  body.appendParagraph('');
}

function _buildFooter(body, cd) {
  const footerText =
    'Confidential — ' + cd.name + ' — Genuin Implementation Playbook\n' +
    'Generated: ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MMMM dd, yyyy') + '\n' +
    'Questions? Contact your dedicated Genuin implementation manager.';

  const footer = body.appendParagraph(footerText);
  footer.setAttributes(_attr({ FONT_SIZE: 9, ITALIC: true, FOREGROUND_COLOR: '#9aa0a6' }));
}

// ── Shared Helpers ────────────────────────────────────────────

function _sectionHeading(body, text, level) {
  const hLevel = DocumentApp.ParagraphHeading[level] || DocumentApp.ParagraphHeading.HEADING1;
  body.appendParagraph(text).setHeading(hLevel);
}

function _attr(obj) {
  const map = {
    BOLD:             DocumentApp.Attribute.BOLD,
    ITALIC:           DocumentApp.Attribute.ITALIC,
    FONT_SIZE:        DocumentApp.Attribute.FONT_SIZE,
    FONT_FAMILY:      DocumentApp.Attribute.FONT_FAMILY,
    FOREGROUND_COLOR: DocumentApp.Attribute.FOREGROUND_COLOR,
    BACKGROUND_COLOR: DocumentApp.Attribute.BACKGROUND_COLOR,
  };
  const out = {};
  Object.keys(obj).forEach(function(k) {
    if (map[k]) out[map[k]] = obj[k];
  });
  return out;
}
