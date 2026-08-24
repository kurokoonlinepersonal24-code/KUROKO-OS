/**
 * KUROKO OS 血液検査「再分析開始」処理（BTORREANALYSIS）。
 *
 * サポート日報のインストール型編集トリガー専用。
 * イベント元日報の値を共通判定へ戻し、59番の内部転送部品で
 * 同じ日報へ再反映する。最新Form回答は処理対象の解決に使用しない。
 *
 * NOTE: Spreadsheetをコピーしてもインストール型トリガーは継承されない。
 * 本番全クライアントへの展開と入会処理への組込みは別工程とする。
 */

const BTORREANALYSIS_CONFIG_ = Object.freeze({
  HANDLER_FUNCTION: 'BTORREANALYSIS_handleSupportDailyEdit',
  ANALYSIS_SHEET_NAME: '血液検査分析',
  STATUS_EDIT_RANGE: 'F4:F5',
  STATUS_CELL: 'F4',
  STATUS_REANALYSIS: '再分析開始',
  STATUS_REFLECTED: '反映',
  STATUS_ERROR: 'エラー',
  AI_STATUS_EDIT_RANGE: 'N4:N5',
  AI_STATUS_CONFIRMED: '確認済',
  VALUE_COLUMN: 3,
  OCR_SHEET_NAME: 'OCR貼り付け',
  LOCK_WAIT_MS: 30000
});

/**
 * サポート日報用インストール型編集トリガーの入口。
 * @param {GoogleAppsScript.Events.SheetsOnEdit} e 編集イベント
 * @return {Object|undefined} 対象編集時だけ安全サマリーを返す
 */
