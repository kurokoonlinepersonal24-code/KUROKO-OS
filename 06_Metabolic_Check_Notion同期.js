/**
 * ============================================================
 * Metabolic Check DB Google -> Notion 同期
 * Prefix: MA2N_
 * ============================================================
 *
 * 既存のMA2フォーム送信処理とは分離した手動／将来バッチ用ワーカー。
 * このファイルを追加しただけでは、トリガー・シート・Notionを変更しない。
 *
 * 初回確認手順（それぞれ明示的な承認後に実行すること）:
 * 1. MA2N_dryRunLatestMetabolicResponse()
 * 2. MA2N_setupSyncLog()
 * 3. MA2N_syncLatestMetabolicResponseForTest()
 * 4. 同じ関数を再実行し、UPDATEかつページ件数不変を確認
 */

const MA2N_CONFIG_ = Object.freeze({
  NOTION_VERSION: '2025-09-03',
  NOTION_BASE_URL: 'https://api.notion.com/v1',
  METABOLIC_DATA_SOURCE_ID: '53bf58f1-de6e-4ca1-9cb2-c889e9c46b0b',
  CLIENTS_DATA_SOURCE_ID: '3b446435-dc8f-80db-a345-000b6cd9f567',
  NOTION_TOKEN_PROPERTY: 'MA2N_NOTION_TOKEN',
  SYNC_LOG_SHEET_NAME: '代謝チェック_Notion同期履歴',
  LOCK_WAIT_MILLISECONDS: 5000,
  PRODUCTION_LOCK_WAIT_MILLISECONDS: 1000,
  PRODUCTION_BATCH_SIZE: 10,
  PRODUCTION_TIME_BUDGET_MILLISECONDS: 270000,
  PRODUCTION_MAX_ATTEMPTS: 5,
  MAX_RETRIES: 2,
  BASE_RETRY_MILLISECONDS: 1000,
  CLIENT_CACHE_SECONDS: 300,
  TIME_ZONE: 'Asia/Tokyo',
  HISTORY_RESULT_SUCCESS: 'SUCCESS',
  SURVEY_KEY: 'METABOLISM',
  SUPPORT_RESULT_SHEET_NAME: '記録の比較',
  GOOGLE_CLIENT_ID_HEADER: '顧客ID',
  GOOGLE_CLIENT_ID_COLUMN: 4,
  CLIENT_ID_PROPERTY: 'Client ID',
  CLIENT_NAME_PROPERTY: '氏名',
  SUPPORT_SHEET_ID_PROPERTY: 'Support Sheet ID',
  SYNC_KEY_PROPERTY: 'Sync Key',
  PHASES: Object.freeze({
    INITIAL: Object.freeze({ label: '開始時', elapsedMonth: 0 }),
    MONTH_1: Object.freeze({ label: '1ヶ月目', elapsedMonth: 1 }),
    MONTH_2: Object.freeze({ label: '2ヶ月目', elapsedMonth: 2 }),
    MONTH_3: Object.freeze({ label: '3ヶ月目', elapsedMonth: 3 }),
    MONTH_4: Object.freeze({ label: '4ヶ月目', elapsedMonth: 4 }),
    MONTH_5: Object.freeze({ label: '5ヶ月目', elapsedMonth: 5 }),
    MONTH_6: Object.freeze({ label: '6ヶ月目', elapsedMonth: 6 })
  }),
  ITEMS: Object.freeze([
    Object.freeze({ key: '体温', answerProperty: '体温回答', scoreProperty: '体温スコア' }),
    Object.freeze({ key: '血圧', answerProperty: '血圧回答', scoreProperty: '血圧スコア' }),
    Object.freeze({ key: '便の調子', answerProperty: '便の調子回答', scoreProperty: '便の調子スコア' }),
    Object.freeze({ key: '疲労感', answerProperty: '疲労感回答', scoreProperty: '疲労感スコア' }),
    Object.freeze({ key: '睡眠の質', answerProperty: '睡眠の質回答', scoreProperty: '睡眠の質スコア' }),
    Object.freeze({ key: '異常な空腹感', answerProperty: '異常な空腹感回答', scoreProperty: '異常な空腹感スコア' }),
    Object.freeze({ key: 'お腹が張る', answerProperty: 'お腹が張る回答', scoreProperty: 'お腹が張るスコア' }),
    Object.freeze({ key: '食欲がわかない', answerProperty: '食欲がわかない回答', scoreProperty: '食欲がわかないスコア' }),
    Object.freeze({ key: '肌の調子が悪い', answerProperty: '肌の調子が悪い回答', scoreProperty: '肌の調子が悪いスコア' }),
    Object.freeze({ key: '貧血症状', answerProperty: '貧血症状回答', scoreProperty: '貧血症状スコア' }),
    Object.freeze({ key: '冷え性の症状', answerProperty: '冷え性の症状回答', scoreProperty: '冷え性の症状スコア' }),
    Object.freeze({ key: 'むくみ症状', answerProperty: 'むくみ症状回答', scoreProperty: 'むくみ症状スコア' }),
    Object.freeze({ key: 'アレルギー', answerProperty: 'アレルギー回答', scoreProperty: 'アレルギースコア' })
  ])
});

const MA2N_SCORE_RULES_ = Object.freeze({
  '体温': Object.freeze([
    Object.freeze({ score: 8, aliases: ['36.5℃', '36.5度', '36.5'] }),
    Object.freeze({ score: 6, aliases: ['36.0〜36.5℃', '36.0〜36.5', '36.0～36.5', '36〜36.5'] }),
    Object.freeze({ score: 4, aliases: ['35.5〜36.0℃', '35.5〜36.0', '35.5～36.0', '35.5〜36', '35.5～36'] }),
    Object.freeze({ score: 2, aliases: ['35.0〜35.5℃', '35.0〜35.5', '35.0～35.5', '35〜35.5'] }),
    Object.freeze({ score: 0, aliases: ['35.0℃以下', '35.0以下', '35以下'] })
  ]),
  '血圧': Object.freeze([
    Object.freeze({ score: 8, aliases: ['110〜140', '110～140'] }),
    Object.freeze({ score: 6, aliases: ['100〜110', '100～110'] }),
    Object.freeze({ score: 4, aliases: ['95〜100', '95～100'] }),
    Object.freeze({ score: 2, aliases: ['90〜95', '90～95'] }),
    Object.freeze({ score: 0, aliases: ['140以上・90以下', '140以上90以下'] })
  ]),
  '便の調子': Object.freeze([
    Object.freeze({ score: 8, aliases: ['毎日1回以上'] }),
    Object.freeze({ score: 6, aliases: ['少し便秘・軟便気味', '少し便秘、軟便気味'] }),
    Object.freeze({ score: 2, aliases: ['便秘・軟便が多い', '便秘、軟便が多い'] }),
    Object.freeze({ score: 0, aliases: ['常に便秘・下痢', '常に便秘、下痢'] })
  ]),
  '疲労感': Object.freeze([
    Object.freeze({ score: 8, aliases: ['疲れたと感じにくい'] }),
    Object.freeze({ score: 6, aliases: ['週に1回は疲れたと感じる'] }),
    Object.freeze({ score: 2, aliases: ['3日に1回は疲れたと感じる'] }),
    Object.freeze({ score: 0, aliases: ['毎日疲れたと感じる'] })
  ]),
  '睡眠の質': Object.freeze([
    Object.freeze({ score: 8, aliases: ['寝つき良く途中で一度も起きない', '寝つきが良く途中で一度も起きない'] }),
    Object.freeze({ score: 6, aliases: ['週に1回は眠れない／途中で起きる', '週に1回は眠れない・途中で起きる'] }),
    Object.freeze({ score: 2, aliases: ['3日に1回は眠れない／途中で起きる', '3日に1回は眠れない・途中で起きる'] }),
    Object.freeze({ score: 0, aliases: ['頻繁に眠れない／中途覚醒がある', '頻繁に眠れない・中途覚醒がある'] })
  ]),
  '症状共通': Object.freeze([
    Object.freeze({ score: 8, aliases: ['ない', 'なし'] }),
    Object.freeze({ score: 6, aliases: ['週に1回はある', '週に1回'] }),
    Object.freeze({ score: 2, aliases: ['3日に1回はある', '3日に1回'] }),
    Object.freeze({ score: 0, aliases: ['毎日ある', '毎日'] })
  ]),
  'アレルギー': Object.freeze([
    Object.freeze({ score: 4, aliases: ['なし', 'ない'] }),
    Object.freeze({ score: 0, aliases: ['あり', 'ある', 'あり／ある', 'あり・ある'] })
  ])
});

