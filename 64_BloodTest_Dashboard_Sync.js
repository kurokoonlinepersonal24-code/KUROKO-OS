/** KUROKO OS 新着血液検査ダッシュボード同期（BTORDASH64）。 */

const BTORDASH64_CONFIG_ = Object.freeze({
  MASTER_SHEET_NAME: 'クライアントマスター',
  DASHBOARD_SPREADSHEET_NAME: 'ダッシュボード',
  DASHBOARD_SHEET_NAME: 'ALL Client Dashboard',
  ANALYSIS_SHEET_NAME: '血液検査分析',
  COUNT_RANGE: 'Q6:U7',
  COUNT_CELL: 'Q6',
  BUTTON_RANGE: 'Q8:U8',
  BUTTON_CELL: 'Q8',
  BUTTON_LABEL: '対象者を確認',
  ANALYSIS_STATUS_CELL: 'F4',
  AI_STATUS_CELL: 'N4',
  AI_CONFIRMED: '確認済',
  LOCK_WAIT_MS: 30000
});

function BTORDASH64_refreshPendingBloodTests() {
  const result = BTORDASH64_createResult_();
  const lock = LockService.getScriptLock();
  try {
    result.lockAcquired = lock.tryLock(BTORDASH64_CONFIG_.LOCK_WAIT_MS);
    if (!result.lockAcquired) {
      throw BTORDASH64_error_('BTORDASH64_LOCK_UNAVAILABLE');
    }
    result.failureStage = 'SOURCE_READ';
    const state = BTORDASH64_collectPending_();
    BTORDASH64_copyStats_(result, state);
    if (state.blockingReasonCodes.length) {
      result.status = 'BLOCKING';
      result.blockingReasonCodes = state.blockingReasonCodes.slice();
      return result;
    }

    result.failureStage = 'DASHBOARD_PREFLIGHT';
    const dashboard = BTORDASH64_requireDashboard_();
    result.dashboardResolved = true;
    const countRange = BTORDASH64_requireMergedRange_(
      dashboard, BTORDASH64_CONFIG_.COUNT_RANGE);
    const buttonRange = BTORDASH64_requireMergedRange_(
      dashboard, BTORDASH64_CONFIG_.BUTTON_RANGE);
    if (!countRange.canEdit() || !buttonRange.canEdit()) {
      throw BTORDASH64_error_('BTORDASH64_DASHBOARD_NOT_EDITABLE');
    }

    const countCell = dashboard.getRange(BTORDASH64_CONFIG_.COUNT_CELL);
    const buttonCell = dashboard.getRange(BTORDASH64_CONFIG_.BUTTON_CELL);
    const snapshot = {
      countValue: countCell.getValue(),
      buttonValue: buttonCell.getValue(),
      buttonValidation: buttonRange.getDataValidations()
    };
    result.failureStage = 'DASHBOARD_WRITE';
    result.writeAttempted = true;
    try {
      countCell.setValue(state.pending.length + '件');
      buttonRange.clearDataValidations();
      buttonCell.setValue(BTORDASH64_CONFIG_.BUTTON_LABEL);
      SpreadsheetApp.flush();
      result.failureStage = 'DASHBOARD_VERIFY';
      result.countVerificationPassed =
        BTORDASH64_text_(countCell.getDisplayValue()) ===
        state.pending.length + '件';
      result.buttonLabelVerified =
        BTORDASH64_text_(buttonCell.getDisplayValue()) ===
        BTORDASH64_CONFIG_.BUTTON_LABEL;
      if (!result.countVerificationPassed || !result.buttonLabelVerified) {
        throw BTORDASH64_error_('BTORDASH64_DASHBOARD_VERIFY_FAILED');
      }
    } catch (writeError) {
      countCell.setValue(snapshot.countValue);
      buttonCell.setValue(snapshot.buttonValue);
      buttonRange.setDataValidations(snapshot.buttonValidation);
      SpreadsheetApp.flush();
      throw writeError;
    }
    result.status = 'APPLIED';
    result.failureStage = 'COMPLETED';
    return result;
  } catch (error) {
    result.status = 'BLOCKING';
    result.blockingReasonCodes.push(BTORDASH64_errorCode_(error));
    return result;
  } finally {
    if (lock.hasLock()) lock.releaseLock();
    console.log('BTORDASH64_SUMMARY\n' + JSON.stringify(result));
  }
}