function BTORREANALYSIS_handleSupportDailyEdit(e) {
  if (BTORREANALYSIS_isDashboardConfirmationEdit_(e)) {
    try {
      if (typeof BTORDASH64_refreshPendingBloodTests !== 'function') {
        throw new Error('BTORDASH64_REFRESH_UNAVAILABLE');
      }
      const dashboardResult = BTORDASH64_refreshPendingBloodTests();
      if (!dashboardResult || dashboardResult.status !== 'APPLIED') {
        console.error('BTORDASH64_CONFIRMATION_SYNC_WARNING');
      }
    } catch (dashboardSyncError) {
      console.error('BTORDASH64_CONFIRMATION_SYNC_WARNING');
    }
    return;
  }
  if (typeof BTORAI63_isAnalysisCompleteEdit_ === 'function' &&
      BTORAI63_isAnalysisCompleteEdit_(e)) {
    return BTORAI63_handleAnalysisCompletedEdit_(e);
  }
  if (!BTORREANALYSIS_isTargetEdit_(e)) return;

  const result = BTORREANALYSIS_createResult_();
  const lock = LockService.getScriptLock();
  let commonSnapshot = null;
  let destinationSnapshot = null;
  let commonWriteStarted = false;
  let destinationWriteStarted = false;
  let targetVerified = false;

  try {
    result.lockAcquired = lock.tryLock(BTORREANALYSIS_CONFIG_.LOCK_WAIT_MS);
    if (!result.lockAcquired) {
      throw BTORREANALYSIS_error_('BTORREANALYSIS_LOCK_UNAVAILABLE');
    }
    BTORREANALYSIS_requireHelpers_();

    const eventSpreadsheet = e.source;
    const analysisSheet = BTORPROD_requireUniqueSheet_(
      eventSpreadsheet, BTORREANALYSIS_CONFIG_.ANALYSIS_SHEET_NAME,
      'BTORREANALYSIS_ANALYSIS_SHEET_NOT_UNIQUE');
    BTORREANALYSIS_requireStatusAnchor_(analysisSheet);

    const clientId = BTORREANALYSIS_readEventClientId_(eventSpreadsheet);
    const registeredClient = BTORPROD_resolveClient_(clientId);
    if (String(registeredClient.supportDailyId) !==
        String(eventSpreadsheet.getId())) {
      throw BTORREANALYSIS_error_('BTORREANALYSIS_EVENT_SOURCE_MISMATCH');
    }
    BTORPROD_verifySupportDailyIdentity_(eventSpreadsheet, clientId);
    targetVerified = true;
    result.targetVerified = true;

    const commonSpreadsheet = BTORPROD_openJudgmentSpreadsheet_();
    const easyInputSheet = BTORPROD_requireUniqueSheet_(
      commonSpreadsheet, BTORPROD_CONFIG_.SOURCE_SHEET_NAME,
      'BTORREANALYSIS_SOURCE_SHEET_NOT_UNIQUE');
    const sourceContract = BTORPROD_readSource_(easyInputSheet);
    const currentDestination = BTORPROD_readDestination_(
      analysisSheet, sourceContract);
    const pairs = BTORREANALYSIS_buildPairs_(
      analysisSheet, currentDestination);
    result.inputItemCount = pairs.length;

    const ocrSheet = BTORPROD_requireUniqueSheet_(
      commonSpreadsheet, BTORREANALYSIS_CONFIG_.OCR_SHEET_NAME,
      'BTORREANALYSIS_OCR_SHEET_NOT_UNIQUE');
    const rowCount = BTORINPUT60_CONFIG_.OCR_END_ROW -
      BTORINPUT60_CONFIG_.OCR_START_ROW + 1;
    const inputRange = ocrSheet.getRange(
      BTORINPUT60_CONFIG_.OCR_START_ROW, 1, rowCount, 2);
    const formulaRange = ocrSheet.getRange(
      BTORINPUT60_CONFIG_.OCR_START_ROW, 3, rowCount, 1);
    BTORINPUT60_preflightWriteRange_(inputRange, formulaRange);

    commonSnapshot = {
      inputRange: inputRange,
      values: inputRange.getValues(),
      formulaRange: formulaRange,
      formulas: formulaRange.getFormulas()
    };
    const expectedOcrValues = BTORINPUT60_buildOutputMatrix_(
      pairs, rowCount);

    commonWriteStarted = true;
    inputRange.clearContent();
    inputRange.setValues(expectedOcrValues);
    SpreadsheetApp.flush();
    if (!BTORINPUT60_matrixEqual_(inputRange.getValues(), expectedOcrValues) ||
        !BTORINPUT60_matrixEqual_(
          formulaRange.getFormulas(), commonSnapshot.formulas)) {
      throw BTORREANALYSIS_error_('BTORREANALYSIS_OCR_VERIFY_FAILED');
    }
    result.ocrInputUpdated = true;

    const recalculatedSource = BTORPROD_readSource_(easyInputSheet);
    const destination = BTORPROD_readDestination_(
      analysisSheet, recalculatedSource);
    result.sourceItemCount = recalculatedSource.rows.length;
    result.matchedItemCount = destination.matchedRows.length;
    BTORPROD_preflight_(recalculatedSource, destination, analysisSheet);
    result.preflightPassed = true;

    destinationSnapshot = BTORPROD_snapshot_(analysisSheet, destination);
    destinationWriteStarted = true;
    BTORPROD_writeTransfer_(analysisSheet, recalculatedSource, destination);
    SpreadsheetApp.flush();

    const verification = BTORPROD_verifyTransfer_(
      analysisSheet, recalculatedSource, destination, destinationSnapshot);
    result.valueVerificationPassed = verification.valuesMatched &&
      verification.keysUnchanged && verification.nonTargetsUnchanged;
    result.colorVerificationPassed = verification.colorsMatched;
    if (!result.valueVerificationPassed || !result.colorVerificationPassed) {
      throw BTORREANALYSIS_error_(
        'BTORREANALYSIS_DESTINATION_VERIFY_FAILED');
    }

    BTORREANALYSIS_setStatus_(
      analysisSheet, BTORREANALYSIS_CONFIG_.STATUS_REFLECTED);
    result.statusUpdated = true;
    result.transferredItemCount = recalculatedSource.rows.length;
    result.rollbackStatus = 'NOT_REQUIRED';
    result.status = 'APPLIED';
  } catch (error) {
    BTORREANALYSIS_addReason_(result, BTORREANALYSIS_errorCode_(error));
    let rollbackFailed = false;

    if (destinationWriteStarted && destinationSnapshot) {
      try {
        BTORPROD_rollback_(destinationSnapshot);
      } catch (destinationRollbackError) {
        rollbackFailed = true;
        BTORREANALYSIS_addReason_(
          result, 'BTORREANALYSIS_DESTINATION_ROLLBACK_FAILED');
      }
    }
    if (commonWriteStarted && commonSnapshot) {
      try {
        BTORREANALYSIS_restoreCommonInput_(commonSnapshot);
      } catch (commonRollbackError) {
        rollbackFailed = true;
        BTORREANALYSIS_addReason_(
          result, 'BTORREANALYSIS_COMMON_ROLLBACK_FAILED');
      }
    }

    result.rollbackStatus = rollbackFailed ? 'FAILED' :
      (destinationWriteStarted || commonWriteStarted ? 'ROLLED_BACK' :
        'NOT_REQUIRED');
    result.status = rollbackFailed ? 'PARTIAL_ERROR' : 'BLOCKING';

    if (targetVerified) {
      try {
        BTORREANALYSIS_setStatus_(
          e.range.getSheet(), BTORREANALYSIS_CONFIG_.STATUS_ERROR);
        result.errorStatusUpdated = true;
      } catch (statusError) {
        result.errorStatusUpdated = false;
        BTORREANALYSIS_addReason_(
          result, 'BTORREANALYSIS_ERROR_STATUS_UPDATE_FAILED');
      }
    }
  } finally {
    if (result.lockAcquired) lock.releaseLock();
    BTORREANALYSIS_logSafe_(result);
  }
  return result;
}