/**
 * Script Propertyの設定有無と、対象Notion Data sourceの読み取り権限を確認する。
 * トークン値やデータベース内のレコードは返さない。
 */
function MA2N_checkReadiness() {
  const classifyError = error => {
    const message = error && error.message
      ? String(error.message)
      : '';
    const match = message.match(
      /^NOTION_HTTP_(\d{3}):\s*([a-z_]+)/
    );

    return {
      httpStatus: match ? Number(match[1]) : 0,
      notionErrorCode: match ? match[2] : 'unknown_error'
    };
  };

  const logReadResult = (target, httpStatus, notionErrorCode) => {
    console.log(JSON.stringify({
      target: target,
      httpStatus: httpStatus,
      notionErrorCode: notionErrorCode
    }));
  };

  const tokenConfigured = Boolean(
    String(
      PropertiesService
        .getScriptProperties()
        .getProperty(MA2N_CONFIG_.NOTION_TOKEN_PROPERTY) || ''
    ).trim()
  );

  if (!tokenConfigured) {
    const result = {
      tokenConfigured: false,
      clientsDatabaseReadable: false,
      metabolicDatabaseReadable: false,
      status: 'NOT_READY'
    };

    console.log(JSON.stringify(result));
    return result;
  }

  let clientsDatabaseReadable = false;
  let metabolicDatabaseReadable = false;

  try {
    const clients = MA2N_requestNotion_(
      'get',
      '/data_sources/' + MA2N_CONFIG_.CLIENTS_DATA_SOURCE_ID
    );

    clientsDatabaseReadable =
      String(clients.id || '') === MA2N_CONFIG_.CLIENTS_DATA_SOURCE_ID;

    logReadResult(
      'Clients',
      200,
      clientsDatabaseReadable ? '' : 'id_mismatch'
    );
  } catch (error) {
    clientsDatabaseReadable = false;

    const classified = classifyError(error);
    logReadResult(
      'Clients',
      classified.httpStatus,
      classified.notionErrorCode
    );
  }

  try {
    const metabolic = MA2N_requestNotion_(
      'get',
      '/data_sources/' + MA2N_CONFIG_.METABOLIC_DATA_SOURCE_ID
    );

    metabolicDatabaseReadable =
      String(metabolic.id || '') === MA2N_CONFIG_.METABOLIC_DATA_SOURCE_ID;

    logReadResult(
      'Metabolic',
      200,
      metabolicDatabaseReadable ? '' : 'id_mismatch'
    );
  } catch (error) {
    metabolicDatabaseReadable = false;

    const classified = classifyError(error);
    logReadResult(
      'Metabolic',
      classified.httpStatus,
      classified.notionErrorCode
    );
  }

  const result = {
    tokenConfigured: true,
    clientsDatabaseReadable: clientsDatabaseReadable,
    metabolicDatabaseReadable: metabolicDatabaseReadable,
    status:
      clientsDatabaseReadable && metabolicDatabaseReadable
        ? 'READY'
        : 'NOT_READY'
  };

  console.log(JSON.stringify(result));
  return result;
}

/**
 * Notion APIへ通信せず、UrlFetch実行前の前提条件だけを確認する。
 * トークン、ヘッダー、構築済みリクエストはログへ出力しない。
 */
function MA2N_checkUrlFetchPrerequisites() {
  const externalRequestScope =
    'https://www.googleapis.com/auth/script.external_request';
  let externalRequestAuthorized = false;

  try {
    const authorizationInfo = ScriptApp.getAuthorizationInfo(
      ScriptApp.AuthMode.FULL,
      [externalRequestScope]
    );
    const authorizedScopes =
      authorizationInfo.getAuthorizedScopes() || [];

    externalRequestAuthorized =
      authorizationInfo.getAuthorizationStatus() ===
        ScriptApp.AuthorizationStatus.NOT_REQUIRED &&
      authorizedScopes.includes(externalRequestScope);
  } catch (error) {
    externalRequestAuthorized = false;
  }

  const token = String(
    PropertiesService
      .getScriptProperties()
      .getProperty(MA2N_CONFIG_.NOTION_TOKEN_PROPERTY) || ''
  );
  const tokenSingleLine =
    token.trim() !== '' && !/[\r\n]/.test(token);
  let requestBuildSucceeded = false;

  if (externalRequestAuthorized && tokenSingleLine) {
    try {
      const options = {
        method: 'get',
        contentType: 'application/json',
        headers: {
          Authorization: 'Bearer ' + token.trim(),
          'Notion-Version': MA2N_CONFIG_.NOTION_VERSION
        },
        muteHttpExceptions: true
      };

      UrlFetchApp.getRequest(
        MA2N_CONFIG_.NOTION_BASE_URL +
          '/data_sources/' +
          MA2N_CONFIG_.CLIENTS_DATA_SOURCE_ID,
        options
      );
      requestBuildSucceeded = true;
    } catch (error) {
      requestBuildSucceeded = false;
    }
  }

  const result = {
    externalRequestAuthorized: externalRequestAuthorized,
    tokenSingleLine: tokenSingleLine,
    requestBuildSucceeded: requestBuildSucceeded,
    status:
      externalRequestAuthorized &&
      tokenSingleLine &&
      requestBuildSucceeded
        ? 'READY_FOR_HTTP_TEST'
        : 'NOT_READY'
  };

  console.log(JSON.stringify(result));
  return result;
}

function MA2N_authorizeExternalRequest() {
  ScriptApp.requireScopes(
    ScriptApp.AuthMode.FULL,
    [
      'https://www.googleapis.com/auth/script.external_request'
    ]
  );
}

/** 最新の同期候補1件を、外部・Google資源へ書き込まず検証する。 */
function MA2N_dryRunLatestMetabolicResponse() {
  const candidates = MA2N_getPendingHistoryRows_({ limit: 1, includeSynced: true });
  if (!candidates.length) {
    console.log('MA2N DRY RUN: 対象となる代謝チェックSUCCESS履歴は0件です。');
    return { targetCount: 0, successCount: 0, errorCount: 0, results: [] };
  }

  const results = candidates.map(candidate => {
    try {
      const plan = MA2N_prepareSyncPlan_(candidate);
      const safeResult = MA2N_toSafeDryRunResult_(plan);
      console.log(JSON.stringify(safeResult, null, 2));
      return safeResult;
    } catch (error) {
      const failure = MA2N_buildDryRunError_(candidate, error);
      console.error(JSON.stringify(failure, null, 2));
      return failure;
    }
  });

  return {
    targetCount: results.length,
    successCount: results.filter(result => result.result !== 'ERROR').length,
    errorCount: results.filter(result => result.result === 'ERROR').length,
    results: results
  };
}

/** 承認後のテスト専用。最新候補1件だけをupsertする。 */
function MA2N_syncLatestMetabolicResponseForTest() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(MA2N_CONFIG_.LOCK_WAIT_MILLISECONDS)) {
    throw new Error('MA2N_LOCK_TIMEOUT: 別の同期処理が実行中です。');
  }

  let candidate = null;
  try {
    MA2N_requireSyncLogSheet_();
    const candidates = MA2N_getPendingHistoryRows_({ limit: 1, includeSynced: true });
    if (!candidates.length) {
      return { targetCount: 0, result: 'SKIP' };
    }
    candidate = candidates[0];
  } finally {
    lock.releaseLock();
  }

  try {
    const plan = MA2N_prepareSyncPlan_(candidate);
    const result = MA2N_executeUpsert_(plan);
    MA2N_appendSyncLog_(plan, result, null);
    return result;
  } catch (error) {
    MA2N_appendSyncLog_(candidate, null, error);
    throw error;
  }
}

/**
 * 本番用の唯一の公開ワーカー入口。
 * UserLockは同一Googleユーザーが所有する実行間だけを排他するため、
 * 本番トリガーは必ず同一Googleユーザーが1つだけ所有すること。
 */
