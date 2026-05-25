/**
 * ============================================================
 * CONFIG.gs — Central configuration for the
 * Genuin Implementation Playbook Generator
 * ============================================================
 * Update MASTER_DOC_ID below. Everything else auto-configures.
 */

const CONFIG = {

  // ── Required ────────────────────────────────────────────────
  MASTER_DOC_ID: '1qEWrlyAT1kn-5KjMsNOz71TVNBkuspjcbl2oHRDEODs',

  // ── Drive Folder Names ───────────────────────────────────────
  FOLDER_NAMES: {
    ROOT:      'Genuin Implementation System',
    CUSTOMERS: 'Customers',
    ARCHIVE:   'Archive',
    TEMPLATES: 'Templates',
  },

  // ── Google Sheet Tab Names ───────────────────────────────────
  SHEET_TABS: {
    OVERVIEW: '📊 Overview',
    TASKS:    '✅ Detailed Tasks',
    RISKS:    '⚠️ Risks & Blockers',
    NOTES:    '📝 Notes',
  },

  // ── Dropdown Options ─────────────────────────────────────────
  STATUS_OPTIONS:   ['Pending', 'In Progress', 'Blocked', 'Completed'],
  PRIORITY_OPTIONS: ['🔴 High', '🟡 Medium', '🟢 Low'],

  // ── Brand Colors (hex) ───────────────────────────────────────
  COLORS: {
    HEADER_BG:    '#1a1a2e',
    HEADER_TEXT:  '#ffffff',
    PRIMARY:      '#1a73e8',
    PILLAR_1:     '#4285f4',
    PILLAR_2:     '#34a853',
    PILLAR_3:     '#fbbc04',
    PILLAR_4:     '#ea4335',
    COMPLETED:    '#d9ead3',
    IN_PROGRESS:  '#fff2cc',
    BLOCKED:      '#fce5cd',
    PENDING:      '#f3f3f3',
    ROW_ALT:      '#f8f9fa',
  },

  // ── Naming Conventions ───────────────────────────────────────
  NAMING: {
    DOC_SUFFIX:   '- Genuin Implementation Playbook',
    SHEET_SUFFIX: '- Project Tracker',
  },

  // ── Feature Flags ────────────────────────────────────────────
  FEATURES: {
    SEND_EMAIL_ON_CREATION:     true,   // email creator on success
    AUTO_SHARE_WITH_CUSTOMER:   false,  // share doc with customer email
    LOG_ACTIVITY:               true,   // central activity log sheet
    CACHE_DOC_STRUCTURE:        true,   // cache parsed doc (1 hr)
  },

  // ── Email ────────────────────────────────────────────────────
  EMAIL: {
    SUBJECT_TEMPLATE: '✅ Implementation Playbook Ready — {customerName}',
    FROM_NAME:        'Genuin Implementation Team',
  },
};