function BTORDASH64_setupDashboardPanel() {
  return BTORDASH64_refreshPendingBloodTests();
}

function BTORDASH64_showPendingBloodTests() {
  const state = BTORDASH64_collectPending_();
  if (state.blockingReasonCodes.length) {
    throw BTORDASH64_error_('BTORDASH64_SIDEBAR_SOURCE_INCOMPLETE');
  }
  const rows = state.pending.map(function(item) {
    const name = BTORDASH64_escapeHtml_(item.name);
    const url = BTORDASH64_escapeHtml_(item.url);
    return '<li><a href="' + url + '" target="_blank" ' +
      'rel="noopener noreferrer"><span>' + name + '</span>' +
      '<strong>日報を開く</strong></a></li>';
  }).join('');
  const body = rows
    ? '<h2>新着血液検査データ：' + state.pending.length + '件</h2><ul>' +
      rows + '</ul>'
    : '<h2>新着血液検査データ：0件</h2>' +
      '<p>現在、未確認の血液検査はありません</p>';
  const html = '<!doctype html><html><head><base target="_blank">' +
    '<style>body{font-family:Arial,sans-serif;padding:16px;color:#222}' +
    'h2{font-size:17px;margin:0 0 16px}ul{list-style:none;padding:0;margin:0}' +
    'li{border-bottom:1px solid #ddd}a{display:flex;justify-content:space-between;' +
    'gap:12px;padding:11px 2px;color:#222;text-decoration:none}' +
    'a:hover{background:#f5f7fa}strong{color:#1967d2;white-space:nowrap}' +
    '</style></head><body>' + body + '</body></html>';
  SpreadsheetApp.getUi().showSidebar(
    HtmlService.createHtmlOutput(html).setTitle('新着血液検査データ'));
}

function BTORDASH64_collectPending_() {
  const masterSpreadsheet = openSavedMasterSpreadsheet_();
  const master = masterSpreadsheet.getSheetByName(
    BTORDASH64_CONFIG_.MASTER_SHEET_NAME);
  if (!master) throw BTORDASH64_error_('BTORDASH64_MASTER_SHEET_NOT_FOUND');
  const lastRow = master.getLastRow();
  const count = Math.max(0, lastRow - 1);
  const names = count ? master.getRange(2, 6, count, 1).getDisplayValues() : [];
  const urls = count ? master.getRange(2, 18, count, 1).getDisplayValues() : [];
  const pending = [];
  const seen = {};
  const errors = [];
  let validSupportDailyCount = 0;
  let skippedCount = 0;
  for (let index = 0; index < count; index += 1) {
    const name = BTORDASH64_text_(names[index][0]);
    const rawUrl = BTORDASH64_text_(urls[index][0]);
    if (!name || !rawUrl) {
      skippedCount += 1;
      continue;
    }
    const parsed = BTORDASH64_parseSpreadsheetUrl_(rawUrl);
    if (!parsed) {
      errors.push('BTORDASH64_SUPPORT_URL_INVALID');
      continue;
    }
    if (seen[parsed.id]) {
      skippedCount += 1;
      continue;
    }
    seen[parsed.id] = true;
    try {
      const support = SpreadsheetApp.openById(parsed.id);
      const analysis = support.getSheetByName(
        BTORDASH64_CONFIG_.ANALYSIS_SHEET_NAME);
      if (!analysis) {
        errors.push('BTORDASH64_ANALYSIS_SHEET_NOT_FOUND');
        continue;
      }
      validSupportDailyCount += 1;
      const status = BTORDASH64_text_(analysis.getRange(
        BTORDASH64_CONFIG_.ANALYSIS_STATUS_CELL).getDisplayValue());
      const aiStatus = BTORDASH64_text_(analysis.getRange(
        BTORDASH64_CONFIG_.AI_STATUS_CELL).getDisplayValue());
      if (BTORDASH64_isPending_(status, aiStatus)) {
        pending.push({ name: name, url: parsed.url });
      }
    } catch (error) {
      errors.push('BTORDASH64_SUPPORT_DAILY_READ_FAILED');
    }
  }
  return {
    masterSpreadsheet: masterSpreadsheet,
    masterResolved: true,
    masterRowCount: count,
    validSupportDailyCount: validSupportDailyCount,
    pending: pending,
    skippedCount: skippedCount,
    blockingReasonCodes: BTORDASH64_unique_(errors)
  };
}