function MA2N_runProductionWorker() {
  const startedAt = Date.now();
  const executionId = Utilities.getUuid();
  const summary = {
    status: 'COMPLETED',
    processed: 0,
    success: 0,
    retry: 0,
    needsReview: 0,
    skipped: 0,
    durationMs: 0
  };
  const lock = LockService.getUserLock();
  if (!lock.tryLock(MA2N_CONFIG_.PRODUCTION_LOCK_WAIT_MILLISECONDS)) {
    summary.status = 'SKIP_LOCKED';
    summary.skipped = 1;
    summary.durationMs = Date.now() - startedAt;
    console.log(JSON.stringify(summary));
    return summary;
  }

  try {
    MA2N_requireProductionSyncLogSchema_();
    const candidates = MA2N_getProductionCandidates_();
    const batch = candidates.slice(0, MA2N_CONFIG_.PRODUCTION_BATCH_SIZE);

    for (let index = 0; index < batch.length; index++) {
      if (Date.now() - startedAt >= MA2N_CONFIG_.PRODUCTION_TIME_BUDGET_MILLISECONDS) {
        summary.status = 'TIME_BUDGET_REACHED';
        summary.skipped += batch.length - index;
        break;
      }

      const candidate = batch[index];
      const attemptCount = Number(candidate.previousAttemptCount || 0) + 1;
      const itemStartedAt = Date.now();
      summary.processed++;

      try {
        MA2N_validateProductionCandidate_(candidate);
        const plan = MA2N_prepareSyncPlan_(candidate);
        const result = MA2N_executeUpsert_(plan);
        MA2N_appendSyncLog_(plan, result, null, {
          state: 'SUCCESS',
          attemptCount: attemptCount,
          errorClass: '',
          httpStatus: 0,
          notionErrorCode: '',
          workerExecutionId: executionId,
          durationMs: Date.now() - itemStartedAt
        });
        summary.success++;
      } catch (error) {
        const classified = MA2N_classifySyncError_(error);
        const retryAllowed = classified.state === 'RETRY' &&
          attemptCount < MA2N_CONFIG_.PRODUCTION_MAX_ATTEMPTS;
        const state = retryAllowed ? 'RETRY' : 'NEEDS_REVIEW';
        const nextRetryAt = retryAllowed
          ? MA2N_getNextRetryAt_(attemptCount, new Date())
          : '';

        MA2N_appendSyncLog_(candidate, null, error, {
          state: state,
          attemptCount: attemptCount,
          nextRetryAt: nextRetryAt,
          errorClass: classified.errorClass,
          httpStatus: classified.httpStatus,
          notionErrorCode: classified.notionErrorCode,
          workerExecutionId: executionId,
          durationMs: Date.now() - itemStartedAt
        });

        if (state === 'RETRY') summary.retry++;
        else summary.needsReview++;

        if (classified.globalFailure) {
          summary.status = 'STOPPED_GLOBAL_FAILURE';
          summary.skipped += batch.length - index - 1;
          break;
        }
      }
    }
  } catch (error) {
    summary.status = 'WORKER_ERROR';
    summary.needsReview++;
    console.error(JSON.stringify({
      status: summary.status,
      errorType: MA2N_errorType_(error)
    }));
  } finally {
    lock.releaseLock();
  }

  summary.durationMs = Date.now() - startedAt;
  console.log(JSON.stringify(summary));
  return summary;
}

/** MA2N本番ワーカーの10分間隔トリガーを1件だけ作成する。 */
function MA2N_setupProductionTrigger() {
  const handler = 'MA2N_runProductionWorker';
  const existing = ScriptApp.getProjectTriggers().filter(trigger =>
    trigger.getHandlerFunction() === handler
  );

  if (existing.length > 0) {
    const result = {
      status: 'ALREADY_EXISTS',
      handler: handler,
      triggerCount: existing.length
    };
    console.log(JSON.stringify(result));
    return result;
  }

  const trigger = ScriptApp.newTrigger(handler)
    .timeBased()
    .everyMinutes(10)
    .create();
  const result = {
    status: 'CREATED',
    handler: handler,
    triggerCount: 1,
    triggerId: trigger.getUniqueId()
  };
  console.log(JSON.stringify(result));
  return result;
}

/** MA2N本番ワーカーのトリガーだけを削除する。 */
function MA2N_deleteProductionTriggers() {
  const handler = 'MA2N_runProductionWorker';
  let deletedCount = 0;
  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (trigger.getHandlerFunction() !== handler) return;
    ScriptApp.deleteTrigger(trigger);
    deletedCount++;
  });

  const result = {
    status: 'COMPLETED',
    handler: handler,
    deletedCount: deletedCount
  };
  console.log(JSON.stringify(result));
  return result;
}

/** 現在のGoogleユーザーが所有するMA2N本番トリガーを確認する。 */
function MA2N_checkProductionTriggers() {
  const handler = 'MA2N_runProductionWorker';
  const triggers = ScriptApp.getProjectTriggers()
    .filter(trigger => trigger.getHandlerFunction() === handler)
    .map(trigger => ({
      handler: trigger.getHandlerFunction(),
      eventType: String(trigger.getEventType()),
      triggerSource: String(trigger.getTriggerSource()),
      triggerId: trigger.getUniqueId()
    }));
  const result = {
    triggerCount: triggers.length,
    triggers: triggers
  };
  console.log(JSON.stringify(result));
  return result;
}

/** Response IDを明示した1件だけを書き込まず検証する。 */
function MA2N_dryRunMetabolicResponseById(responseId) {
  MA2N_requireProductionSyncLogSchema_();
  const candidate = MA2N_getHistoryCandidateByResponseId_(responseId);
  MA2N_requireNeedsReviewState_(candidate.responseId);
  MA2N_validateProductionCandidate_(candidate);
  const plan = MA2N_prepareSyncPlan_(candidate);
  const result = {
    responseId: plan.form.responseId,
    clientId: plan.client.clientId,
    phase: plan.phase.label,
    scoreTotal: plan.scoreTotal,
    googleTotal: plan.googleResult.totalScore,
    totalsMatch: plan.scoreTotal === plan.googleResult.totalScore,
    plannedAction: plan.plannedAction,
    existingPageId: plan.existingPageId || ''
  };
  console.log(JSON.stringify(result));
  return result;
}

/** Response IDを明示した1件だけを手動復旧としてupsertする。 */
function MA2N_syncMetabolicResponseByIdForManualRecovery(responseId) {
  const lock = LockService.getUserLock();
  if (!lock.tryLock(MA2N_CONFIG_.LOCK_WAIT_MILLISECONDS)) {
    throw new Error('MA2N_LOCK_TIMEOUT: 別のMA2N同期処理が実行中です。');
  }

  let candidate = null;
  let plan = null;
  let attemptCount = 1;
  let recoveryStarted = false;
  try {
    MA2N_requireProductionSyncLogSchema_();
    candidate = MA2N_getHistoryCandidateByResponseId_(responseId);
    const previous = MA2N_requireNeedsReviewState_(candidate.responseId);
    attemptCount = Number(previous && previous.attemptCount || 0) + 1;
    recoveryStarted = true;
    MA2N_validateProductionCandidate_(candidate);
    plan = MA2N_prepareSyncPlan_(candidate);
    const syncResult = MA2N_executeUpsert_(plan);
    MA2N_appendSyncLog_(plan, syncResult, null, {
      state: 'SUCCESS',
      attemptCount: attemptCount,
      errorClass: '',
      httpStatus: 0,
      notionErrorCode: '',
      durationMs: 0
    });
    const result = {
      responseId: plan.form.responseId,
      clientId: plan.client.clientId,
      action: syncResult.action,
      pageId: syncResult.pageId,
      state: 'SUCCESS',
      attemptCount: attemptCount
    };
    console.log(JSON.stringify(result));
    return result;
  } catch (error) {
    if (candidate && recoveryStarted) {
      const classified = MA2N_classifySyncError_(error);
      MA2N_appendSyncLog_(plan || candidate, null, error, {
        state: 'NEEDS_REVIEW',
        attemptCount: attemptCount,
        errorClass: classified.errorClass,
        httpStatus: classified.httpStatus,
        notionErrorCode: classified.notionErrorCode,
        durationMs: 0
      });
    }
    throw error;
  } finally {
    lock.releaseLock();
  }
}