function BTORREANALYSIS_isDashboardConfirmationEdit_(e) {
  if (!e || !e.range || !e.source) return false;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== BTORREANALYSIS_CONFIG_.ANALYSIS_SHEET_NAME) {
    return false;
  }
  const target = sheet.getRange(BTORREANALYSIS_CONFIG_.AI_STATUS_EDIT_RANGE);
  const overlaps = e.range.getRow() <= target.getLastRow() &&
    e.range.getLastRow() >= target.getRow() &&
    e.range.getColumn() <= target.getLastColumn() &&
    e.range.getLastColumn() >= target.getColumn();
  return overlaps && String(e.value || '') ===
    BTORREANALYSIS_CONFIG_.AI_STATUS_CONFIRMED;
}

/**
 * 再分析用編集トリガーを、識別情報を出さずにREAD ONLYで棚卸しする。
 * @return {Object} 件数だけを含むprivacy-safe summary
 */
function BTORREANALYSIS_auditEditTriggersPrivacySafeReadOnly() {
  const audit = BTORREANALYSIS_collectEditTriggerAudit_();
  console.log('BTORREANALYSIS_TRIGGER_AUDIT_SUMMARY ' +
    JSON.stringify(audit.summary));
  return audit.summary;
}

/**
 * 現在の有効日報に一致しない再分析用編集トリガーを、安全条件成立時だけ1件削除する。
 * @return {Object} 識別情報を含まない削除・再監査summary
 */
function BTORREANALYSIS_deleteOrphanEditTriggers() {
  const result = {
    status: 'CHECKING', deleteAttempted: false, deletedTriggerCount: 0,
    before: null, after: null, blockingReasonCodes: []
  };
  try {
    const beforeAudit = BTORREANALYSIS_collectEditTriggerAudit_();
    result.before = beforeAudit.summary;
    if (beforeAudit.summary.reanalysisTriggerCount !== 2 ||
        beforeAudit.summary.activeMatchedTriggerCount !== 1 ||
        beforeAudit.summary.orphanTriggerCount !== 1 ||
        beforeAudit.summary.duplicateActiveTriggerCount !== 0 ||
        beforeAudit.orphanTriggers.length !== 1) {
      throw BTORREANALYSIS_error_(
        'BTORREANALYSIS_ORPHAN_DELETE_PREFLIGHT_FAILED');
    }

    result.deleteAttempted = true;
    ScriptApp.deleteTrigger(beforeAudit.orphanTriggers[0]);
    result.deletedTriggerCount = 1;

    const afterAudit = BTORREANALYSIS_collectEditTriggerAudit_();
    result.after = afterAudit.summary;
    if (afterAudit.summary.reanalysisTriggerCount !== 1 ||
        afterAudit.summary.activeMatchedTriggerCount !== 1 ||
        afterAudit.summary.orphanTriggerCount !== 0 ||
        afterAudit.summary.duplicateActiveTriggerCount !== 0) {
      throw BTORREANALYSIS_error_(
        'BTORREANALYSIS_ORPHAN_DELETE_POST_VERIFY_FAILED');
    }
    result.status = 'COMPLETED';
  } catch (error) {
    result.status = 'BLOCKING';
    result.blockingReasonCodes.push(BTORREANALYSIS_errorCode_(error));
  }
  console.log('BTORREANALYSIS_TRIGGER_DELETE_SUMMARY ' + JSON.stringify(result));
  return result;
}

