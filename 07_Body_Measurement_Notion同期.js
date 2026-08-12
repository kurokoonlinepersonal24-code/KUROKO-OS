/**
 * Body Measurement -> Notion sync (BM2N)
 *
 * Google側で確定した部位測定回答を、Client IDを主キーとして
 * Notion Body Measurement DBへ安全にupsertする独立同期モジュール。
 */

const BM2N_CONFIG_ = Object.freeze({
  NOTION_BASE_URL: 'https://api.notion.com/v1',
  NOTION_VERSION: '2025-09-03',
  NOTION_TOKEN_PROPERTY: 'MA2N_NOTION_TOKEN',
  PRODUCTION_START_AT_PROPERTY: 'BM2N_PRODUCTION_START_AT',
  CLIENTS_DATA_SOURCE_ID: '3b446435-dc8f-80db-a345-000b6cd9f567',
  BODY_MEASUREMENT_DATA_SOURCE_ID: '378d62b4-ab1d-4dfa-a7df-e55613ed8f6a',
  SYNC_LOG_SHEET_NAME: '部位測定_Notion同期履歴',
  RESULT_SHEET_NAME: '記録の比較',
  SURVEY_KEY: 'BODY_MEASUREMENT',
  HISTORY_SUCCESS: 'SUCCESS',
  MASTER_CLIENT_ID_COLUMN: 4,
  MASTER_CLIENT_ID_HEADER: '顧客ID',
  MASTER_CLIENT_NAME_COLUMN: 6,
  MASTER_SUPPORT_SHEET_COLUMN: 18,
  RESULT_LABEL_COLUMN: 22,
  MAX_BATCH_SIZE: 10,
  EXECUTION_BUDGET_MS: 270000,
  LOCK_WAIT_MS: 1000,
  MAX_TRIGGER_ATTEMPTS: 3,
  MAX_HTTP_RETRIES: 3,
  CLIENT_CACHE_SECONDS: 300,
  TIME_ZONE: 'Asia/Tokyo'
});

const BM2N_PHASES_ = Object.freeze({
  INITIAL: Object.freeze({ label: '開始時', elapsedMonth: 0, targetColumn: 24 }),
  MONTH_1: Object.freeze({ label: '1ヶ月目', elapsedMonth: 1, targetColumn: 26 }),
  MONTH_2: Object.freeze({ label: '2ヶ月目', elapsedMonth: 2, targetColumn: 28 }),
  MONTH_3: Object.freeze({ label: '3ヶ月目', elapsedMonth: 3, targetColumn: 30 })
});

const BM2N_ITEMS_ = Object.freeze([
  Object.freeze({ key: 'waist', label: 'ウエスト', notionProperty: 'ウエスト' }),
  Object.freeze({ key: 'navel', label: 'へそ周り', notionProperty: 'へそ周り' }),
  Object.freeze({ key: 'thigh', label: '太もも', notionProperty: '太もも' }),
  Object.freeze({ key: 'upperArm', label: '二の腕', notionProperty: '二の腕' })
]);

const BM2N_LOG_HEADERS_ = Object.freeze([
  '実行日時', 'Form Response ID', 'Client ID', 'Support Sheet ID', 'フェーズ',
  'Sync Key', '処理結果', '処理種別', 'Notion Page ID', 'エラー種別',
  '再試行回数', 'state', 'attemptCount', 'nextRetryAt', 'errorClass', 'httpStatus',
  'notionErrorCode', 'workerExecutionId', 'durationMs'
]);

function BM2N_checkReadiness() {
  const token = PropertiesService.getScriptProperties()
    .getProperty(BM2N_CONFIG_.NOTION_TOKEN_PROPERTY);
  const result = {
    tokenConfigured: Boolean(token),
    clientsDatabaseReadable: false,
    bodyMeasurementDatabaseReadable: false,
    status: 'NOT_READY'
  };

  if (!token) {
    console.log(JSON.stringify(result));
    return result;
  }

  result.clientsDatabaseReadable = BM2N_checkDataSourceReadable_(
    token,
    BM2N_CONFIG_.CLIENTS_DATA_SOURCE_ID,
    'Clients'
  );
  result.bodyMeasurementDatabaseReadable = BM2N_checkDataSourceReadable_(
    token,
    BM2N_CONFIG_.BODY_MEASUREMENT_DATA_SOURCE_ID,
    'BodyMeasurement'
  );
  result.status = result.clientsDatabaseReadable && result.bodyMeasurementDatabaseReadable
    ? 'READY'
    : 'NOT_READY';
  console.log(JSON.stringify(result));
  return result;
}

function BM2N_dryRunLatestBodyMeasurementResponse() {
  const candidates = BM2N_getPendingHistoryRows_({
    includeSynced: true,
    includeNeedsReview: true,
    newestFirst: true,
    limit: 1
  });
  if (!candidates.length) {
    throw BM2N_error_('BODY_MEASUREMENT_HISTORY_NOT_FOUND', '対象のSUCCESS履歴がありません。');
  }
  return BM2N_runDryPlan_(candidates[0]);
}

function BM2N_dryRunBodyMeasurementResponseById(responseId) {
  const candidate = BM2N_getHistoryCandidateByResponseId_(responseId);
  return BM2N_runDryPlan_(candidate);
}