/** MA2履歴からResponse ID完全一致の代謝SUCCESS候補を1件だけ復元する。 */
function MA2N_getHistoryCandidateByResponseId_(responseId) {
  const targetResponseId = String(responseId || '').trim();
  if (!targetResponseId) {
    throw new Error('FORM_RESPONSE_ID_EMPTY: Form Response IDを指定してください。');
  }

  const historySheet = MA2_getContext_().historySheet;
  if (historySheet.getLastRow() < 2) {
    throw new Error('FORM_RESPONSE_ID_NOT_FOUND: MA2履歴にResponse IDがありません。');
  }
  const rows = historySheet.getRange(
    2,
    1,
    historySheet.getLastRow() - 1,
    16
  ).getValues();
  const matches = [];
  rows.forEach((row, index) => {
    if (String(row[3] || '').trim() !== targetResponseId) return;
    matches.push({
      historyRow: index + 2,
      processedAt: row[0],
      surveyKey: String(row[1] || ''),
      responseId: String(row[3] || '').trim(),
      responseTimestamp: row[4],
      historyClientName: String(row[5] || '').trim(),
      clientRow: row[7],
      roundKey: String(row[8] || ''),
      supportSheetId: MA2N_extractSpreadsheetId_(row[11]),
      historyResult: String(row[13] || '')
    });
  });

  if (matches.length === 0) {
    throw new Error('FORM_RESPONSE_ID_NOT_FOUND: MA2履歴にResponse IDがありません。');
  }
  if (matches.length > 1) {
    throw new Error('FORM_RESPONSE_ID_DUPLICATE: MA2履歴に同じResponse IDが複数あります。');
  }

  const candidate = matches[0];
  if (candidate.surveyKey !== MA2N_CONFIG_.SURVEY_KEY) {
    throw new Error('SURVEY_TYPE_MISMATCH: METABOLISM履歴ではありません。');
  }
  if (candidate.historyResult !== MA2N_CONFIG_.HISTORY_RESULT_SUCCESS) {
    throw new Error('HISTORY_RESULT_NOT_SUCCESS: MA2履歴がSUCCESSではありません。');
  }
  return candidate;
}

/** 指定Response IDの最新同期状態がNEEDS_REVIEWであることを要求する。 */
function MA2N_requireNeedsReviewState_(responseId) {
  const state = MA2N_buildSyncStateIndex_()[responseId];
  if (!state) {
    throw new Error('SYNC_STATE_NOT_FOUND: 同期ログにResponse IDの状態がありません。');
  }
  if (state.state !== 'NEEDS_REVIEW') {
    throw new Error(
      'SYNC_STATE_NOT_NEEDS_REVIEW: 最新同期状態がNEEDS_REVIEWではありません。'
    );
  }
  return state;
}

/**
 * 最新のGOOGLE_CLIENT_ROW_MISMATCHと、現在のMA2履歴を読み取り専用で照合する。
 * 個人名・回答内容・Notionデータは取得・出力しない。
 */
function MA2N_inspectLatestProductionErrorCandidate() {
  const spreadsheetId = String(
    PropertiesService.getScriptProperties().getProperty(
      MA2_CONFIG.PROPERTY_MASTER_SPREADSHEET_ID
    ) || ''
  ).trim();
  if (!spreadsheetId) {
    throw new Error('SCRIPT_PROPERTY_MISSING: ' + MA2_CONFIG.PROPERTY_MASTER_SPREADSHEET_ID);
  }

  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const syncLogSheet = spreadsheet.getSheetByName(MA2N_CONFIG_.SYNC_LOG_SHEET_NAME);
  const historySheet = spreadsheet.getSheetByName(MA2_CONFIG.HISTORY_SHEET_NAME);
  if (!syncLogSheet) throw new Error('SYNC_LOG_SHEET_MISSING: 同期ログシートがありません。');
  if (!historySheet) throw new Error('HISTORY_SHEET_MISSING: 月次アンケート履歴シートがありません。');

  const syncLastRow = syncLogSheet.getLastRow();
  let syncLogRow = 0;
  let responseId = '';
  if (syncLastRow >= 2) {
    const syncRows = syncLogSheet.getRange(2, 1, syncLastRow - 1, 10).getValues();
    for (let index = syncRows.length - 1; index >= 0; index--) {
      if (String(syncRows[index][9] || '').trim() === 'GOOGLE_CLIENT_ROW_MISMATCH') {
        syncLogRow = index + 2;
        responseId = String(syncRows[index][1] || '').trim();
        break;
      }
    }
  }
  if (!syncLogRow || !responseId) {
    throw new Error('DIAGNOSTIC_TARGET_NOT_FOUND: GOOGLE_CLIENT_ROW_MISMATCHログがありません。');
  }

  const matches = [];
  const historyLastRow = historySheet.getLastRow();
  if (historyLastRow >= 2) {
    const historyRows = historySheet.getRange(2, 1, historyLastRow - 1, 16).getValues();
    historyRows.forEach((row, index) => {
      if (String(row[3] || '').trim() !== responseId) return;
      matches.push({ historyRow: index + 2, values: row });
    });
  }

  if (matches.length === 0) {
    const missing = {
      syncLogRow: syncLogRow,
      responseId: responseId,
      historyFound: false,
      historyMatchCount: 0,
      candidateRecoverable: false
    };
    console.log(JSON.stringify(missing));
    return missing;
  }

  if (matches.length !== 1) {
    const ambiguous = {
      syncLogRow: syncLogRow,
      responseId: responseId,
      historyFound: true,
      historyMatchCount: matches.length,
      candidateRecoverable: false
    };
    console.log(JSON.stringify(ambiguous));
    return ambiguous;
  }

  const match = matches[0];
  const row = match.values;
  const processedAt = MA2N_isValidDate_(row[0])
    ? row[0].toISOString()
    : String(row[0] || '');
  const found = {
    syncLogRow: syncLogRow,
    responseId: responseId,
    historyFound: true,
    historyMatchCount: 1,
    historyRow: match.historyRow,
    clientRow: row[7],
    supportSheetId: MA2N_extractSpreadsheetId_(row[11]),
    historyResult: String(row[13] || ''),
    processedAt: processedAt
  };
  console.log(JSON.stringify(found));
  return found;
}

/** 将来のバッチ入口。トリガーはこのファイルでは作成しない。 */
function MA2N_syncPendingMetabolicResponses() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(MA2N_CONFIG_.LOCK_WAIT_MILLISECONDS)) {
    throw new Error('MA2N_LOCK_TIMEOUT: 別の同期処理が実行中です。');
  }

  let candidates;
  try {
    MA2N_requireSyncLogSheet_();
    candidates = MA2N_getPendingHistoryRows_({ includeSynced: false });
  } finally {
    lock.releaseLock();
  }

  const summary = { targetCount: candidates.length, successCount: 0, errorCount: 0 };
  candidates.forEach(candidate => {
    try {
      const plan = MA2N_prepareSyncPlan_(candidate);
      const result = MA2N_executeUpsert_(plan);
      MA2N_appendSyncLog_(plan, result, null);
      summary.successCount++;
    } catch (error) {
      MA2N_appendSyncLog_(candidate, null, error);
      summary.errorCount++;
    }
  });
  return summary;
}

/** 承認後に一度だけ手動実行し、専用ログシートを準備する。 */
function MA2N_setupSyncLog() {
  const spreadsheet = MA2_getMasterSpreadsheet_();
  let sheet = spreadsheet.getSheetByName(MA2N_CONFIG_.SYNC_LOG_SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(MA2N_CONFIG_.SYNC_LOG_SHEET_NAME);
  }
  const headers = MA2N_getSyncLogHeaders_();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#d9eaf7');
  sheet.setFrozenRows(1);
}

function MA2N_getPendingHistoryRows_(options) {
  const opts = options || {};
  const context = MA2_getContext_();
  const sheet = context.historySheet;
  if (sheet.getLastRow() < 2) return [];

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 16).getValues();
  const syncedKeys = opts.includeSynced ? {} : MA2N_getSuccessfullySyncedResponseIds_();
  const candidates = rows.map((row, index) => ({
    historyRow: index + 2,
    processedAt: row[0],
    surveyKey: String(row[1] || ''),
    responseId: String(row[3] || '').trim(),
    responseTimestamp: row[4],
    historyClientName: String(row[5] || '').trim(),
    clientRow: row[7],
    roundKey: String(row[8] || ''),
    supportSheetId: MA2N_extractSpreadsheetId_(row[11]),
    historyResult: String(row[13] || '')
  })).filter(item =>
    item.surveyKey === MA2N_CONFIG_.SURVEY_KEY &&
    item.historyResult === MA2N_CONFIG_.HISTORY_RESULT_SUCCESS &&
    !syncedKeys[item.responseId]
  ).sort((a, b) => MA2N_dateTime_(b.processedAt) - MA2N_dateTime_(a.processedAt));

  return opts.limit ? candidates.slice(0, opts.limit) : candidates;
}