function BTORREANALYSIS_collectEditTriggerAudit_() {
  if (typeof BTORPROD_CONFIG_ === 'undefined' ||
      typeof BTORPROD_extractSpreadsheetId_ !== 'function') {
    throw BTORREANALYSIS_error_('BTORREANALYSIS_HELPER_UNAVAILABLE');
  }

  const masterSpreadsheetId = String(PropertiesService.getScriptProperties()
    .getProperty(BTORPROD_CONFIG_.MASTER_SPREADSHEET_ID_PROPERTY) || '').trim();
  if (!masterSpreadsheetId) {
    throw BTORREANALYSIS_error_('BTORREANALYSIS_MASTER_ID_UNAVAILABLE');
  }
  const masterSpreadsheet = SpreadsheetApp.openById(masterSpreadsheetId);
  const masterSheet = masterSpreadsheet.getSheetByName(
    BTORPROD_CONFIG_.MASTER_SHEET_NAME);
  if (!masterSheet) {
    throw BTORREANALYSIS_error_('BTORREANALYSIS_MASTER_SHEET_UNAVAILABLE');
  }

  const activeSupportIds = {};
  const lastRow = masterSheet.getLastRow();
  if (lastRow >= BTORPROD_CONFIG_.MASTER_DATA_START_ROW) {
    masterSheet.getRange(BTORPROD_CONFIG_.MASTER_DATA_START_ROW,
      BTORPROD_CONFIG_.MASTER_SUPPORT_DAILY_COLUMN,
      lastRow - BTORPROD_CONFIG_.MASTER_DATA_START_ROW + 1, 1)
      .getDisplayValues().forEach(function (row) {
        const id = BTORPROD_extractSpreadsheetId_(row[0]);
        if (id) activeSupportIds[id] = true;
      });
  }

  const triggers = ScriptApp.getProjectTriggers().filter(function (trigger) {
    return trigger.getHandlerFunction() ===
      BTORREANALYSIS_CONFIG_.HANDLER_FUNCTION;
  });
  const activeTriggerCounts = {};
  const orphanTriggers = [];
  let activeMatchedTriggerCount = 0;
  let orphanTriggerCount = 0;
  triggers.forEach(function (trigger) {
    const sourceId = String(trigger.getTriggerSourceId() || '');
    if (!sourceId || !activeSupportIds[sourceId]) {
      orphanTriggerCount += 1;
      orphanTriggers.push(trigger);
      return;
    }
    activeMatchedTriggerCount += 1;
    activeTriggerCounts[sourceId] = Number(activeTriggerCounts[sourceId] || 0) + 1;
  });
  const duplicateActiveTriggerCount = Object.keys(activeTriggerCounts)
    .reduce(function (total, sourceId) {
      return total + Math.max(activeTriggerCounts[sourceId] - 1, 0);
    }, 0);
  const summary = {
    reanalysisTriggerCount: triggers.length,
    activeMatchedTriggerCount: activeMatchedTriggerCount,
    orphanTriggerCount: orphanTriggerCount,
    duplicateActiveTriggerCount: duplicateActiveTriggerCount
  };
  return { summary: summary, orphanTriggers: orphanTriggers };
}

/**
 * 最新Form回答のClient IDから一意解決した日報1件だけに
 * 編集トリガーを設定する。全クライアント展開には使用しない。
 * @return {Object} ID・氏名を含まない安全サマリー
 */