/** dry-runで確認した最新の正常候補1件だけをテストupsertする。 */
function BM2N_syncLatestBodyMeasurementResponseForTest() {
  const lock = LockService.getUserLock();
  if (!lock.tryLock(BM2N_CONFIG_.LOCK_WAIT_MS)) {
    const lockedResult = { targetCount: 0, result: 'SKIP', reason: 'WORKER_ALREADY_RUNNING' };
    console.log(JSON.stringify(lockedResult));
    return lockedResult;
  }

  const executionId = Utilities.getUuid();
  const startedAt = Date.now();
  let candidate = null;
  try {
    BM2N_requireSyncLog_();
    const candidates = BM2N_getPendingHistoryRows_({
      includeSynced: true,
      includeNeedsReview: true,
      newestFirst: true,
      limit: 1
    });
    if (!candidates.length) {
      const emptyResult = { targetCount: 0, result: 'SKIP' };
      console.log(JSON.stringify(emptyResult));
      return emptyResult;
    }

    candidate = candidates[0];
    const result = BM2N_syncCandidate_(candidate, {
      isManualRecovery: false,
      workerExecutionId: executionId
    });
    console.log(JSON.stringify(result));
    return result;
  } catch (error) {
    if (candidate) {
      BM2N_recordFailure_(candidate, error, Date.now() - startedAt, executionId);
    }
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function BM2N_setupSyncLog() {
  const spreadsheet = MA2_getMasterSpreadsheet_();
  let sheet = spreadsheet.getSheetByName(BM2N_CONFIG_.SYNC_LOG_SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(BM2N_CONFIG_.SYNC_LOG_SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, BM2N_LOG_HEADERS_.length).setValues([BM2N_LOG_HEADERS_]);
  } else {
    const headers = sheet.getRange(1, 1, 1, BM2N_LOG_HEADERS_.length).getDisplayValues()[0];
    if (!BM2N_arraysEqual_(headers, BM2N_LOG_HEADERS_)) {
      throw BM2N_error_('SYNC_LOG_SCHEMA_MISMATCH', '同期ログの列構成が想定と一致しません。');
    }
  }

  console.log(JSON.stringify({ status: 'READY', sheetName: BM2N_CONFIG_.SYNC_LOG_SHEET_NAME }));
  return { status: 'READY', sheetName: BM2N_CONFIG_.SYNC_LOG_SHEET_NAME };
}

/** 現在時刻をProduction workerの処理開始基準として保存する。 */
function BM2N_setProductionStartNow() {
  const productionStartAt = BM2N_formatDateTime_(new Date());
  PropertiesService.getScriptProperties().setProperty(
    BM2N_CONFIG_.PRODUCTION_START_AT_PROPERTY,
    productionStartAt
  );
  const result = { configured: true, productionStartAt: productionStartAt, status: 'READY' };
  console.log(JSON.stringify(result));
  return result;
}

/** Production workerの処理開始基準を読み取り確認する。 */
function BM2N_checkProductionStart() {
  const rawValue = String(
    PropertiesService.getScriptProperties().getProperty(
      BM2N_CONFIG_.PRODUCTION_START_AT_PROPERTY
    ) || ''
  ).trim();
  if (!rawValue) {
    const notConfigured = { configured: false, productionStartAt: '', status: 'NOT_CONFIGURED' };
    console.log(JSON.stringify(notConfigured));
    return notConfigured;
  }
  const parsed = BM2N_parseProductionStartAt_(rawValue);
  const result = parsed
    ? { configured: true, productionStartAt: rawValue, status: 'READY' }
    : { configured: true, productionStartAt: rawValue, status: 'INVALID' };
  console.log(JSON.stringify(result));
  return result;
}

function BM2N_runProductionWorker() {
  const lock = LockService.getUserLock();
  if (!lock.tryLock(BM2N_CONFIG_.LOCK_WAIT_MS)) {
    console.log(JSON.stringify({ status: 'SKIPPED', reason: 'WORKER_ALREADY_RUNNING' }));
    return { status: 'SKIPPED', reason: 'WORKER_ALREADY_RUNNING' };
  }

  const startedAt = Date.now();
  const executionId = Utilities.getUuid();
  const summary = { status: 'COMPLETED', processed: 0, success: 0, error: 0 };
  try {
    let productionStartAt;
    try {
      productionStartAt = BM2N_requireProductionStartAt_();
    } catch (error) {
      const errorCode = BM2N_getErrorCode_(error);
      summary.status = errorCode === 'PRODUCTION_START_AT_NOT_CONFIGURED'
        ? 'PRODUCTION_START_NOT_CONFIGURED'
        : 'PRODUCTION_START_INVALID';
      console.log(JSON.stringify(summary));
      return summary;
    }
    BM2N_requireSyncLog_();
    const candidates = BM2N_getProductionCandidates_(productionStartAt);
    for (let i = 0; i < candidates.length; i += 1) {
      if (Date.now() - startedAt >= BM2N_CONFIG_.EXECUTION_BUDGET_MS) break;
      summary.processed += 1;
      try {
        BM2N_syncCandidate_(candidates[i], {
          isManualRecovery: false,
          workerExecutionId: executionId
        });
        summary.success += 1;
      } catch (error) {
        summary.error += 1;
        BM2N_recordFailure_(candidates[i], error, Date.now() - startedAt, executionId);
      }
    }
    console.log(JSON.stringify(summary));
    return summary;
  } finally {
    lock.releaseLock();
  }
}

function BM2N_syncBodyMeasurementResponseByIdForManualRecovery(responseId) {
  const normalizedResponseId = BM2N_requireResponseId_(responseId);
  BM2N_requireSyncLog_();
  const latestState = BM2N_getLatestSyncStateByResponseId_(normalizedResponseId);
  if (!latestState || latestState.state !== 'NEEDS_REVIEW') {
    throw BM2N_error_('MANUAL_RECOVERY_NOT_ALLOWED', '最新状態がNEEDS_REVIEWではありません。');
  }

  const lock = LockService.getUserLock();
  if (!lock.tryLock(BM2N_CONFIG_.LOCK_WAIT_MS)) {
    throw BM2N_error_('WORKER_ALREADY_RUNNING', '別のBM2N処理が実行中です。');
  }
  try {
    const candidate = BM2N_getHistoryCandidateByResponseId_(normalizedResponseId);
    return BM2N_syncCandidate_(candidate, {
      isManualRecovery: true,
      workerExecutionId: Utilities.getUuid()
    });
  } catch (error) {
    const candidate = BM2N_safeCandidateForFailure_(normalizedResponseId);
    BM2N_recordFailure_(candidate, error, 0, Utilities.getUuid());
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function BM2N_setupProductionTrigger() {
  const handler = 'BM2N_runProductionWorker';
  const triggers = ScriptApp.getProjectTriggers().filter(function (trigger) {
    return trigger.getHandlerFunction() === handler;
  });
  if (triggers.length > 0) {
    const result = { status: 'EXISTS', handler: handler, triggerCount: triggers.length };
    console.log(JSON.stringify(result));
    return result;
  }
  ScriptApp.newTrigger(handler).timeBased().everyMinutes(10).create();
  const result = { status: 'CREATED', handler: handler, triggerCount: 1 };
  console.log(JSON.stringify(result));
  return result;
}

function BM2N_checkProductionTriggers() {
  const handler = 'BM2N_runProductionWorker';
  const triggers = ScriptApp.getProjectTriggers().filter(function (trigger) {
    return trigger.getHandlerFunction() === handler;
  }).map(function (trigger) {
    return {
      handler: trigger.getHandlerFunction(),
      eventType: String(trigger.getEventType()),
      triggerSource: String(trigger.getTriggerSource()),
      triggerId: trigger.getUniqueId()
    };
  });
  const result = { triggerCount: triggers.length, triggers: triggers };
  console.log(JSON.stringify(result));
  return result;
}

function BM2N_deleteProductionTriggers() {
  const handler = 'BM2N_runProductionWorker';
  const triggers = ScriptApp.getProjectTriggers().filter(function (trigger) {
    return trigger.getHandlerFunction() === handler;
  });
  triggers.forEach(function (trigger) { ScriptApp.deleteTrigger(trigger); });
  const result = { status: 'COMPLETED', handler: handler, deletedCount: triggers.length };
  console.log(JSON.stringify(result));
  return result;
}

function BM2N_runDryPlan_(candidate) {
  try {
    const plan = BM2N_prepareSyncPlan_(candidate);
    const result = BM2N_buildDryRunResult_(plan);
    console.log(JSON.stringify(result));
    return result;
  } catch (error) {
    const result = {
      result: 'ERROR',
      historyRow: candidate && candidate.historyRow ? candidate.historyRow : '',
      errorType: BM2N_getErrorCode_(error),
      message: BM2N_safeErrorMessage_(error)
    };
    console.log(JSON.stringify(result));
    return result;
  }
}

function BM2N_buildDryRunResult_(plan) {
  const measurements = {};
  BM2N_ITEMS_.forEach(function (item) {
    measurements[item.label] = {
      formValue: plan.formMeasurements[item.key],
      googleValue: plan.googleMeasurements[item.key],
      match: BM2N_numbersEqual_(
        plan.formMeasurements[item.key],
        plan.googleMeasurements[item.key]
      )
    };
  });
  return {
    result: 'OK',
    responseId: plan.candidate.responseId,
    clientId: plan.googleClient.clientId,
    supportSheetId: plan.googleClient.supportSheetId,
    historyClientRow: plan.googleClient.historyClientRow,
    resolvedClientRow: plan.googleClient.resolvedClientRow,
    clientRowRecovered: plan.googleClient.clientRowRecovered,
    phase: plan.phase.label,
    measurementDate: BM2N_formatDateTime_(plan.candidate.respondedAt),
    syncKey: plan.syncKey,
    measurements: measurements,
    valuesMatch: true,
    plannedAction: plan.action,
    existingPageId: plan.existingPageId || ''
  };
}

function BM2N_syncCandidate_(candidate, options) {
  const startedAt = Date.now();
  const plan = BM2N_prepareSyncPlan_(candidate);
  let page;
  if (plan.action === 'CREATE') {
    page = BM2N_createNotionPageWithReconciliation_(plan);
  } else {
    page = BM2N_requestNotion_('PATCH', '/pages/' + plan.existingPageId, {
      properties: plan.properties
    });
  }

  const pageId = page && page.id ? page.id : plan.existingPageId;
  BM2N_appendSyncLog_({
    executedAt: new Date(),
    candidate: candidate,
    clientId: plan.googleClient.clientId,
    syncKey: plan.syncKey,
    result: 'SUCCESS',
    action: plan.action,
    pageId: pageId,
    errorType: '',
    retryCount: 0,
    attemptCount: 0,
    state: 'SUCCESS',
    errorClass: '',
    httpStatus: '',
    nextRetryAt: '',
    notionErrorCode: '',
    workerExecutionId: options && options.workerExecutionId || '',
    elapsedMs: Date.now() - startedAt
  });
  return { result: 'SUCCESS', action: plan.action, pageId: pageId, syncKey: plan.syncKey };
}

function BM2N_prepareSyncPlan_(candidate) {
  BM2N_validateCandidate_(candidate);
  const phase = BM2N_PHASES_[candidate.roundKey];
  if (!phase) throw BM2N_error_('UNSUPPORTED_PHASE', '未対応のフェーズです。');

  const googleClient = BM2N_getGoogleClientIdentity_(candidate);
  const notionClient = BM2N_resolveNotionClient_(googleClient);
  const response = BM2N_getBodyMeasurementFormResponse_(candidate.responseId);
  const formMeasurements = BM2N_extractFormMeasurements_(response);
  const googleMeasurements = BM2N_readGoogleMeasurements_(googleClient.supportSheetId, phase);
  BM2N_assertMeasurementsMatch_(formMeasurements, googleMeasurements);

  const syncKey = BM2N_buildSyncKey_(googleClient.clientId, candidate);
  const matches = BM2N_findPagesBySyncKey_(syncKey);
  if (matches.length > 1) {
    throw BM2N_error_('DUPLICATE_SYNC_KEY', '同一Sync KeyのNotionページが複数存在します。');
  }

  return {
    candidate: candidate,
    phase: phase,
    googleClient: googleClient,
    notionClient: notionClient,
    formMeasurements: formMeasurements,
    googleMeasurements: googleMeasurements,
    syncKey: syncKey,
    action: matches.length === 0 ? 'CREATE' : 'UPDATE',
    existingPageId: matches.length === 1 ? matches[0].id : '',
    properties: BM2N_buildNotionProperties_(
      candidate,
      phase,
      googleClient,
      notionClient,
      formMeasurements,
      syncKey
    )
  };
}

function BM2N_validateCandidate_(candidate) {
  if (!candidate || candidate.surveyKey !== BM2N_CONFIG_.SURVEY_KEY) {
    throw BM2N_error_('SURVEY_TYPE_MISMATCH', '部位測定の履歴ではありません。');
  }
  if (candidate.historyResult !== BM2N_CONFIG_.HISTORY_SUCCESS) {
    throw BM2N_error_('HISTORY_NOT_SUCCESS', 'MA2履歴がSUCCESSではありません。');
  }
  BM2N_requireResponseId_(candidate.responseId);
  if (!(candidate.respondedAt instanceof Date) || Number.isNaN(candidate.respondedAt.getTime())) {
    throw BM2N_error_('RESPONSE_DATE_INVALID', '回答日時が不正です。');
  }
}

function BM2N_getGoogleClientIdentity_(candidate) {
  const sheet = MA2_getContext_().masterSheet;
  const lastRow = sheet.getLastRow();
  const clientIdHeader = String(sheet.getRange(1, BM2N_CONFIG_.MASTER_CLIENT_ID_COLUMN).getDisplayValue()).trim();
  if (clientIdHeader !== BM2N_CONFIG_.MASTER_CLIENT_ID_HEADER) {
    throw BM2N_error_('GOOGLE_CLIENT_ID_HEADER_INVALID', '顧客ID列のヘッダーが想定と一致しません。');
  }

  const historySupportSheetId = BM2N_extractSpreadsheetId_(candidate.supportSheetId);
  if (!historySupportSheetId) {
    throw BM2N_error_('GOOGLE_SUPPORT_SHEET_ID_EMPTY', '履歴のSupport Sheet IDが空欄です。');
  }

  const historyClientRow = Number(candidate.clientRow);
  const historyRowIsValid = Number.isInteger(historyClientRow) &&
    historyClientRow >= 2 && historyClientRow <= lastRow;
  let resolvedClientRow = 0;

  if (historyRowIsValid) {
    const currentRowSupportSheetId = MA2_getSpreadsheetIdFromCell_(
      sheet.getRange(historyClientRow, BM2N_CONFIG_.MASTER_SUPPORT_SHEET_COLUMN)
    );
    if (currentRowSupportSheetId === historySupportSheetId) {
      resolvedClientRow = historyClientRow;
    }
  }

  if (!resolvedClientRow) {
    const matchingRows = [];
    for (let row = 2; row <= lastRow; row += 1) {
      const supportSheetId = MA2_getSpreadsheetIdFromCell_(
        sheet.getRange(row, BM2N_CONFIG_.MASTER_SUPPORT_SHEET_COLUMN)
      );
      if (supportSheetId === historySupportSheetId) matchingRows.push(row);
    }
    if (matchingRows.length === 0) {
      throw BM2N_error_(
        'GOOGLE_SUPPORT_SHEET_ID_NOT_FOUND',
        '履歴のSupport Sheet IDに一致する現在のクライアント行がありません。'
      );
    }
    if (matchingRows.length > 1) {
      throw BM2N_error_(
        'GOOGLE_SUPPORT_SHEET_ID_DUPLICATE',
        '履歴のSupport Sheet IDに一致する現在のクライアント行が複数あります。'
      );
    }
    resolvedClientRow = matchingRows[0];
  }

  const values = sheet.getRange(resolvedClientRow, 1, 1, BM2N_CONFIG_.MASTER_SUPPORT_SHEET_COLUMN)
    .getDisplayValues()[0];
  const clientId = String(values[BM2N_CONFIG_.MASTER_CLIENT_ID_COLUMN - 1] || '').trim();
  const clientName = String(values[BM2N_CONFIG_.MASTER_CLIENT_NAME_COLUMN - 1] || '').trim();
  const supportSheetId = MA2_getSpreadsheetIdFromCell_(
    sheet.getRange(resolvedClientRow, BM2N_CONFIG_.MASTER_SUPPORT_SHEET_COLUMN)
  );

  if (!clientId) throw BM2N_error_('GOOGLE_CLIENT_ID_EMPTY', 'Google Client IDが空欄です。');
  if (!supportSheetId) {
    throw BM2N_error_('GOOGLE_SUPPORT_SHEET_ID_EMPTY', 'Google Support Sheet IDが空欄です。');
  }
  if (supportSheetId !== historySupportSheetId) {
    throw BM2N_error_('GOOGLE_SUPPORT_SHEET_ID_MISMATCH', '履歴と現在のSupport Sheet IDが一致しません。');
  }
  return {
    clientId: clientId,
    clientName: clientName,
    supportSheetId: supportSheetId,
    historyClientRow: historyClientRow,
    resolvedClientRow: resolvedClientRow,
    clientRowRecovered: historyClientRow !== resolvedClientRow
  };
}

function BM2N_resolveNotionClient_(googleClient) {
  const cache = BM2N_buildClientsCache_();
  const matches = cache[googleClient.clientId] || [];
  if (matches.length === 0) {
    throw BM2N_error_('NOTION_CLIENT_ID_NOT_FOUND', 'Client IDに一致するNotion Clientがありません。');
  }
  if (matches.length > 1) {
    throw BM2N_error_('NOTION_CLIENT_ID_DUPLICATE', '同一Client IDのNotion Clientが複数あります。');
  }
  const client = matches[0];
  if (!client.supportSheetId) {
    throw BM2N_error_('NOTION_SUPPORT_SHEET_ID_EMPTY', 'Notion Support Sheet IDが空欄です。');
  }
  if (client.supportSheetId !== googleClient.supportSheetId) {
    throw BM2N_error_('SUPPORT_SHEET_ID_MISMATCH', 'GoogleとNotionのSupport Sheet IDが一致しません。');
  }
  if (BM2N_normalizeText_(client.clientName) !== BM2N_normalizeText_(googleClient.clientName)) {
    console.log(JSON.stringify({ warning: 'CLIENT_NAME_MISMATCH_WARNING', clientId: googleClient.clientId }));
  }
  return client;
}

function BM2N_buildClientsCache_() {
  const cacheService = CacheService.getScriptCache();
  const cacheKey = 'BM2N_CLIENTS_BY_CLIENT_ID_V1';
  const cached = cacheService.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const rows = BM2N_queryAllDataSource_(BM2N_CONFIG_.CLIENTS_DATA_SOURCE_ID, {});
  const byClientId = {};
  rows.forEach(function (page) {
    const properties = page.properties || {};
    const clientIdProperty = properties['Client ID'];
    if (!clientIdProperty || clientIdProperty.type !== 'title') {
      throw BM2N_error_('NOTION_CLIENT_ID_PROPERTY_INVALID', 'Client IDプロパティがtitle型ではありません。');
    }
    const clientId = BM2N_joinPlainText_(clientIdProperty.title).trim();
    if (!clientId) return;
    const supportSheetId = BM2N_readRichTextProperty_(properties['Support Sheet ID']);
    const clientName = BM2N_readRichTextOrTitle_(properties['氏名']);
    if (!byClientId[clientId]) byClientId[clientId] = [];
    byClientId[clientId].push({
      pageId: page.id,
      clientId: clientId,
      supportSheetId: supportSheetId,
      clientName: clientName
    });
  });
  const serialized = JSON.stringify(byClientId);
  if (serialized.length < 95000) {
    cacheService.put(cacheKey, serialized, BM2N_CONFIG_.CLIENT_CACHE_SECONDS);
  }
  return byClientId;
}

function BM2N_getBodyMeasurementFormResponse_(responseId) {
  const formId = MA2_getBodyMeasurementFormId_();
  const form = MA2_openFormForRead_(formId);
  let response = null;
  try {
    response = form.getResponse(responseId);
  } catch (ignore) {
    response = null;
  }
  if (!response || String(MA2_getResponseId_(response)) !== responseId) {
    throw BM2N_error_('FORM_RESPONSE_NOT_FOUND', 'Form Response IDに一致する回答がありません。');
  }
  return response;
}

function BM2N_extractFormMeasurements_(response) {
  const answerMap = MA2_formResponseToMap_(response);
  const result = {};
  BM2N_ITEMS_.forEach(function (item) {
    const answer = BM2N_findAnswerByExactTitle_(answerMap, item.label);
    result[item.key] = BM2N_parseMeasurement_(answer, 'FORM_' + item.key.toUpperCase());
  });
  return result;
}

function BM2N_findAnswerByExactTitle_(answerMap, title) {
  const normalizedTitle = BM2N_normalizeText_(title);
  const keys = Object.keys(answerMap || {}).filter(function (key) {
    return BM2N_normalizeText_(key) === normalizedTitle;
  });
  if (keys.length === 0) throw BM2N_error_('FORM_ANSWER_NOT_FOUND', title + 'の回答がありません。');
  if (keys.length > 1) throw BM2N_error_('FORM_QUESTION_DUPLICATE', title + 'の質問が複数あります。');
  return answerMap[keys[0]];
}

function BM2N_readGoogleMeasurements_(supportSheetId, phase) {
  const spreadsheet = SpreadsheetApp.openById(supportSheetId);
  const sheet = spreadsheet.getSheetByName(BM2N_CONFIG_.RESULT_SHEET_NAME);
  if (!sheet) throw BM2N_error_('RESULT_SHEET_NOT_FOUND', '記録の比較シートがありません。');
  const lastRow = sheet.getLastRow();
  if (lastRow < 1) throw BM2N_error_('RESULT_SHEET_EMPTY', '記録の比較シートが空です。');

  const labels = sheet.getRange(1, BM2N_CONFIG_.RESULT_LABEL_COLUMN, lastRow, 1)
    .getDisplayValues().map(function (row) { return BM2N_normalizeText_(row[0]); });
  const result = {};
  BM2N_ITEMS_.forEach(function (item) {
    const normalizedLabel = BM2N_normalizeText_(item.label);
    const matchingRows = [];
    labels.forEach(function (label, index) {
      if (label === normalizedLabel) matchingRows.push(index + 1);
    });
    if (matchingRows.length === 0) {
      throw BM2N_error_('GOOGLE_MEASUREMENT_LABEL_NOT_FOUND', item.label + 'の行がありません。');
    }
    if (matchingRows.length > 1) {
      throw BM2N_error_('GOOGLE_MEASUREMENT_LABEL_DUPLICATE', item.label + 'の行が複数あります。');
    }
    const value = sheet.getRange(matchingRows[0], phase.targetColumn).getDisplayValue();
    result[item.key] = BM2N_parseMeasurement_(value, 'GOOGLE_' + item.key.toUpperCase());
  });
  return result;
}

function BM2N_parseMeasurement_(value, sourceCode) {
  const text = String(value === null || value === undefined ? '' : value)
    .normalize('NFKC').trim().replace(/,/g, '');
  if (!text) throw BM2N_error_('BODY_MEASUREMENT_VALUE_EMPTY', sourceCode + 'の値が空欄です。');
  const match = text.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*(?:cm)?$/i);
  if (!match) {
    throw BM2N_error_('BODY_MEASUREMENT_VALUE_INVALID', sourceCode + 'の値が数値ではありません。');
  }
  const number = Number(match[1]);
  if (!Number.isFinite(number)) {
    throw BM2N_error_('BODY_MEASUREMENT_VALUE_INVALID', sourceCode + 'の値が数値ではありません。');
  }
  return number;
}

function BM2N_assertMeasurementsMatch_(formValues, googleValues) {
  BM2N_ITEMS_.forEach(function (item) {
    if (!BM2N_numbersEqual_(formValues[item.key], googleValues[item.key])) {
      throw BM2N_error_('BODY_MEASUREMENT_VALUE_MISMATCH', item.label + 'の値が一致しません。');
    }
  });
}

function BM2N_numbersEqual_(left, right) {
  return Math.abs(Number(left) - Number(right)) <= 1e-9;
}

function BM2N_buildSyncKey_(clientId, candidate) {
  return ['BODY_MEASUREMENT', clientId, BM2N_requireResponseId_(candidate.responseId)].join('|');
}

function BM2N_buildNotionProperties_(candidate, phase, googleClient, notionClient, values, syncKey) {
  const title = googleClient.clientId + '｜部位測定｜' + phase.label;
  const properties = {
    '記録名': { title: [{ text: { content: title } }] },
    'Client': { relation: [{ id: notionClient.pageId }] },
    '測定日': { date: { start: BM2N_formatDateTime_(candidate.respondedAt) } },
    'フェーズ': { select: { name: phase.label } },
    '経過月': { number: phase.elapsedMonth },
    'Sync Key': { rich_text: [{ text: { content: syncKey } }] }
  };
  BM2N_ITEMS_.forEach(function (item) {
    properties[item.notionProperty] = { number: values[item.key] };
  });
  return properties;
}

function BM2N_findPagesBySyncKey_(syncKey) {
  return BM2N_queryAllDataSource_(BM2N_CONFIG_.BODY_MEASUREMENT_DATA_SOURCE_ID, {
    filter: { property: 'Sync Key', rich_text: { equals: syncKey } },
    page_size: 3
  });
}

function BM2N_createNotionPageWithReconciliation_(plan) {
  const token = PropertiesService.getScriptProperties()
    .getProperty(BM2N_CONFIG_.NOTION_TOKEN_PROPERTY);
  if (!token) throw BM2N_error_('NOTION_TOKEN_NOT_CONFIGURED', 'Notion tokenが未設定です。');
  const body = {
    parent: { type: 'data_source_id', data_source_id: BM2N_CONFIG_.BODY_MEASUREMENT_DATA_SOURCE_ID },
    properties: plan.properties
  };
  let lastError;
  for (let attempt = 1; attempt <= BM2N_CONFIG_.MAX_HTTP_RETRIES; attempt += 1) {
    try {
      return BM2N_retryNotionRequest_('POST', '/pages', body, token);
    } catch (error) {
      lastError = error;
      if (!BM2N_isRetryableError_(error)) throw error;
      const matches = BM2N_findPagesBySyncKey_(plan.syncKey);
      if (matches.length === 1) return matches[0];
      if (matches.length > 1) {
        throw BM2N_error_('DUPLICATE_SYNC_KEY', '作成照合時に同一Sync Keyが複数見つかりました。');
      }
      if (attempt < BM2N_CONFIG_.MAX_HTTP_RETRIES) {
        Utilities.sleep(Math.min(1000 * Math.pow(2, attempt - 1), 4000));
      }
    }
  }
  throw lastError;
}

function BM2N_queryAllDataSource_(dataSourceId, body) {
  const results = [];
  let cursor = null;
  do {
    const requestBody = Object.assign({}, body || {});
    if (cursor) requestBody.start_cursor = cursor;
    if (!requestBody.page_size) requestBody.page_size = 100;
    const response = BM2N_requestNotion_(
      'POST',
      '/data_sources/' + dataSourceId + '/query',
      requestBody
    );
    Array.prototype.push.apply(results, response.results || []);
    cursor = response.has_more ? response.next_cursor : null;
  } while (cursor);
  return results;
}

function BM2N_requestNotion_(method, path, body) {
  const token = PropertiesService.getScriptProperties()
    .getProperty(BM2N_CONFIG_.NOTION_TOKEN_PROPERTY);
  if (!token) throw BM2N_error_('NOTION_TOKEN_NOT_CONFIGURED', 'Notion tokenが未設定です。');
  let lastError;
  for (let attempt = 1; attempt <= BM2N_CONFIG_.MAX_HTTP_RETRIES; attempt += 1) {
    try {
      return BM2N_retryNotionRequest_(method, path, body, token);
    } catch (error) {
      lastError = error;
      if (!BM2N_isRetryableError_(error) || attempt === BM2N_CONFIG_.MAX_HTTP_RETRIES) break;
      Utilities.sleep(Math.min(1000 * Math.pow(2, attempt - 1), 4000));
    }
  }
  throw lastError;
}

function BM2N_retryNotionRequest_(method, path, body, token) {
  const options = {
    method: method,
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + token,
      'Notion-Version': BM2N_CONFIG_.NOTION_VERSION
    },
    muteHttpExceptions: true
  };
  if (body !== undefined && body !== null) options.payload = JSON.stringify(body);
  let response;
  try {
    response = UrlFetchApp.fetch(BM2N_CONFIG_.NOTION_BASE_URL + path, options);
  } catch (error) {
    const wrapped = BM2N_error_('URL_FETCH_ERROR', 'Notion API通信前後でUrlFetchエラーが発生しました。');
    wrapped.httpStatus = 0;
    wrapped.causeName = error && error.name ? String(error.name) : '';
    throw wrapped;
  }
  const status = response.getResponseCode();
  const text = response.getContentText();
  let parsed = {};
  try { parsed = text ? JSON.parse(text) : {}; } catch (ignore) { parsed = {}; }
  if (status < 200 || status >= 300) {
    const error = BM2N_error_(parsed.code || 'NOTION_HTTP_ERROR', 'Notion APIがエラーを返しました。');
    error.httpStatus = status;
    throw error;
  }
  return parsed;
}

function BM2N_checkDataSourceReadable_(token, dataSourceId, target) {
  try {
    BM2N_retryNotionRequest_('GET', '/data_sources/' + dataSourceId, null, token);
    console.log(JSON.stringify({ target: target, httpStatus: 200, notionErrorCode: '' }));
    return true;
  } catch (error) {
    console.log(JSON.stringify({
      target: target,
      httpStatus: Number(error.httpStatus || 0),
      notionErrorCode: BM2N_getErrorCode_(error)
    }));
    return false;
  }
}

function BM2N_getProductionCandidates_(productionStartAt) {
  return BM2N_getPendingHistoryRows_({
    includeSynced: false,
    includeNeedsReview: false,
    productionStartAt: productionStartAt,
    limit: BM2N_CONFIG_.MAX_BATCH_SIZE
  });
}

function BM2N_getPendingHistoryRows_(options) {
  const context = MA2_getContext_();
  const sheet = context.historySheet;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const rows = sheet.getRange(2, 1, lastRow - 1, 16).getValues();
  const states = options.includeSynced && options.includeNeedsReview
    ? {}
    : BM2N_getLatestSyncStates_();
  const candidates = [];

  rows.forEach(function (row, index) {
    const candidate = BM2N_historyRowToCandidate_(row, index + 2);
    if (candidate.surveyKey !== BM2N_CONFIG_.SURVEY_KEY ||
        candidate.historyResult !== BM2N_CONFIG_.HISTORY_SUCCESS ||
        !candidate.responseId) return;
    if (options.productionStartAt &&
        (!(candidate.processedAt instanceof Date) ||
         Number.isNaN(candidate.processedAt.getTime()) ||
         candidate.processedAt.getTime() < options.productionStartAt.getTime())) return;
    const state = states[candidate.responseId];
    if (!options.includeSynced && state && state.state === 'SUCCESS') return;
    if (!options.includeNeedsReview && state && state.state === 'NEEDS_REVIEW') return;
    if (state && state.state === 'RETRY' && state.attemptCount >= BM2N_CONFIG_.MAX_TRIGGER_ATTEMPTS) return;
    if (state && state.state === 'RETRY' && state.nextRetryAt instanceof Date && state.nextRetryAt > new Date()) return;
    candidates.push(candidate);
  });
  candidates.sort(function (a, b) {
    return options.newestFirst ? b.historyRow - a.historyRow : a.historyRow - b.historyRow;
  });
  const seenResponseIds = {};
  const uniqueCandidates = candidates.filter(function (candidate) {
    if (seenResponseIds[candidate.responseId]) return false;
    seenResponseIds[candidate.responseId] = true;
    return true;
  });
  return uniqueCandidates.slice(0, options.limit || BM2N_CONFIG_.MAX_BATCH_SIZE);
}

function BM2N_historyRowToCandidate_(row, historyRow) {
  return {
    historyRow: historyRow,
    processedAt: BM2N_asDate_(row[0]),
    surveyKey: String(row[1] || '').trim(),
    surveyName: String(row[2] || '').trim(),
    responseId: String(row[3] || '').trim(),
    respondedAt: BM2N_asDate_(row[4]),
    historyClientName: String(row[5] || '').trim(),
    normalizedClientName: String(row[6] || '').trim(),
    clientRow: Number(row[7]),
    roundKey: String(row[8] || '').trim(),
    roundLabel: String(row[9] || '').trim(),
    dayDifference: row[10],
    supportSheetId: String(row[11] || '').trim(),
    historyAction: String(row[12] || '').trim(),
    historyResult: String(row[13] || '').trim(),
    writtenCount: row[14],
    historyMessage: String(row[15] || '').trim()
  };
}

function BM2N_getHistoryCandidateByResponseId_(responseId) {
  const normalizedResponseId = BM2N_requireResponseId_(responseId);
  const context = MA2_getContext_();
  const sheet = context.historySheet;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) throw BM2N_error_('HISTORY_RESPONSE_NOT_FOUND', '回答IDに一致する履歴がありません。');
  const rows = sheet.getRange(2, 1, lastRow - 1, 16).getValues();
  const matches = [];
  rows.forEach(function (row, index) {
    if (String(row[3] || '').trim() === normalizedResponseId) {
      matches.push(BM2N_historyRowToCandidate_(row, index + 2));
    }
  });
  if (matches.length === 0) throw BM2N_error_('HISTORY_RESPONSE_NOT_FOUND', '回答IDに一致する履歴がありません。');
  if (matches.length > 1) throw BM2N_error_('HISTORY_RESPONSE_DUPLICATE', '同一回答IDの履歴が複数あります。');
  BM2N_validateCandidate_(matches[0]);
  return matches[0];
}

function BM2N_requireSyncLog_() {
  const sheet = MA2_getMasterSpreadsheet_().getSheetByName(BM2N_CONFIG_.SYNC_LOG_SHEET_NAME);
  if (!sheet) throw BM2N_error_('SYNC_LOG_NOT_FOUND', '専用同期ログがありません。');
  const headers = sheet.getRange(1, 1, 1, BM2N_LOG_HEADERS_.length).getDisplayValues()[0];
  if (!BM2N_arraysEqual_(headers, BM2N_LOG_HEADERS_)) {
    throw BM2N_error_('SYNC_LOG_SCHEMA_MISMATCH', '同期ログの列構成が想定と一致しません。');
  }
  return sheet;
}

function BM2N_getLatestSyncStates_() {
  const spreadsheet = MA2_getMasterSpreadsheet_();
  const sheet = spreadsheet.getSheetByName(BM2N_CONFIG_.SYNC_LOG_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return {};
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, BM2N_LOG_HEADERS_.length).getValues();
  const states = {};
  rows.forEach(function (row) {
    const responseId = String(row[1] || '').trim();
    if (!responseId) return;
    states[responseId] = {
      result: String(row[6] || ''),
      attemptCount: Number(row[12] || 0),
      state: String(row[11] || ''),
      nextRetryAt: BM2N_asDate_(row[13])
    };
  });
  return states;
}

function BM2N_getLatestSyncStateByResponseId_(responseId) {
  return BM2N_getLatestSyncStates_()[responseId] || null;
}

function BM2N_recordFailure_(candidate, error, elapsedMs, workerExecutionId) {
  const classification = BM2N_classifyError_(error);
  const current = candidate && candidate.responseId
    ? BM2N_getLatestSyncStateByResponseId_(candidate.responseId)
    : null;
  const attemptCount = Number(current && current.attemptCount || 0) + 1;
  const retryable = classification.errorClass === 'TRANSIENT' &&
    attemptCount < BM2N_CONFIG_.MAX_TRIGGER_ATTEMPTS;
  const nextRetryAt = retryable ? new Date(Date.now() + Math.pow(2, attemptCount) * 60000) : '';
  BM2N_appendSyncLog_({
    executedAt: new Date(),
    candidate: candidate || {},
    clientId: '',
    syncKey: '',
    result: 'ERROR',
    action: 'ERROR',
    pageId: '',
    errorType: classification.errorType,
    retryCount: 0,
    attemptCount: attemptCount,
    state: retryable ? 'RETRY' : 'NEEDS_REVIEW',
    errorClass: classification.errorClass,
    httpStatus: classification.httpStatus,
    nextRetryAt: nextRetryAt,
    notionErrorCode: classification.notionErrorCode,
    workerExecutionId: workerExecutionId || '',
    elapsedMs: elapsedMs
  });
}

function BM2N_appendSyncLog_(entry) {
  const sheet = BM2N_requireSyncLog_();
  const candidate = entry.candidate || {};
  sheet.appendRow([
    entry.executedAt,
    candidate.responseId || '',
    entry.clientId || '',
    candidate.supportSheetId || '',
    candidate.roundLabel || candidate.roundKey || '',
    entry.syncKey || '',
    entry.result || '',
    entry.action || '',
    entry.pageId || '',
    entry.errorType || '',
    entry.retryCount || 0,
    entry.state || '',
    entry.attemptCount || 0,
    entry.nextRetryAt || '',
    entry.errorClass || '',
    entry.httpStatus === 0 ? 0 : (entry.httpStatus || ''),
    entry.notionErrorCode || '',
    entry.workerExecutionId || '',
    entry.elapsedMs || 0
  ]);
}

function BM2N_classifyError_(error) {
  const errorType = BM2N_getErrorCode_(error);
  const httpStatus = Number(error && error.httpStatus || 0);
  const retryable = errorType === 'URL_FETCH_ERROR' || httpStatus === 429 || httpStatus >= 500;
  return {
    errorType: errorType,
    httpStatus: httpStatus,
    notionErrorCode: httpStatus ? errorType : '',
    errorClass: retryable ? 'TRANSIENT' : 'DATA_OR_CONFIG'
  };
}

function BM2N_isRetryableError_(error) {
  return BM2N_classifyError_(error).errorClass === 'TRANSIENT';
}

function BM2N_safeCandidateForFailure_(responseId) {
  try { return BM2N_getHistoryCandidateByResponseId_(responseId); } catch (ignore) {
    return { responseId: responseId };
  }
}

function BM2N_readRichTextProperty_(property) {
  if (!property) return '';
  if (property.type !== 'rich_text') return '';
  return BM2N_joinPlainText_(property.rich_text).trim();
}

function BM2N_readRichTextOrTitle_(property) {
  if (!property) return '';
  if (property.type === 'rich_text') return BM2N_joinPlainText_(property.rich_text).trim();
  if (property.type === 'title') return BM2N_joinPlainText_(property.title).trim();
  return '';
}

function BM2N_joinPlainText_(parts) {
  return (parts || []).map(function (part) { return part.plain_text || ''; }).join('');
}

function BM2N_normalizeText_(value) {
  return String(value === null || value === undefined ? '' : value)
    .normalize('NFKC').replace(/[\s\u3000]+/g, '').trim();
}

function BM2N_extractSpreadsheetId_(value) {
  const text = String(value || '').trim();
  const urlMatch = text.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (urlMatch) return urlMatch[1];
  return /^[a-zA-Z0-9_-]{20,}$/.test(text) ? text : '';
}

function BM2N_formatDateTime_(value) {
  return Utilities.formatDate(value, BM2N_CONFIG_.TIME_ZONE, "yyyy-MM-dd'T'HH:mm:ssXXX");
}

function BM2N_requireProductionStartAt_() {
  const rawValue = String(
    PropertiesService.getScriptProperties().getProperty(
      BM2N_CONFIG_.PRODUCTION_START_AT_PROPERTY
    ) || ''
  ).trim();
  if (!rawValue) {
    throw BM2N_error_(
      'PRODUCTION_START_AT_NOT_CONFIGURED',
      'BM2N Production開始日時が未設定です。'
    );
  }
  const parsed = BM2N_parseProductionStartAt_(rawValue);
  if (!parsed) {
    throw BM2N_error_(
      'PRODUCTION_START_AT_INVALID',
      'BM2N Production開始日時が有効なISO 8601形式ではありません。'
    );
  }
  return parsed;
}

function BM2N_parseProductionStartAt_(value) {
  const text = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(text)) {
    return null;
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function BM2N_asDate_(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (value === '' || value === null || value === undefined) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function BM2N_requireResponseId_(responseId) {
  const value = String(responseId || '').trim();
  if (!value) throw BM2N_error_('RESPONSE_ID_EMPTY', 'Response IDを指定してください。');
  return value;
}

function BM2N_arraysEqual_(left, right) {
  return left.length === right.length && left.every(function (value, index) {
    return String(value) === String(right[index]);
  });
}

function BM2N_error_(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function BM2N_getErrorCode_(error) {
  return error && error.code ? String(error.code) : 'UNKNOWN_ERROR';
}

function BM2N_safeErrorMessage_(error) {
  return error && error.message ? String(error.message) : '不明なエラーです。';
}