function MA2N_getProductionCandidates_() {
  const now = new Date();
  const states = MA2N_buildSyncStateIndex_();
  const seen = {};
  return MA2N_getPendingHistoryRows_({ includeSynced: true }).filter(candidate => {
    if (!candidate.responseId || seen[candidate.responseId]) return false;
    seen[candidate.responseId] = true;

    const previous = states[candidate.responseId];
    if (!previous) {
      candidate.previousAttemptCount = 0;
      return true;
    }
    if (previous.state === 'SUCCESS' || previous.state === 'NEEDS_REVIEW') return false;
    if (previous.state !== 'RETRY') return false;
    if (previous.attemptCount >= MA2N_CONFIG_.PRODUCTION_MAX_ATTEMPTS) return false;
    if (MA2N_isValidDate_(previous.nextRetryAt) && previous.nextRetryAt.getTime() > now.getTime()) return false;

    candidate.previousAttemptCount = previous.attemptCount;
    return true;
  }).sort((a, b) => MA2N_dateTime_(a.processedAt) - MA2N_dateTime_(b.processedAt));
}

function MA2N_validateProductionCandidate_(candidate) {
  if (!candidate.responseId) throw new Error('FORM_RESPONSE_ID_EMPTY: Form Response IDが空欄です。');
  if (!MA2N_isValidDate_(candidate.responseTimestamp)) {
    throw new Error('FORM_RESPONSE_TIMESTAMP_INVALID: 回答日時が不正です。');
  }
  const clientRow = Number(candidate.clientRow);
  if (!Number.isInteger(clientRow) || clientRow < MA2_CONFIG.MASTER_START_ROW) {
    throw new Error('GOOGLE_CLIENT_ROW_INVALID: クライアントマスター行が不正です。');
  }
  if (!candidate.supportSheetId) {
    throw new Error('GOOGLE_SUPPORT_SHEET_ID_EMPTY: MA2履歴のSupport Sheet IDが空欄です。');
  }
  MA2N_getPhase_(candidate.roundKey);
}

function MA2N_buildSyncStateIndex_() {
  const sheet = MA2N_requireSyncLogSheet_();
  if (sheet.getLastRow() < 2) return {};
  const values = sheet.getRange(
    2,
    1,
    sheet.getLastRow() - 1,
    MA2N_getSyncLogHeaders_().length
  ).getValues();
  const states = {};
  values.forEach(row => {
    const responseId = String(row[1] || '').trim();
    if (!responseId) return;
    let state = String(row[11] || '').trim();
    if (!state) {
      if (String(row[6] || '') === 'SUCCESS') state = 'SUCCESS';
      else if (String(row[6] || '') === 'ERROR') state = 'NEEDS_REVIEW';
    }
    if (!['SUCCESS', 'RETRY', 'NEEDS_REVIEW'].includes(state)) return;

    const attemptCount = Number(row[12]);
    const rawNextRetryAt = row[13];
    const parsedNextRetryAt = MA2N_isValidDate_(rawNextRetryAt)
      ? rawNextRetryAt
      : new Date(String(rawNextRetryAt || ''));
    states[responseId] = {
      state: state,
      attemptCount: isFinite(attemptCount) && attemptCount > 0 ? attemptCount : 1,
      nextRetryAt: MA2N_isValidDate_(parsedNextRetryAt) ? parsedNextRetryAt : null,
      syncKey: String(row[5] || '').trim()
    };
  });
  return states;
}

function MA2N_getMetabolismFormResponse_(candidate) {
  const form = MA2_openFormForRead_(MA2_getMetabolismFormId_());
  let response = null;
  if (candidate.responseId) {
    try { response = form.getResponse(candidate.responseId); } catch (error) { response = null; }
  }
  if (!response && MA2N_isValidDate_(candidate.responseTimestamp)) {
    const targetTime = candidate.responseTimestamp.getTime();
    const matches = form.getResponses().filter(item => item.getTimestamp().getTime() === targetTime);
    if (matches.length === 1) response = matches[0];
    if (matches.length > 1) throw new Error('FORM_RESPONSE_AMBIGUOUS: 同一時刻の回答が複数あります。');
  }
  if (!response) throw new Error('FORM_RESPONSE_NOT_FOUND: 元フォーム回答を取得できません。');

  const responseId = MA2_getResponseId_(response);
  const timestamp = response.getTimestamp();
  if (!responseId && !MA2N_isValidDate_(timestamp)) {
    throw new Error('SYNC_IDENTITY_MISSING: 回答IDと回答日時を取得できません。');
  }
  return { response: response, responseId: responseId, timestamp: timestamp, answers: MA2_formResponseToMap_(response) };
}

function MA2N_getGoogleClientIdentity_(candidate) {
  const context = MA2_getContext_();
  const masterSheet = context.masterSheet;
  const clientRow = Number(candidate.clientRow);
  if (!Number.isInteger(clientRow) || clientRow < MA2_CONFIG.MASTER_START_ROW) {
    throw new Error('GOOGLE_CLIENT_ROW_INVALID: クライアントマスター行が不正です。');
  }
  if (clientRow > masterSheet.getLastRow()) {
    throw new Error('GOOGLE_CLIENT_ROW_OUT_OF_RANGE: クライアントマスター行が現在の範囲外です。');
  }

  const headers = masterSheet.getRange(1, 1, 1, Math.max(masterSheet.getLastColumn(), 1)).getDisplayValues()[0];
  const clientIdHeader = MA2N_normalizeLabel_(MA2N_CONFIG_.GOOGLE_CLIENT_ID_HEADER);
  const clientIdColumns = [];
  headers.forEach((header, index) => {
    if (MA2N_normalizeLabel_(header) === clientIdHeader) clientIdColumns.push(index + 1);
  });
  if (!clientIdColumns.length) {
    throw new Error('GOOGLE_CLIENT_ID_HEADER_NOT_FOUND: クライアントマスターに顧客IDヘッダーがありません。');
  }
  if (clientIdColumns.length > 1) {
    throw new Error('GOOGLE_CLIENT_ID_HEADER_DUPLICATE: クライアントマスターに顧客IDヘッダーが複数あります。');
  }
  if (clientIdColumns[0] !== MA2N_CONFIG_.GOOGLE_CLIENT_ID_COLUMN) {
    throw new Error('GOOGLE_CLIENT_ID_COLUMN_MISMATCH: 顧客IDヘッダーがD列にありません。');
  }

  const clientId = String(masterSheet.getRange(clientRow, clientIdColumns[0]).getDisplayValue() || '').trim();
  if (!clientId) throw new Error('GOOGLE_CLIENT_ID_EMPTY: Google Client IDが空欄です。');

  const supportSheetId = MA2_getSpreadsheetIdFromCell_(masterSheet.getRange(
    clientRow,
    MA2_CONFIG.MASTER_COLUMNS.SUPPORT_REPORT
  ));
  if (!supportSheetId || !candidate.supportSheetId) {
    throw new Error('GOOGLE_SUPPORT_SHEET_ID_EMPTY: Google Support Sheet IDが空欄です。');
  }
  if (supportSheetId !== candidate.supportSheetId) {
    throw new Error('GOOGLE_CLIENT_ROW_MISMATCH: 履歴行と現在のクライアントマスター行が一致しません。');
  }

  return {
    clientId: clientId,
    clientName: String(masterSheet.getRange(
      clientRow,
      MA2_CONFIG.MASTER_COLUMNS.CLIENT_NAME
    ).getDisplayValue() || '').trim(),
    historyClientName: candidate.historyClientName,
    supportSheetId: supportSheetId,
    clientRow: clientRow
  };
}