function BTORREANALYSIS_installLatestTestSupportDailyTrigger() {
  let result;
  try {
    BTORREANALYSIS_requireHelpers_();
    const clientId = BTORPROD_readLatestClientId_();
    const client = BTORPROD_resolveClient_(clientId);
    result = BTORREANALYSIS_ensureSupportDailyEditTrigger_(
      client.supportDailyId, clientId);
  } catch (error) {
    result = BTORREANALYSIS_createTriggerResult_();
    result.status = 'BLOCKING';
    result.blockingReasonCodes.push(BTORREANALYSIS_errorCode_(error));
  }
  console.log('BTORREANALYSIS_TRIGGER_SUMMARY ' + JSON.stringify(result));
  return result;
}

/**
 * Client IDと作成済み日報IDを明示指定して、編集トリガーを冪等に保証する。
 * 入会処理から安全に再実行でき、既存トリガーは削除しない。
 * @param {string} supportSpreadsheetId サポート日報Spreadsheet ID
 * @param {string} clientId Client ID
 * @return {Object} 個人情報・各種IDを含まない安全サマリー
 */
function BTORREANALYSIS_ensureSupportDailyEditTrigger_(
  supportSpreadsheetId,
  clientId
) {
  const result = BTORREANALYSIS_createTriggerResult_();
  try {
    BTORREANALYSIS_requireHelpers_();
    const normalizedClientId = BTORPROD_text_(clientId);
    const normalizedSupportId = BTORPROD_extractSpreadsheetId_(
      supportSpreadsheetId);
    if (!normalizedClientId || !normalizedSupportId) {
      throw BTORREANALYSIS_error_('BTORREANALYSIS_TRIGGER_INPUT_INVALID');
    }
    result.inputValid = true;

    const registeredClient = BTORPROD_resolveClient_(normalizedClientId);
    if (String(registeredClient.supportDailyId) !==
        String(normalizedSupportId)) {
      throw BTORREANALYSIS_error_(
        'BTORREANALYSIS_TRIGGER_MASTER_SUPPORT_MISMATCH');
    }
    result.masterMatched = true;

    const spreadsheet = SpreadsheetApp.openById(normalizedSupportId);
    BTORPROD_verifySupportDailyIdentity_(spreadsheet, normalizedClientId);
    result.supportIdentityMatched = true;

    const matches = ScriptApp.getProjectTriggers().filter(function(trigger) {
      return trigger.getHandlerFunction() ===
          BTORREANALYSIS_CONFIG_.HANDLER_FUNCTION &&
        trigger.getEventType() === ScriptApp.EventType.ON_EDIT &&
        String(trigger.getTriggerSourceId() || '') ===
          String(normalizedSupportId);
    });
    result.existingTriggerCount = matches.length;
    if (matches.length > 1) {
      throw BTORREANALYSIS_error_(
        'BTORREANALYSIS_TRIGGER_DUPLICATE');
    }
    if (matches.length === 0) {
      ScriptApp.newTrigger(BTORREANALYSIS_CONFIG_.HANDLER_FUNCTION)
        .forSpreadsheet(spreadsheet).onEdit().create();
      result.triggerCreated = true;
    }
    result.status = result.triggerCreated ? 'CREATED' : 'ALREADY_EXISTS';
  } catch (error) {
    result.status = 'BLOCKING';
    result.blockingReasonCodes.push(BTORREANALYSIS_errorCode_(error));
  }
  return result;
}

function BTORREANALYSIS_createTriggerResult_() {
  return {
    status: 'CHECKING', inputValid: false, masterMatched: false,
    supportIdentityMatched: false, existingTriggerCount: 0,
    triggerCreated: false, blockingReasonCodes: []
  };
}

