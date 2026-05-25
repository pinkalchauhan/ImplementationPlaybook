/**
 * ============================================================
 * DocParser.gs — Dynamically parses the master Google Doc
 * ============================================================
 * Heading structure expected:
 *   Heading 1  →  Pillar
 *   Heading 2  →  Strategy
 *   Heading 3  →  Step / Task
 *   Heading 4  →  Sub-step heading
 *   Normal     →  Description / detail text
 *   List Item  →  Steps or sub-steps (level 0 = step, level 1+ = sub-step)
 *
 * The parser is intentionally lenient — if the doc structure
 * changes (new pillars, reordered strategies, etc.) the system
 * adapts automatically without code changes.
 */

// ── Public API ────────────────────────────────────────────────

/**
 * Returns the parsed doc structure, using a 1-hour cache.
 * Pass forceRefresh = true to bypass cache.
 */
function getDocStructure(forceRefresh) {
  if (!forceRefresh && CONFIG.FEATURES.CACHE_DOC_STRUCTURE) {
    const cached = CacheService.getScriptCache().get('DOC_STRUCTURE');
    if (cached) {
      try { return JSON.parse(cached); } catch (_) {}
    }
  }
  return parseMasterDocument();
}

// ── Parser ────────────────────────────────────────────────────

function parseMasterDocument() {
  let doc;
  try {
    doc = DocumentApp.openById(CONFIG.MASTER_DOC_ID);
  } catch (e) {
    throw new Error(
      'Cannot open master document. Ensure the script has access. Details: ' + e.message
    );
  }

  const body       = doc.getBody();
  const numElems   = body.getNumChildren();
  const structure  = {
    title:      doc.getName(),
    docId:      CONFIG.MASTER_DOC_ID,
    lastParsed: new Date().toISOString(),
    pillars:    [],
  };

  let currentPillar   = null;
  let currentStrategy = null;
  let pillarIdx       = 0;
  let strategyIdx     = 0;
  let stepIdx         = 0;

  for (let i = 0; i < numElems; i++) {
    const elem     = body.getChild(i);
    const elemType = elem.getType();

    // ── Paragraph ──────────────────────────────────────────────
    if (elemType === DocumentApp.ElementType.PARAGRAPH) {
      const para    = elem.asParagraph();
      const heading = para.getHeading();
      const text    = para.getText().trim();
      if (!text) continue;

      switch (heading) {

        case DocumentApp.ParagraphHeading.HEADING1:
          pillarIdx++;
          strategyIdx = 0;
          stepIdx     = 0;
          currentPillar = {
            id:         'pillar_' + pillarIdx,
            index:      pillarIdx,
            name:       text,
            strategies: [],
          };
          structure.pillars.push(currentPillar);
          currentStrategy = null;
          break;

        case DocumentApp.ParagraphHeading.HEADING2:
          if (!currentPillar) break;
          strategyIdx++;
          stepIdx = 0;
          currentStrategy = {
            id:          'p' + pillarIdx + '_s' + strategyIdx,
            index:       strategyIdx,
            name:        text,
            description: '',
            steps:       [],
          };
          currentPillar.strategies.push(currentStrategy);
          break;

        case DocumentApp.ParagraphHeading.HEADING3:
          if (!currentStrategy) break;
          stepIdx++;
          currentStrategy.steps.push(_newStep(pillarIdx, strategyIdx, stepIdx, text));
          break;

        case DocumentApp.ParagraphHeading.HEADING4:
          if (!currentStrategy) break;
          if (currentStrategy.steps.length === 0) {
            // Treat as a step when no HEADING3 exists above
            stepIdx++;
            currentStrategy.steps.push(_newStep(pillarIdx, strategyIdx, stepIdx, text));
          } else {
            _lastStep(currentStrategy).subSteps.push({ name: text, type: 'heading' });
          }
          break;

        case DocumentApp.ParagraphHeading.NORMAL:
        default:
          if (!currentStrategy) break;
          if (currentStrategy.steps.length > 0) {
            const s = _lastStep(currentStrategy);
            s.description = s.description ? s.description + '\n' + text : text;
          } else {
            currentStrategy.description = currentStrategy.description
              ? currentStrategy.description + '\n' + text
              : text;
          }
          break;
      }

    // ── List Item ──────────────────────────────────────────────
    } else if (elemType === DocumentApp.ElementType.LIST_ITEM) {
      const listItem = elem.asListItem();
      const text     = listItem.getText().trim();
      const level    = listItem.getNestingLevel(); // 0 = top-level
      if (!text || !currentStrategy) continue;

      if (level === 0) {
        stepIdx++;
        currentStrategy.steps.push(_newStep(pillarIdx, strategyIdx, stepIdx, text, true));
      } else {
        if (currentStrategy.steps.length > 0) {
          _lastStep(currentStrategy).subSteps.push({ name: text, level: level, type: 'list' });
        }
      }
    }
  }

  _cacheStructure(structure);
  return structure;
}

// ── Helpers ───────────────────────────────────────────────────

function _newStep(pi, si, idx, name, isList) {
  return {
    id:          'p' + pi + '_s' + si + '_t' + idx,
    index:       idx,
    name:        name,
    description: '',
    subSteps:    [],
    isList:      !!isList,
  };
}

function _lastStep(strategy) {
  return strategy.steps[strategy.steps.length - 1];
}

function _cacheStructure(structure) {
  try {
    const json = JSON.stringify(structure);
    if (json.length < 90000) {
      CacheService.getScriptCache().put('DOC_STRUCTURE', json, 3600);
    }
  } catch (_) {}
}

// ── Debug Utilities ───────────────────────────────────────────

function testDocParsing() {
  const structure = parseMasterDocument();
  Logger.log('Pillars found: ' + structure.pillars.length);
  structure.pillars.forEach(function(p) {
    Logger.log('  [' + p.index + '] ' + p.name + ' — ' + p.strategies.length + ' strategies');
    p.strategies.forEach(function(s) {
      Logger.log('      ▸ ' + s.name + ' — ' + s.steps.length + ' steps');
    });
  });
  return structure;
}