function MA2N_resolveNotionClient_(googleClient) {
  if (!googleClient.clientId) throw new Error('GOOGLE_CLIENT_ID_EMPTY: Google Client IDが空欄です。');
  if (!googleClient.supportSheetId) throw new Error('GOOGLE_SUPPORT_SHEET_ID_EMPTY: Google Support Sheet IDが空欄です。');
  let cache = MA2N_buildClientsCache_(false);
  let matches = cache[googleClient.clientId] || [];
  if (!matches.length ||
      (matches.length === 1 && matches[0].supportSheetId !== googleClient.supportSheetId)) {
    cache = MA2N_buildClientsCache_(true);
    matches = cache[googleClient.clientId] || [];
  }
  if (!matches.length) throw new Error('NOTION_CLIENT_ID_NOT_FOUND: Client IDに一致するClientがありません。');
  if (matches.length > 1) throw new Error('NOTION_CLIENT_ID_DUPLICATE: 同じClient IDのClientが複数あります。');

  const client = matches[0];
  if (client.clientId !== googleClient.clientId) {
    throw new Error('CLIENT_ID_MISMATCH: GoogleとNotionのClient IDが一致しません。');
  }
  if (!client.supportSheetId) {
    throw new Error('NOTION_SUPPORT_SHEET_ID_EMPTY: Notion Support Sheet IDが空欄です。');
  }
  if (client.supportSheetId !== googleClient.supportSheetId) {
    throw new Error('SUPPORT_SHEET_ID_MISMATCH: GoogleとNotionのSupport Sheet IDが一致しません。');
  }

  const googleName = MA2_normalizeName_(googleClient.clientName);
  const notionName = MA2_normalizeName_(client.clientName);
  const historyName = MA2_normalizeName_(googleClient.historyClientName);
  if (googleName !== notionName ||
      (historyName && historyName !== googleName)) {
    console.warn(JSON.stringify({
      warning: 'CLIENT_NAME_MISMATCH_WARNING',
      clientId: googleClient.clientId
    }));
    client.warnings = ['CLIENT_NAME_MISMATCH_WARNING'];
  } else {
    client.warnings = [];
  }
  return client;
}

function MA2N_buildClientsCache_(forceRefresh) {
  const cacheService = CacheService.getScriptCache();
  const cacheKey = 'MA2N_CLIENTS_BY_CLIENT_ID_V2';
  if (forceRefresh) cacheService.remove(cacheKey);
  const cached = cacheService.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const map = {};
  let cursor = '';
  do {
    const body = { page_size: 100 };
    if (cursor) body.start_cursor = cursor;
    const result = MA2N_requestNotion_('post', '/data_sources/' + MA2N_CONFIG_.CLIENTS_DATA_SOURCE_ID + '/query', body);
    (result.results || []).forEach(page => {
      const clientIdProperty = page.properties[MA2N_CONFIG_.CLIENT_ID_PROPERTY];
      if (!clientIdProperty || clientIdProperty.type !== 'title') {
        throw new Error('NOTION_CLIENT_ID_PROPERTY_INVALID: Notion Client IDがtitle型ではありません。');
      }
      const supportSheetId = MA2N_extractSpreadsheetId_(MA2N_readNotionText_(page.properties[MA2N_CONFIG_.SUPPORT_SHEET_ID_PROPERTY]));
      const clientId = MA2N_readNotionTitle_(clientIdProperty);
      const clientName = MA2N_readNotionText_(page.properties[MA2N_CONFIG_.CLIENT_NAME_PROPERTY]).trim();
      if (!clientId) return;
      if (!map[clientId]) map[clientId] = [];
      map[clientId].push({
        pageId: page.id,
        clientId: clientId,
        supportSheetId: supportSheetId,
        clientName: clientName
      });
    });
    cursor = result.has_more ? String(result.next_cursor || '') : '';
  } while (cursor);

  const serialized = JSON.stringify(map);
  if (serialized.length < 95000) cacheService.put(cacheKey, serialized, MA2N_CONFIG_.CLIENT_CACHE_SECONDS);
  return map;
}

function MA2N_scoreMetabolicAnswer_(itemKey, answer) {
  if (String(answer || '').trim() === '') return { ok: false, error: 'ANSWER_EMPTY' };
  const ruleKey = ['異常な空腹感', 'お腹が張る', '食欲がわかない', '肌の調子が悪い', '貧血症状', '冷え性の症状', 'むくみ症状'].includes(itemKey)
    ? '症状共通' : itemKey;
  const rules = MA2N_SCORE_RULES_[ruleKey];
  if (!rules) return { ok: false, error: 'SCORE_RULE_NOT_FOUND' };
  const normalized = MA2N_normalizeAnswer_(answer);
  const matches = rules.filter(rule => rule.aliases.some(alias => MA2N_normalizeAnswer_(alias) === normalized));
  if (matches.length !== 1) return { ok: false, error: 'UNSCORABLE_ANSWER' };
  return { ok: true, score: matches[0].score };
}

function MA2N_readGoogleResult_(supportSheetId, roundKey) {
  const phase = MA2N_getPhase_(roundKey);
  const surveyConfig = MA2_CONFIG.SURVEYS.METABOLISM;
  const valueColumn = surveyConfig.targetColumns[roundKey];
  if (!valueColumn) throw new Error('GOOGLE_PHASE_COLUMN_NOT_FOUND: フェーズ列がありません。');
  const spreadsheet = SpreadsheetApp.openById(supportSheetId);
  const sheet = spreadsheet.getSheetByName(MA2N_CONFIG_.SUPPORT_RESULT_SHEET_NAME);
  if (!sheet) throw new Error('GOOGLE_RESULT_SHEET_NOT_FOUND: 記録の比較シートがありません。');
  const labels = MA2N_buildUniqueLabelMap_(sheet, surveyConfig.targetLabelColumn);
  const result = { phase: phase, totalScore: null, evaluation: '', judgment: '' };
  [
    { label: '合計点', field: 'totalScore', number: true },
    { label: '評価', field: 'evaluation' },
    { label: '判定', field: 'judgment' }
  ].forEach(definition => {
    const row = labels[MA2N_normalizeLabel_(definition.label)];
    if (!row) throw new Error('GOOGLE_RESULT_LABEL_NOT_FOUND: ' + definition.label);
    const cell = sheet.getRange(row, valueColumn);
    const raw = cell.getValue();
    const display = String(cell.getDisplayValue() || '').trim();
    if (definition.number) {
      const value = typeof raw === 'number' ? raw : Number(MA2N_normalizeNumericText_(display));
      if (!isFinite(value)) throw new Error('GOOGLE_TOTAL_INVALID: 合計点を数値で取得できません。');
      result[definition.field] = value;
    } else {
      if (!display) throw new Error('GOOGLE_RESULT_EMPTY: ' + definition.label);
      result[definition.field] = display;
    }
  });
  return result;
}

function MA2N_buildMetabolicPayload_(data) {
  const properties = {
    '記録名': { title: [{ text: { content: data.client.clientId + '｜代謝チェック｜' + data.phase.label } }] },
    'Client': { relation: [{ id: data.client.pageId }] },
    '測定日': { date: { start: Utilities.formatDate(data.form.timestamp, MA2N_CONFIG_.TIME_ZONE, "yyyy-MM-dd'T'HH:mm:ssXXX") } },
    'フェーズ': { select: { name: data.phase.label } },
    '経過月': { number: data.phase.elapsedMonth },
    'Sync Key': { rich_text: [{ text: { content: data.syncKey } }] },
    '合計点': { number: data.googleResult.totalScore },
    '評価': { rich_text: [{ text: { content: data.googleResult.evaluation } }] },
    '判定': { rich_text: [{ text: { content: data.googleResult.judgment } }] }
  };
  data.items.forEach(item => {
    properties[item.answerProperty] = { rich_text: [{ text: { content: item.answer } }] };
    properties[item.scoreProperty] = { number: item.score };
  });
  return { properties: properties };
}

function MA2N_buildSyncKey_(clientId, responseId, timestamp) {
  if (!clientId) throw new Error('CLIENT_ID_EMPTY: Notion Client IDが空欄です。');
  if (responseId) return 'METABOLIC|' + clientId + '|' + responseId;
  if (MA2N_isValidDate_(timestamp)) {
    return 'METABOLIC|' + clientId + '|' + Utilities.formatDate(timestamp, MA2N_CONFIG_.TIME_ZONE, "yyyy-MM-dd'T'HH:mm:ssXXX");
  }
  throw new Error('SYNC_IDENTITY_MISSING: 回答IDと回答日時を取得できません。');
}