function BTORREANALYSIS_isTargetEdit_(e) {
  if (!e || !e.range || !e.source) return false;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== BTORREANALYSIS_CONFIG_.ANALYSIS_SHEET_NAME) {
    return false;
  }
  const statusRange = sheet.getRange(
    BTORREANALYSIS_CONFIG_.STATUS_EDIT_RANGE);
  const rowsOverlap = e.range.getRow() <= statusRange.getLastRow() &&
    e.range.getLastRow() >= statusRange.getRow();
  const columnsOverlap = e.range.getColumn() <= statusRange.getLastColumn() &&
    e.range.getLastColumn() >= statusRange.getColumn();
  if (!rowsOverlap || !columnsOverlap) return false;
  return String(sheet.getRange(BTORREANALYSIS_CONFIG_.STATUS_CELL)
    .getDisplayValue() || '') === BTORREANALYSIS_CONFIG_.STATUS_REANALYSIS;
}

function BTORREANALYSIS_buildPairs_(sheet, destination) {
  if (destination.matchedRows.length !== BTORPROD_CONFIG_.EXPECTED_ITEM_COUNT) {
    throw BTORREANALYSIS_error_('BTORREANALYSIS_ITEM_COUNT_MISMATCH');
  }
  const pairs = destination.matchedRows.map(function(match) {
    const rawLabel = BTORPROD_text_(match.destination.itemName);
    if (!rawLabel) {
      throw BTORREANALYSIS_error_('BTORREANALYSIS_ITEM_NAME_EMPTY');
    }
    return {
      rawLabel: rawLabel,
      value: sheet.getRange(match.destination.destinationRow,
        BTORREANALYSIS_CONFIG_.VALUE_COLUMN).getValue()
    };
  });
  const seen = {};
  pairs.forEach(function(pair) {
    const key = BTORPROD_normalizeItemName_(pair.rawLabel);
    if (Object.prototype.hasOwnProperty.call(seen, key)) {
      throw BTORREANALYSIS_error_('BTORREANALYSIS_ITEM_DUPLICATE');
    }
    seen[key] = true;
  });
  return pairs;
}

function BTORREANALYSIS_readEventClientId_(spreadsheet) {
  const dashboardSheet = BTORPROD_requireUniqueSheet_(
    spreadsheet, BTORPROD_CONFIG_.SUPPORT_DASHBOARD_SHEET_NAME,
    'BTORREANALYSIS_SUPPORT_DASHBOARD_NOT_UNIQUE');
  const clientId = BTORPROD_text_(dashboardSheet.getRange(
    BTORPROD_CONFIG_.SUPPORT_DASHBOARD_CLIENT_ID_CELL).getDisplayValue());
  if (!clientId) {
    throw BTORREANALYSIS_error_('BTORREANALYSIS_CLIENT_ID_EMPTY');
  }
  return clientId;
}

function BTORREANALYSIS_requireStatusAnchor_(sheet) {
  const statusCell = sheet.getRange(BTORREANALYSIS_CONFIG_.STATUS_CELL);
  if (!statusCell.canEdit()) {
    throw BTORREANALYSIS_error_('BTORREANALYSIS_STATUS_NOT_EDITABLE');
  }
  if (BTORPROD_text_(statusCell.getFormula())) {
    throw BTORREANALYSIS_error_('BTORREANALYSIS_STATUS_HAS_FORMULA');
  }
  const merged = statusCell.getMergedRanges();
  if (merged.length && (merged.length !== 1 ||
      merged[0].getRow() !== statusCell.getRow() ||
      merged[0].getColumn() !== statusCell.getColumn() ||
      merged[0].getLastRow() < 5)) {
    throw BTORREANALYSIS_error_('BTORREANALYSIS_STATUS_MERGE_INVALID');
  }
}

function BTORREANALYSIS_setStatus_(sheet, value) {
  BTORREANALYSIS_requireStatusAnchor_(sheet);
  const statusCell = sheet.getRange(BTORREANALYSIS_CONFIG_.STATUS_CELL);
  statusCell.setValue(value);
  SpreadsheetApp.flush();
  if (String(statusCell.getDisplayValue() || '') !== value) {
    throw BTORREANALYSIS_error_('BTORREANALYSIS_STATUS_VERIFY_FAILED');
  }
}

function BTORREANALYSIS_restoreCommonInput_(snapshot) {
  snapshot.inputRange.setValues(snapshot.values);
  SpreadsheetApp.flush();
  if (!BTORINPUT60_matrixEqual_(
    snapshot.inputRange.getValues(), snapshot.values) ||
      !BTORINPUT60_matrixEqual_(
        snapshot.formulaRange.getFormulas(), snapshot.formulas)) {
    throw BTORREANALYSIS_error_('BTORREANALYSIS_COMMON_ROLLBACK_VERIFY_FAILED');
  }
}

