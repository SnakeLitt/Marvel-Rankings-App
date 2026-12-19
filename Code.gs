/**
 * Marvel Film Rankings — JSON API Backend for GitHub Pages PWA
 * Sheet ID: 1qLXOFJFQ3Jl2GKK6lbaKo50OF6CO80_Qwm-IZOuj8lw
 *
 * Safe to place alongside existing RTScores.gs and syncColors().
 * All config and helpers are scoped/prefixed with MARVEL_API_ to avoid collisions.
 * Does NOT modify Final Ranks!A2, Top 5, RT Scores, Films, or RTScores.gs.
 *
 * Deploy as:
 *   - Execute as: Me
 *   - Who has access: Anyone
 * (Writes are protected by RATER_PINS below.)
 */

const MARVEL_API_CONFIG = Object.freeze({
  SHEET_ID: '1qLXOFJFQ3Jl2GKK6lbaKo50OF6CO80_Qwm-IZOuj8lw',

  TABS: Object.freeze({
    RANKS: 'Ranks',
    FINAL_RANKS: 'Final Ranks',
    FILMS: 'Films',
    TOP_5: 'Top 5'
  }),

  // First data row in the Ranks tab
  RANKS_START_ROW: 4,

  // Rater column positions in Ranks (1-indexed: B=2, C=3, D=4, E=5)
  RATER_COLUMNS: Object.freeze({
    Trevor: 2,
    Nicholas: 3,
    Jake: 4,
    Lane: 5
  }),

  /**
   * EDIT THESE 4-DIGIT PINS before deploying!
   * Each friend enters their Name + PIN once on their phone (saved in localStorage).
   */
  RATER_PINS: Object.freeze({
    Trevor: '1111',
    Nicholas: '2222',
    Jake: '3333',
    Lane: '4444'
  }),

  // Optional admin override: allows ADMIN_RATER to edit any column with their own PIN.
  ADMIN_RATER: 'Jake',
  ADMIN_CAN_EDIT_ALL: true,

  /**
   * Optional free push notifications via ntfy.sh (zero inbox clutter).
   * To enable: pick a secret topic name (e.g. 'marvel-ranks-84x9k'), paste it below,
   * and subscribe in the free ntfy app. Leave blank ('') to keep disabled.
   */
  NTFY_TOPIC: '',
  NTFY_SERVER: 'https://ntfy.sh'
});

/**
 * GET endpoint: returns live JSON payload { ok, top5, rankings, raters, updatedAt }.
 */