function BTORDASH64_requireDashboard_() {
  const files = DriveApp.getFilesByName(
    BTORDASH64_CONFIG_.DASHBOARD_SPREADSHEET_NAME);
  const spreadsheetIds = [];
  while (files.hasNext()) {
    const file = files.next();
    if (file.getMimeType() === MimeType.GOOGLE_SHEETS) {
      spreadsheetIds.push(file.getId());
    }
  }
  if (!spreadsheetIds.length) {
    throw BTORDASH64_error_('BTORDASH64_DASHBOARD_SPREADSHEET_NOT_FOUND');
  }
  if (spreadsheetIds.length !== 1) {
    throw BTORDASH64_error_('BTORDASH64_DASHBOARD_SPREADSHEET_NOT_UNIQUE');
  }
  const spreadsheet = SpreadsheetApp.openById(spreadsheetIds[0]);
  const sheet = spreadsheet.getSheetByName(
    BTORDASH64_CONFIG_.DASHBOARD_SHEET_NAME);
  if (!sheet) throw BTORDASH64_error_('BTORDASH64_DASHBOARD_NOT_FOUND');
  return sheet;
}

function BTORDASH64_requireMergedRange_(sheet, a1) {
  const merged = sheet.getRange(a1).getMergedRanges();
  if (merged.length !== 1 || merged[0].getA1Notation() !== a1) {
    throw BTORDASH64_error_('BTORDASH64_DASHBOARD_MERGE_INVALID');
  }
  return merged[0];
}

function BTORDASH64_parseSpreadsheetUrl_(value) {
  const text = BTORDASH64_text_(value);
  const match = text.match(
    /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:\/|\?|#|$)/);
  if (!match) return null;
  return { id: match[1], url: text };
}

function BTORDASH64_isPending_(analysisStatus, aiStatus) {
  return BTORDASH64_text_(analysisStatus) !== '' &&
    BTORDASH64_text_(aiStatus) !== BTORDASH64_CONFIG_.AI_CONFIRMED;
}

function BTORDASH64_escapeHtml_(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function(char) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
      "'": '&#39;' })[char];
  });
}

function BTORDASH64_unique_(values) {
  return values.filter(function(value, index, all) {
    return all.indexOf(value) === index;
  });
}

function BTORDASH64_copyStats_(result, state) {
  result.masterResolved = state.masterResolved;
  result.masterRowCount = state.masterRowCount;
  result.validSupportDailyCount = state.validSupportDailyCount;
  result.pendingCount = state.pending.length;
  result.skippedCount = state.skippedCount;
}

function BTORDASH64_createResult_() {
  return {
    status: 'BLOCKING', lockAcquired: false, masterResolved: false,
    dashboardResolved: false, masterRowCount: 0, validSupportDailyCount: 0,
    pendingCount: 0, skippedCount: 0, writeAttempted: false,
    countVerificationPassed: false, buttonLabelVerified: false,
    failureStage: null, blockingReasonCodes: []
  };
}

function BTORDASH64_error_(code) {
  const error = new Error(code);
  error.btorDash64Code = code;
  return error;
}

function BTORDASH64_errorCode_(error) {
  return error && error.btorDash64Code
    ? error.btorDash64Code : 'BTORDASH64_UNEXPECTED_ERROR';
}

function BTORDASH64_text_(value) {
  return String(value == null ? '' : value).normalize('NFC').trim();
}