function BTORREANALYSIS_requireHelpers_() {
  if (typeof BTORPROD_readLatestClientId_ !== 'function' ||
      typeof BTORPROD_resolveClient_ !== 'function' ||
      typeof BTORPROD_verifySupportDailyIdentity_ !== 'function' ||
      typeof BTORPROD_openJudgmentSpreadsheet_ !== 'function' ||
      typeof BTORPROD_readSource_ !== 'function' ||
      typeof BTORPROD_readDestination_ !== 'function' ||
      typeof BTORPROD_preflight_ !== 'function' ||
      typeof BTORPROD_snapshot_ !== 'function' ||
      typeof BTORPROD_writeTransfer_ !== 'function' ||
      typeof BTORPROD_verifyTransfer_ !== 'function' ||
      typeof BTORPROD_rollback_ !== 'function' ||
      typeof BTORPROD_requireUniqueSheet_ !== 'function' ||
      typeof BTORPROD_extractSpreadsheetId_ !== 'function' ||
      typeof BTORPROD_normalizeItemName_ !== 'function' ||
      typeof BTORPROD_text_ !== 'function' ||
      typeof BTORINPUT60_preflightWriteRange_ !== 'function' ||
      typeof BTORINPUT60_buildOutputMatrix_ !== 'function' ||
      typeof BTORINPUT60_matrixEqual_ !== 'function' ||
      typeof BTORPROD_CONFIG_ === 'undefined' ||
      typeof BTORINPUT60_CONFIG_ === 'undefined') {
    throw BTORREANALYSIS_error_('BTORREANALYSIS_HELPER_UNAVAILABLE');
  }
}

function BTORREANALYSIS_createResult_() {
  return {
    status: 'CHECKING', lockAcquired: false, targetVerified: false,
    inputItemCount: 0, ocrInputUpdated: false, sourceItemCount: 0,
    matchedItemCount: 0, preflightPassed: false,
    transferredItemCount: 0, valueVerificationPassed: false,
    colorVerificationPassed: false, statusUpdated: false,
    errorStatusUpdated: false, rollbackStatus: 'NOT_REQUIRED',
    blockingReasonCodes: []
  };
}

function BTORREANALYSIS_error_(code) {
  const error = new Error(code);
  error.btorReanalysisCode = code;
  return error;
}

function BTORREANALYSIS_errorCode_(error) {
  const code = String(error &&
    (error.btorReanalysisCode || error.code || error.message) || '');
  if (/^BTORREANALYSIS_[A-Z0-9_]+$/.test(code)) return code;
  if (/^BTORPROD_[A-Z0-9_]+$/.test(code)) return code;
  if (/^BTORINPUT60_[A-Z0-9_]+$/.test(code)) return code;
  return 'BTORREANALYSIS_UNEXPECTED_ERROR';
}

function BTORREANALYSIS_addReason_(result, code) {
  if (result.blockingReasonCodes.indexOf(code) === -1) {
    result.blockingReasonCodes.push(code);
  }
}

function BTORREANALYSIS_logSafe_(result) {
  console.log('BTORREANALYSIS_SUMMARY ' + JSON.stringify({
    status: result.status,
    lockAcquired: result.lockAcquired,
    targetVerified: result.targetVerified,
    inputItemCount: result.inputItemCount,
    ocrInputUpdated: result.ocrInputUpdated,
    sourceItemCount: result.sourceItemCount,
    matchedItemCount: result.matchedItemCount,
    preflightPassed: result.preflightPassed,
    transferredItemCount: result.transferredItemCount,
    valueVerificationPassed: result.valueVerificationPassed,
    colorVerificationPassed: result.colorVerificationPassed,
    statusUpdated: result.statusUpdated,
    errorStatusUpdated: result.errorStatusUpdated,
    rollbackStatus: result.rollbackStatus,
    blockingReasonCodes: result.blockingReasonCodes.slice()
  }));
}