function MA2N_findBySyncKey_(syncKey) {
  const result = MA2N_requestNotion_('post', '/data_sources/' + MA2N_CONFIG_.METABOLIC_DATA_SOURCE_ID + '/query', {
    filter: { property: MA2N_CONFIG_.SYNC_KEY_PROPERTY, rich_text: { equals: syncKey } },
    page_size: 3
  });
  const matches = result.results || [];
  if (matches.length > 1) throw new Error('DUPLICATE_SYNC_KEY: 同一Sync Keyが複数存在します。');
  return matches;
}

function MA2N_createMetabolicPage_(payload) {
  return MA2N_requestNotion_('post', '/pages', {
    parent: { type: 'data_source_id', data_source_id: MA2N_CONFIG_.METABOLIC_DATA_SOURCE_ID },
    properties: payload.properties
  });
}

function MA2N_updateMetabolicPage_(pageId, payload) {
  return MA2N_requestNotion_('patch', '/pages/' + pageId, { properties: payload.properties });
}

function MA2N_requestNotion_(method, path, body) {
  const token = String(PropertiesService.getScriptProperties().getProperty(MA2N_CONFIG_.NOTION_TOKEN_PROPERTY) || '').trim();
  if (!token) throw new Error('SCRIPT_PROPERTY_MISSING: ' + MA2N_CONFIG_.NOTION_TOKEN_PROPERTY);
  return MA2N_retryNotionRequest_(method, path, body, token);
}

function MA2N_retryNotionRequest_(method, path, body, token) {
  let retryCount = 0;
  const isCreateRequest = String(method || '').toLowerCase() === 'post' && path === '/pages';
  while (true) {
    const options = {
      method: method,
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + token, 'Notion-Version': MA2N_CONFIG_.NOTION_VERSION },
      muteHttpExceptions: true
    };

    if (body !== undefined && body !== null) {
      options.payload = JSON.stringify(body);
    }

    let response;
    try {
      response = UrlFetchApp.fetch(
        MA2N_CONFIG_.NOTION_BASE_URL + path,
        options
      );
    } catch (error) {
      const fetchError = new Error('URL_FETCH_ERROR: UrlFetchApp.fetchでHTTP応答前の例外が発生しました。');
      if (retryCount >= MA2N_CONFIG_.MAX_RETRIES) throw fetchError;
      const wait = MA2N_CONFIG_.BASE_RETRY_MILLISECONDS * Math.pow(2, retryCount);
      Utilities.sleep(wait);
      if (isCreateRequest) {
        fetchError.ma2nWaitApplied = true;
        throw fetchError;
      }
      retryCount++;
      continue;
    }
    const status = response.getResponseCode();
    const text = response.getContentText();
    if (status >= 200 && status < 300) {
      const parsed = text ? JSON.parse(text) : {};
      if (parsed && typeof parsed === 'object') parsed.__ma2nRetryCount = retryCount;
      return parsed;
    }
    const retryable = status === 429 || status >= 500;
    if (!retryable || retryCount >= MA2N_CONFIG_.MAX_RETRIES) {
      throw new Error('NOTION_HTTP_' + status + ': ' + MA2N_safeApiError_(text));
    }
    const headers = response.getAllHeaders();
    const retryAfter = Number(headers['Retry-After'] || headers['retry-after'] || 0);
    const wait = status === 429 && retryAfter > 0
      ? retryAfter * 1000
      : MA2N_CONFIG_.BASE_RETRY_MILLISECONDS * Math.pow(2, retryCount);
    Utilities.sleep(wait);
    if (isCreateRequest) {
      const createError = new Error('NOTION_HTTP_' + status + ': ' + MA2N_safeApiError_(text));
      createError.ma2nWaitApplied = true;
      throw createError;
    }
    retryCount++;
  }
}

function MA2N_appendSyncLog_(context, result, error, metadata) {
  const sheet = MA2N_requireSyncLogSheet_();
  const source = context || {};
  const meta = metadata || {};
  const classified = error ? MA2N_classifySyncError_(error) : null;
  const state = meta.state || (error ? classified.state : 'SUCCESS');
  sheet.appendRow([
    new Date(), source.responseId || (source.form && source.form.responseId) || '',
    source.clientId || (source.client && source.client.clientId) || '', source.supportSheetId || '',
    source.roundKey || '', source.syncKey || '', error ? 'ERROR' : 'SUCCESS',
    result ? result.action : 'ERROR', result ? result.pageId : '',
    error ? MA2N_errorType_(error) : '', result ? result.retryCount || 0 : 0,
    state, Number(meta.attemptCount || 1), meta.nextRetryAt || '',
    meta.errorClass || (classified ? classified.errorClass : ''),
    Number(meta.httpStatus || (classified ? classified.httpStatus : 0) || 0),
    meta.notionErrorCode || (classified ? classified.notionErrorCode : ''),
    meta.workerExecutionId || '', Number(meta.durationMs || 0)
  ]);
}

function MA2N_prepareSyncPlan_(candidate) {
  if (!candidate.supportSheetId) throw new Error('GOOGLE_SUPPORT_SHEET_ID_EMPTY: MA2履歴のSupport Sheet IDが空欄です。');
  const phase = MA2N_getPhase_(candidate.roundKey);
  const googleClient = MA2N_getGoogleClientIdentity_(candidate);
  const client = MA2N_resolveNotionClient_(googleClient);
  const form = MA2N_getMetabolismFormResponse_(candidate);
  const items = MA2N_CONFIG_.ITEMS.map(definition => {
    const answer = MA2N_getAnswer_(form.answers, definition.key);
    const scored = MA2N_scoreMetabolicAnswer_(definition.key, answer);
    if (!scored.ok) throw new Error('UNSCORABLE_ANSWER: ' + definition.key + ' (' + scored.error + ')');
    return Object.assign({}, definition, { answer: answer, score: scored.score });
  });
  const scoreTotal = items.reduce((sum, item) => sum + item.score, 0);
  const googleResult = MA2N_readGoogleResult_(candidate.supportSheetId, candidate.roundKey);
  if (scoreTotal !== googleResult.totalScore) {
    throw new Error('SCORE_TOTAL_MISMATCH: 採点合計=' + scoreTotal + ' / Google合計=' + googleResult.totalScore);
  }
  const syncKey = MA2N_buildSyncKey_(client.clientId, form.responseId, form.timestamp);
  const matches = MA2N_findBySyncKey_(syncKey);
  const plan = Object.assign({}, candidate, {
    form: form, client: client, clientId: client.clientId, phase: phase,
    items: items, scoreTotal: scoreTotal, googleResult: googleResult,
    syncKey: syncKey, existingPageId: matches.length === 1 ? matches[0].id : '',
    plannedAction: matches.length === 1 ? 'UPDATE' : 'CREATE'
  });
  plan.payload = MA2N_buildMetabolicPayload_(plan);
  return plan;
}

function MA2N_executeUpsert_(plan) {
  if (plan.existingPageId) {
    const updated = MA2N_updateMetabolicPage_(plan.existingPageId, plan.payload);
    return {
      action: 'UPDATE',
      pageId: updated.id || plan.existingPageId,
      retryCount: Number(updated.__ma2nRetryCount || 0)
    };
  }

  try {
    const created = MA2N_createMetabolicPage_(plan.payload);
    return {
      action: 'CREATE',
      pageId: created.id || '',
      retryCount: 0
    };
  } catch (firstError) {
    const classified = MA2N_classifySyncError_(firstError);
    if (classified.state !== 'RETRY') throw firstError;
    if (!firstError.ma2nWaitApplied) Utilities.sleep(MA2N_CONFIG_.BASE_RETRY_MILLISECONDS);

    const firstReconciliation = MA2N_findBySyncKey_(plan.syncKey);
    if (firstReconciliation.length === 1) {
      return { action: 'CREATE', pageId: firstReconciliation[0].id, retryCount: 0 };
    }

    try {
      const retried = MA2N_createMetabolicPage_(plan.payload);
      return { action: 'CREATE', pageId: retried.id || '', retryCount: 1 };
    } catch (secondError) {
      const secondClassified = MA2N_classifySyncError_(secondError);
      if (secondClassified.state !== 'RETRY') throw secondError;
      if (!secondError.ma2nWaitApplied) Utilities.sleep(MA2N_CONFIG_.BASE_RETRY_MILLISECONDS);

      const secondReconciliation = MA2N_findBySyncKey_(plan.syncKey);
      if (secondReconciliation.length === 1) {
        return { action: 'CREATE', pageId: secondReconciliation[0].id, retryCount: 1 };
      }
      throw secondError;
    }
  }
}