function doGet(e) {
  try {
    const payload = marvelApiBuildRankingsPayload_();
    return marvelApiJsonResponse_(payload);
  } catch (err) {
    return marvelApiJsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

/**
 * POST endpoint: accepts text/plain JSON body (avoids CORS preflight in Apps Script).
 * Body shape: { action: "updateScore", filmTitle, rater, editorName, pin, newValue }
 * Note: editorName is optional (defaults to rater). If ADMIN_CAN_EDIT_ALL is true,
 * ADMIN_RATER can pass their own PIN + editorName to update any rater's column.
 */
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);

    if (body.action !== 'updateScore') {
      return marvelApiJsonResponse_({ ok: false, error: 'Unsupported action: ' + String(body.action || '') });
    }

    const filmTitle = String(body.filmTitle || '').trim();
    const targetRater = String(body.rater || '').trim();
    const editorName = String(body.editorName || targetRater).trim();
    const pin = String(body.pin || '').trim();
    const rawNewValue = body.newValue;

    if (!filmTitle) {
      return marvelApiJsonResponse_({ ok: false, error: 'Film title is required.' });
    }

    const colNumber = MARVEL_API_CONFIG.RATER_COLUMNS[targetRater];
    if (!colNumber) {
      return marvelApiJsonResponse_({ ok: false, error: 'Unknown rater: ' + targetRater });
    }

    // Validate PIN (own column OR admin override)
    const isAdminEditing = MARVEL_API_CONFIG.ADMIN_CAN_EDIT_ALL &&
      editorName === MARVEL_API_CONFIG.ADMIN_RATER &&
      pin &&
      pin === String(MARVEL_API_CONFIG.RATER_PINS[MARVEL_API_CONFIG.ADMIN_RATER] || '');

    const isOwnerEditing = editorName === targetRater &&
      pin &&
      pin === String(MARVEL_API_CONFIG.RATER_PINS[targetRater] || '');

    if (!isOwnerEditing && !isAdminEditing) {
      return marvelApiJsonResponse_({ ok: false, error: 'Invalid PIN for ' + editorName + '.' });
    }

    // Validate score: blank clears cell cleanly (never writes "N/A")
    let normalizedValue = '';
    const isClear = rawNewValue === '' || rawNewValue === null || rawNewValue === undefined ||
      String(rawNewValue).trim() === '';

    if (!isClear) {
      const parsed = Number(String(rawNewValue).trim());
      if (!isFinite(parsed) || parsed < 0 || parsed > 10) {
        return marvelApiJsonResponse_({ ok: false, error: 'Score must be between 0 and 10, or blank to clear.' });
      }
      normalizedValue = Math.round(parsed * 100) / 100;
    }

    const targetKey = marvelApiNormTitle_(filmTitle);
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);

    let oldScore = null;
    let canonicalTitle = filmTitle;

    try {
      const ss = SpreadsheetApp.openById(MARVEL_API_CONFIG.SHEET_ID);
      const ranksSheet = ss.getSheetByName(MARVEL_API_CONFIG.TABS.RANKS);
      if (!ranksSheet) {
        return marvelApiJsonResponse_({ ok: false, error: 'Ranks tab not found.' });
      }

      const lastRow = ranksSheet.getLastRow();
      if (lastRow < MARVEL_API_CONFIG.RANKS_START_ROW) {
        return marvelApiJsonResponse_({ ok: false, error: 'No films found in Ranks tab.' });
      }

      const numRows = lastRow - MARVEL_API_CONFIG.RANKS_START_ROW + 1;
      const titles = ranksSheet.getRange(MARVEL_API_CONFIG.RANKS_START_ROW, 1, numRows, 1).getValues();

      let foundRow = -1;
      for (let i = 0; i < titles.length; i++) {
        const candidate = String(titles[i][0] || '');
        if (marvelApiNormTitle_(candidate) === targetKey) {
          foundRow = MARVEL_API_CONFIG.RANKS_START_ROW + i;
          canonicalTitle = candidate.trim();
          break;
        }
      }

      if (foundRow === -1) {
        return marvelApiJsonResponse_({ ok: false, error: 'Film not found in Ranks tab: ' + filmTitle });
      }

      const cell = ranksSheet.getRange(foundRow, colNumber);
      oldScore = marvelApiParseNullableScore_(cell.getValue());
      cell.setValue(normalizedValue);
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }

    const newScore = normalizedValue === '' ? null : normalizedValue;
    const oldLabel = oldScore === null ? 'Blank' : oldScore.toFixed(2);
    const newLabel = newScore === null ? 'Blank' : newScore.toFixed(2);

    if (oldScore !== newScore) {
      marvelApiSendNtfy_(canonicalTitle, targetRater, oldLabel, newLabel, editorName);
    }

    return marvelApiJsonResponse_({
      ok: true,
      filmTitle: canonicalTitle,
      rater: targetRater,
      oldScore: oldScore,
      newScore: newScore,
      message: canonicalTitle + ': ' + targetRater + ' changed from ' + oldLabel + ' → ' + newLabel
    });
  } catch (err) {
    return marvelApiJsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

/* ============================================================================
 * Internal Scoped Helpers
 * ============================================================================ */

function marvelApiBuildRankingsPayload_() {
  const ss = SpreadsheetApp.openById(MARVEL_API_CONFIG.SHEET_ID);
  const raterNames = Object.keys(MARVEL_API_CONFIG.RATER_COLUMNS);

  // 1. Films tab: A = "Marvel Flims" (63 titles), B = "Images" (TMDB poster URLs)
  const filmsSheet = ss.getSheetByName(MARVEL_API_CONFIG.TABS.FILMS);
  const posterByKey = {};
  const categoryByColorFallback = {};
  if (filmsSheet && filmsSheet.getLastRow() >= 2) {
    const filmRange = filmsSheet.getRange(2, 1, filmsSheet.getLastRow() - 1, 2);
    const filmValues = filmRange.getValues();
    const filmColors = filmRange.getBackgrounds();
    for (let i = 0; i < filmValues.length; i++) {
      const key = marvelApiNormTitle_(filmValues[i][0]);
      if (!key) continue;
      const url = String(filmValues[i][1] || '').trim();
      if (url) posterByKey[key] = url;
      const hex = String(filmColors[i][0] || '').toLowerCase();
      if (hex && hex !== '#ffffff') {
        categoryByColorFallback[key] = marvelApiInferTypeFromHex_(hex);
      }
    }
  }

  // 2. Ranks tab: A = Film Title, B..E = raters, F/G = Rating / Film Category
  const ranksSheet = ss.getSheetByName(MARVEL_API_CONFIG.TABS.RANKS);
  const ranksByKey = {};
  if (ranksSheet && ranksSheet.getLastRow() >= MARVEL_API_CONFIG.RANKS_START_ROW) {
    const numRows = ranksSheet.getLastRow() - MARVEL_API_CONFIG.RANKS_START_ROW + 1;
    const rankValues = ranksSheet.getRange(MARVEL_API_CONFIG.RANKS_START_ROW, 1, numRows, 7).getValues();
    const metaCols = marvelApiDetectMetaColumns_(ranksSheet);

    for (let i = 0; i < rankValues.length; i++) {
      const row = rankValues[i];
      const key = marvelApiNormTitle_(row[0]);
      if (!key) continue;

      const scores = {};
      for (let r = 0; r < raterNames.length; r++) {
        const name = raterNames[r];
        scores[name] = marvelApiParseNullableScore_(row[MARVEL_API_CONFIG.RATER_COLUMNS[name] - 1]);
      }

      const rawCat = metaCols.categoryIdx >= 0 ? String(row[metaCols.categoryIdx] || '').trim() : '';
      const rawRating = metaCols.ratingIdx >= 0 ? marvelApiParseNullableScore_(row[metaCols.ratingIdx]) : null;

      ranksByKey[key] = {
        scores: scores,
        groupScoreFromRanks: rawRating,
        category: marvelApiNormalizeCategory_(rawCat || categoryByColorFallback[key] || '')
      };
    }
  }

  // 3. Final Ranks tab: A = Movie, B = Score, C = RT Critic, D = RT Audience
  const finalSheet = ss.getSheetByName(MARVEL_API_CONFIG.TABS.FINAL_RANKS);
  const rankings = [];
  const byKey = {};

  if (finalSheet && finalSheet.getLastRow() >= 2) {
    const finalValues = finalSheet.getRange(2, 1, finalSheet.getLastRow() - 1, 4).getValues();
    for (let i = 0; i < finalValues.length; i++) {
      const rawTitle = String(finalValues[i][0] || '');
      const key = marvelApiNormTitle_(rawTitle);
      if (!key) continue;

      const score = marvelApiParseNullableScore_(finalValues[i][1]);
      const rtCritic = marvelApiParseNullableScore_(finalValues[i][2]);
      const rtAudience = marvelApiParseNullableScore_(finalValues[i][3]);
      const rankEntry = ranksByKey[key] || null;

      const item = {
        rank: rankings.length + 1,
        title: rawTitle.trim(),
        key: key,
        score: score !== null ? score : (rankEntry ? rankEntry.groupScoreFromRanks : null),
        rtCritic: rtCritic,
        rtAudience: rtAudience,
        category: rankEntry ? rankEntry.category : marvelApiNormalizeCategory_(categoryByColorFallback[key] || ''),
        posterUrl: posterByKey[key] || '',
        scores: rankEntry ? rankEntry.scores : { Trevor: null, Nicholas: null, Jake: null, Lane: null }
      };

      rankings.push(item);
      byKey[key] = item;
    }
  }

  // 4. Top 5 tab (driven by 'Final Ranks'!A2:B6)
  const top5Sheet = ss.getSheetByName(MARVEL_API_CONFIG.TABS.TOP_5);
  const top5 = [];
  if (top5Sheet && top5Sheet.getLastRow() >= 2) {
    const topRows = Math.min(5, top5Sheet.getLastRow() - 1);
    const topValues = top5Sheet.getRange(2, 1, topRows, 2).getValues();
    for (let i = 0; i < topValues.length; i++) {
      const rawTitle = String(topValues[i][0] || '');
      const key = marvelApiNormTitle_(rawTitle);
      if (!key) continue;
      const matched = byKey[key] || null;
      top5.push({
        rank: i + 1,
        title: matched ? matched.title : rawTitle.trim(),
        key: key,
        score: marvelApiParseNullableScore_(topValues[i][1]),
        posterUrl: matched ? matched.posterUrl : (posterByKey[key] || ''),
        category: matched ? matched.category : marvelApiNormalizeCategory_(categoryByColorFallback[key] || '')
      });
    }
  }

  return {
    ok: true,
    raters: raterNames,
    adminRater: MARVEL_API_CONFIG.ADMIN_CAN_EDIT_ALL ? MARVEL_API_CONFIG.ADMIN_RATER : null,
    top5: top5,
    rankings: rankings,
    updatedAt: new Date().toISOString()
  };
}

function marvelApiJsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function marvelApiNormTitle_(str) {
  return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function marvelApiParseNullableScore_(val) {
  if (val === '' || val === null || val === undefined) return null;
  if (typeof val === 'number' && isFinite(val)) return val;
  const s = String(val).trim();
  if (!s || s.toUpperCase() === 'N/A' || s === '-' || s === '—') return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}

function marvelApiDetectMetaColumns_(ranksSheet) {
  let categoryIdx = -1;
  let ratingIdx = -1;
  try {
    const headerRows = ranksSheet.getRange(1, 1, 3, 7).getValues();
    for (let r = 0; r < headerRows.length; r++) {
      for (let c = 5; c < 7; c++) {
        const h = String(headerRows[r][c] || '').trim().toLowerCase();
        if (h.indexOf('category') !== -1 || h.indexOf('type') !== -1) {
          categoryIdx = c;
        } else if (h.indexOf('rating') !== -1 || h.indexOf('avg') !== -1 || h.indexOf('score') !== -1) {
          ratingIdx = c;
        }
      }
    }
  } catch (e) {
    // ignore
  }
  return { categoryIdx: categoryIdx, ratingIdx: ratingIdx };
}

function marvelApiNormalizeCategory_(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return 'Movie';
  if (s.indexOf('special') !== -1 || s.indexOf('presentation') !== -1) return 'Special';
  if (s.indexOf('tv') !== -1 || s.indexOf('show') !== -1 || s.indexOf('series') !== -1) return 'TV Show';
  return 'Movie';
}

function marvelApiInferTypeFromHex_(hex) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return 'Movie';
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  if (r > 180 && g > 140 && b < 110) return 'Special';
  if (Math.abs(r - g) < 25 && Math.abs(g - b) < 25 && r > 90 && r < 235) return 'TV Show';
  return 'Movie';
}

function marvelApiSendNtfy_(filmTitle, rater, oldLabel, newLabel, editorName) {
  const topic = String(MARVEL_API_CONFIG.NTFY_TOPIC || '').trim();
  if (!topic || topic === 'YOUR_SECRET_TOPIC_HERE') return;
  try {
    const url = MARVEL_API_CONFIG.NTFY_SERVER.replace(/\/+$/, '') + '/' + encodeURIComponent(topic);
    const body = filmTitle + ': ' + rater + ' changed from ' + oldLabel + ' → ' + newLabel +
      (editorName && editorName !== rater ? ' (by ' + editorName + ')' : '');
    UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'text/plain; charset=utf-8',
      headers: {
        'Title': 'Marvel Rankings Updated',
        'Tags': 'clapper,green_circle'
      },
      payload: body,
      muteHttpExceptions: true
    });
  } catch (err) {
    Logger.log('ntfy alert skipped: ' + err.message);
  }
}