function MA2N_toSafeDryRunResult_(plan) {
  const scores = {};
  plan.items.forEach(item => { scores[item.key] = item.score; });
  return {
    result: 'OK', historyRow: plan.historyRow, responseId: plan.form.responseId || '(timestamp fallback)',
    clientId: plan.client.clientId, supportSheetId: plan.supportSheetId,
    phase: plan.phase.label, measurementDate: Utilities.formatDate(plan.form.timestamp, MA2N_CONFIG_.TIME_ZONE, "yyyy-MM-dd'T'HH:mm:ssXXX"),
    syncKey: plan.syncKey, answersAvailable: plan.items.length === 13,
    scores: scores, scoreTotal: plan.scoreTotal, googleTotal: plan.googleResult.totalScore,
    totalsMatch: plan.scoreTotal === plan.googleResult.totalScore,
    evaluation: plan.googleResult.evaluation, judgment: plan.googleResult.judgment,
    plannedAction: plan.plannedAction, existingPageId: plan.existingPageId || ''
  };
}

function MA2N_buildDryRunError_(candidate, error) {
  return { result: 'ERROR', historyRow: candidate.historyRow || '', responseId: candidate.responseId || '', supportSheetId: candidate.supportSheetId || '', errorType: MA2N_errorType_(error), message: error.message || String(error) };
}

function MA2N_getSuccessfullySyncedResponseIds_() {
  const sheet = MA2_getMasterSpreadsheet_().getSheetByName(MA2N_CONFIG_.SYNC_LOG_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return {};
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, MA2N_getSyncLogHeaders_().length).getDisplayValues();
  const result = {};
  values.forEach(row => { if (row[6] === 'SUCCESS' && row[1]) result[row[1]] = true; });
  return result;
}

function MA2N_getSyncLogHeaders_() {
  return [
    '実行日時', 'Form Response ID', 'Client ID', 'Support Sheet ID', 'フェーズ',
    'Sync Key', '処理結果', '処理種別', 'Notion page ID', 'エラー種別', '再試行回数',
    'state', 'attemptCount', 'nextRetryAt', 'errorClass', 'httpStatus',
    'notionErrorCode', 'workerExecutionId', 'durationMs'
  ];
}

function MA2N_requireSyncLogSheet_() {
  const sheet = MA2_getMasterSpreadsheet_().getSheetByName(MA2N_CONFIG_.SYNC_LOG_SHEET_NAME);
  if (!sheet) throw new Error('SYNC_LOG_SHEET_MISSING: MA2N_setupSyncLogを承認後に実行してください。');
  return sheet;
}

function MA2N_requireProductionSyncLogSchema_() {
  const sheet = MA2N_requireSyncLogSheet_();
  const expected = MA2N_getSyncLogHeaders_();
  const actual = sheet.getRange(1, 1, 1, expected.length).getDisplayValues()[0];
  const valid = expected.every((header, index) => String(actual[index] || '').trim() === header);
  if (!valid) {
    throw new Error('SYNC_LOG_SCHEMA_OUTDATED: MA2N_setupSyncLogを再実行してログ列を更新してください。');
  }
  return sheet;
}

function MA2N_getPhase_(roundKey) {
  const phase = MA2N_CONFIG_.PHASES[roundKey];
  if (!phase) throw new Error('PHASE_UNSUPPORTED: ' + roundKey);
  return phase;
}

function MA2N_getAnswer_(answers, title) {
  const key = MA2_normalizeText_(title);
  if (!Object.prototype.hasOwnProperty.call(answers, key)) throw new Error('FORM_ITEM_MISSING: ' + title);
  return String(answers[key] || '').trim();
}

function MA2N_buildUniqueLabelMap_(sheet, labelColumn) {
  const values = sheet.getRange(1, labelColumn, Math.max(sheet.getLastRow(), 1), 1).getDisplayValues();
  const found = {};
  values.forEach((row, index) => {
    const key = MA2N_normalizeLabel_(row[0]);
    if (!key) return;
    if (found[key]) throw new Error('GOOGLE_RESULT_LABEL_DUPLICATE: ' + row[0]);
    found[key] = index + 1;
  });
  return found;
}

function MA2N_normalizeAnswer_(value) {
  return String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[\s\u3000、。,.・･:：;；「」『』()（）\[\]【】]/g, '')
    .replace(/[〜～~]/g, '〜').replace(/[／\/]/g, '／').trim();
}

function MA2N_normalizeLabel_(value) {
  return String(value || '').normalize('NFKC').replace(/[\s\u3000:：]/g, '').trim();
}

function MA2N_normalizeNumericText_(value) {
  return String(value || '').normalize('NFKC').replace(/[^0-9+\-.]/g, '');
}

function MA2N_extractSpreadsheetId_(value) {
  if (typeof MA2_extractSpreadsheetId_ === 'function') return MA2_extractSpreadsheetId_(value);
  const text = String(value || '').trim();
  const urlMatch = text.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (urlMatch) return urlMatch[1];
  return /^[a-zA-Z0-9_-]{20,}$/.test(text) ? text : '';
}

function MA2N_readNotionText_(property) {
  if (!property) return '';
  const values = property.rich_text || [];
  return values.map(item => item.plain_text || (item.text && item.text.content) || '').join('');
}

function MA2N_readNotionTitle_(property) {
  if (!property) return '';
  const values = property.title || [];
  return values.map(item => item.plain_text || (item.text && item.text.content) || '').join('').trim();
}

function MA2N_safeApiError_(text) {
  try {
    const parsed = JSON.parse(text || '{}');
    return String(parsed.code || '') + ' ' + String(parsed.message || '');
  } catch (error) {
    return String(text || '').slice(0, 300);
  }
}

function MA2N_errorType_(error) {
  const message = error && error.message ? error.message : String(error || 'UNKNOWN_ERROR');
  return message.split(':')[0].slice(0, 100);
}

function MA2N_classifySyncError_(error) {
  const message = error && error.message ? String(error.message) : String(error || 'UNKNOWN_ERROR');
  const errorType = MA2N_errorType_(error);
  const notionMatch = message.match(/^NOTION_HTTP_(\d{3}):\s*([a-z_]+)/i);
  const httpStatus = notionMatch ? Number(notionMatch[1]) : 0;
  const notionErrorCode = notionMatch ? String(notionMatch[2] || '').toLowerCase() : '';
  const retryableHttp = httpStatus === 429 || [500, 502, 503, 504].includes(httpStatus);
  const transientPattern = /URL_FETCH_ERROR|DEADLINE_EXCEEDED|INTERNAL|reading from storage|Service Spreadsheets failed|server error|temporarily unavailable/i;
  const globalFailure = errorType === 'SCRIPT_PROPERTY_MISSING' ||
    errorType === 'NOTION_CLIENT_ID_PROPERTY_INVALID' ||
    httpStatus === 401 || httpStatus === 403 || httpStatus === 404;

  if (retryableHttp || transientPattern.test(message)) {
    return {
      state: 'RETRY',
      errorClass: httpStatus ? 'NOTION_TRANSIENT' : 'GOOGLE_OR_NETWORK_TRANSIENT',
      httpStatus: httpStatus,
      notionErrorCode: notionErrorCode,
      globalFailure: false
    };
  }

  return {
    state: 'NEEDS_REVIEW',
    errorClass: globalFailure ? 'CONFIGURATION' : 'DATA_OR_CONFIGURATION',
    httpStatus: httpStatus,
    notionErrorCode: notionErrorCode,
    globalFailure: globalFailure
  };
}

function MA2N_getNextRetryAt_(attemptCount, baseDate) {
  const delays = { 1: 10, 2: 30, 3: 60, 4: 180 };
  const minutes = delays[Number(attemptCount)];
  if (!minutes) return '';
  return new Date(baseDate.getTime() + minutes * 60 * 1000);
}

function MA2N_isValidDate_(value) {
  return value instanceof Date && !isNaN(value.getTime());
}

function MA2N_dateTime_(value) {
  return MA2N_isValidDate_(value) ? value.getTime() : 0;
}
