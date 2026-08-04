/**
 * ============================================================================
 * 04_毎日ワーク回答連携.gs
 * KUROKO OS｜毎日ワーク回答連携 Version3
 * ============================================================================
 *
 * 【役割】
 * 1. 毎朝5時、クライアントマスターK列の開始日を確認する
 * 2. 開始日が当日以前で、P・Q・R列が揃っている未設定者について、
 *    回答用スプレッドシートを作成し、Googleフォームの回答先に設定する
 * 3. 1分ごとに全回答用スプレッドシートを確認する
 * 4. 新しく追加された回答だけを、R列のサポート日報へ反映する
 *
 * 【既存コードとの分離】
 * ・定数、関数、管理シート、プロパティキーはすべて DWV3_ で開始
 * ・00〜03の既存コードは変更しない
 * ・既存トリガーは削除・変更しない
 * ・クライアントごとのフォーム送信トリガーは作らない
 *
 * 【反映先】
 * 1〜30件目  ：1〜30日
 * 31〜60件目 ：31〜60日
 * 61〜90件目 ：61〜90日
 * 91件目以降：対象外
 */


/* ============================================================================
 * 1. 基本設定
 * ========================================================================== */

const DWV3_CONFIG = Object.freeze({
  MASTER_SHEET_NAME: 'クライアントマスター',
  MASTER_DATA_START_ROW: 2,

  // クライアントマスター列番号
  COL_CLIENT_NAME: 6,          // F列
  COL_START_DATE: 11,          // K列
  COL_CLIENT_FOLDER_URL: 16,   // P列
  COL_DAILY_WORK_FORM_URL: 17, // Q列
  COL_SUPPORT_REPORT_URL: 18,  // R列
  MASTER_REQUIRED_LAST_COLUMN: 18,

  // サポート日報
  DASHBOARD_SHEET_NAME: '記録ダッシュボード',
  DASHBOARD_CLIENT_CELL: 'C2',
  REPORT_SHEET_NAMES: ['1〜30日', '31〜60日', '61〜90日'],
  REPORT_HEADER_ROW: 1,
  REPORT_ITEM_COLUMN: 1,
  REPORT_ITEM_START_ROW: 2,
  REPORT_FIRST_RESPONSE_COLUMN: 2,
  RESPONSES_PER_SHEET: 30,
  MAX_RESPONSES: 90,

  // 回答用スプレッドシート
  RESPONSE_SHEET_NAMES: ['フォームの回答 1', 'Form Responses 1'],
  RESPONSE_SPREADSHEET_NAME_SUFFIX: '様_毎日ワーク回答',
  RESPONSE_SHEET_WAIT_COUNT: 15,
  RESPONSE_SHEET_WAIT_MS: 1000,

  // Version3専用管理シート
  SETTINGS_SHEET_NAME: 'DWV3_設定管理',
  HISTORY_SHEET_NAME: 'DWV3_反映履歴',
  LOG_SHEET_NAME: 'DWV3_処理ログ',

  // トリガー
  DAILY_SETUP_HANDLER: 'DWV3_runDailySetup',
  POLLING_HANDLER: 'DWV3_pollNewResponses',
  DAILY_SETUP_HOUR: 5,
  POLLING_MINUTES: 1,
  TIME_ZONE: 'Asia/Tokyo',
  MASTER_SPREADSHEET_ID_PROPERTY: 'DWV3_MASTER_SPREADSHEET_ID',

  // ロック
  LOCK_WAIT_MS: 10000,

  // 二重反映用セルメモ
  RESPONSE_KEY_NOTE_PREFIX: 'DWV3_RESPONSE_KEY=',

  // 質問未一致があっても、一致した項目は反映する
  ALLOW_PARTIAL_REFLECTION: true,

  // 反映予定列に既存数式がある場合は上書きしない
  BLOCK_IF_FORMULA_EXISTS: true,

  // 1回のポーリングで1人あたり処理する最大件数
  MAX_ROWS_PER_CLIENT_PER_RUN: 20,

  // 手動テスト用
  TEST_CLIENT_NAME: '福田テスト',
  TEST_RESPONSE_ROW: 2
});


/* ============================================================================
 * 2. 質問名の照合パターン
 * ========================================================================== */

const DWV3_QUESTION_MATCH_PATTERNS = Object.freeze({
  '体重（kg）': ['体重（kg）', '体重(kg)', '体重'],
  '水分量（ℓ）': [
    '水分量（ℓ）',
    '水分量(ℓ)',
    '水分量（L）',
    '水分量(L)',
    '水分量'
  ],
  '目標①': ['目標①', '目標1', '目標１'],
  '目標②': ['目標②', '目標2', '目標２'],
  '目標③': ['目標③', '目標3', '目標３'],
  '目標④': ['目標④', '目標4', '目標４'],
  '目標⑤': ['目標⑤', '目標5', '目標５'],
  '今日のGOOD': ['今日のGOOD'],
  '改善点': ['改善点'],
  'お通じ': ['お通じ', '便通', '排便'],
  '睡眠時間': ['睡眠時間', '睡眠'],
  '勤務': ['勤務'],
  '生理（女性のみ）': ['生理（女性のみ）', '生理(女性のみ)', '生理'],
  '低血糖症状': ['低血糖症状', '低血糖'],
  '気になった体調・質問': [
    '気になった体調・質問',
    '気になった体調やご質問',
    '気になった体調や質問',
    '気になった体調'
  ]
});


/* ============================================================================
 * 3. 管理シート見出し
 * ========================================================================== */

const DWV3_SETTINGS_HEADERS = [
  'クライアント名',
  'マスター行番号',
  '開始日',
  '個別フォルダID',
  'フォームID',
  '回答スプレッドシートID',
  '回答シートID',
  '回答シート名',
  'サポート日報ID',
  '最終処理済み回答行',
  '設定状態',
  '最終設定確認日時',
  '最終ポーリング日時',
  'エラー内容'
];

const DWV3_HISTORY_HEADERS = [
  '回答識別キー',
  'クライアント名',
  '回答日時',
  '回答スプレッドシートID',
  '回答シートID',
  '回答シート名',
  '回答行番号',
  '通算回答番号',
  'サポート日報ID',
  '反映先シート名',
  '反映先列番号',
  '反映先列記号',
  '処理状態',
  '処理開始日時',
  '処理完了日時',
  '警告内容',
  'エラー内容'
];

const DWV3_LOG_HEADERS = [
  '処理日時',
  'ログレベル',
  '処理名',
  'クライアント名',
  'マスター行',
  '回答スプレッドシートID',
  '回答シート名',
  '回答行番号',
  '回答識別キー',
  'サポート日報ID',
  '反映先シート名',
  '反映先列',
  'ステータス',
  'メッセージ',
  'エラー詳細'
];


/* ============================================================================
 * 4. 初期化・トリガー設定
 * ========================================================================== */

/**
 * Version3専用管理シートを作成・確認します。
 */
function DWV3_initialize() {
  const active = SpreadsheetApp.getActiveSpreadsheet();

  if (active) {
    PropertiesService.getScriptProperties().setProperty(
      DWV3_CONFIG.MASTER_SPREADSHEET_ID_PROPERTY,
      active.getId()
    );
  }

  const master = DWV3_getMasterSpreadsheet_();

  DWV3_ensureSheetWithHeaders_(
    master,
    DWV3_CONFIG.SETTINGS_SHEET_NAME,
    DWV3_SETTINGS_HEADERS
  );

  DWV3_ensureSheetWithHeaders_(
    master,
    DWV3_CONFIG.HISTORY_SHEET_NAME,
    DWV3_HISTORY_HEADERS
  );

  DWV3_ensureSheetWithHeaders_(
    master,
    DWV3_CONFIG.LOG_SHEET_NAME,
    DWV3_LOG_HEADERS
  );

  DWV3_writeLog_({
    level: 'SUCCESS',
    process: 'DWV3_initialize',
    status: 'INITIALIZED',
    message: 'Version3専用管理シートを作成・確認しました。'
  });

  Logger.log('DWV3の初期化が完了しました。');
}


/**
 * 毎朝5時の設定確認トリガーと、1分ごとの回答確認トリガーを作成します。
 * 同じDWV3関数の既存トリガーだけを削除して作り直します。
 * 00〜03の既存トリガーには触れません。
 */
function DWV3_setupTriggers() {
  DWV3_initialize();

  const targetHandlers = [
    DWV3_CONFIG.DAILY_SETUP_HANDLER,
    DWV3_CONFIG.POLLING_HANDLER
  ];

  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (targetHandlers.includes(trigger.getHandlerFunction())) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  ScriptApp
    .newTrigger(DWV3_CONFIG.DAILY_SETUP_HANDLER)
    .timeBased()
    .atHour(DWV3_CONFIG.DAILY_SETUP_HOUR)
    .everyDays(1)
    .inTimezone(DWV3_CONFIG.TIME_ZONE)
    .create();

  ScriptApp
    .newTrigger(DWV3_CONFIG.POLLING_HANDLER)
    .timeBased()
    .everyMinutes(DWV3_CONFIG.POLLING_MINUTES)
    .create();

  DWV3_writeLog_({
    level: 'SUCCESS',
    process: 'DWV3_setupTriggers',
    status: 'TRIGGERS_CREATED',
    message: '毎朝5時の設定確認と1分ごとの回答確認トリガーを作成しました。'
  });

  Logger.log('DWV3トリガーを設定しました。');
}


/**
 * DWV3専用トリガーだけを削除します。
 */
function DWV3_removeTriggers() {
  const targetHandlers = [
    DWV3_CONFIG.DAILY_SETUP_HANDLER,
    DWV3_CONFIG.POLLING_HANDLER
  ];

  let deleted = 0;

  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (targetHandlers.includes(trigger.getHandlerFunction())) {
      ScriptApp.deleteTrigger(trigger);
      deleted++;
    }
  });

  Logger.log('DWV3トリガーを' + deleted + '件削除しました。');
}


/**
 * DWV3専用トリガーを確認します。
 */
function DWV3_checkTriggers() {
  const targetHandlers = [
    DWV3_CONFIG.DAILY_SETUP_HANDLER,
    DWV3_CONFIG.POLLING_HANDLER
  ];

  const result = ScriptApp.getProjectTriggers()
    .filter(function(trigger) {
      return targetHandlers.includes(trigger.getHandlerFunction());
    })
    .map(function(trigger) {
      return {
        handler: trigger.getHandlerFunction(),
        eventType: String(trigger.getEventType()),
        triggerId: trigger.getUniqueId()
      };
    });

  Logger.log(JSON.stringify(result, null, 2));
}


/* ============================================================================
 * 5. 毎朝5時の初回設定
 * ========================================================================== */

/**
 * 毎朝5時に実行します。
 * K列の開始日が今日以前で、未設定のクライアントだけを設定します。
 *
 * 「今日以前」にしている理由：
 * 何らかの理由で開始日当日の5時に失敗しても、翌日以降に自動復旧できるためです。
 */
function DWV3_runDailySetup() {
  DWV3_initialize();

  const lock = LockService.getScriptLock();

  if (!lock.tryLock(DWV3_CONFIG.LOCK_WAIT_MS)) {
    DWV3_writeLog_({
      level: 'SKIP',
      process: 'DWV3_runDailySetup',
      status: 'LOCKED',
      message: '別処理が実行中のため、今回の設定確認を見送りました。'
    });
    return;
  }

  try {
    const clients = DWV3_readEligibleClients_();

    let successCount = 0;
    let skipCount = 0;
    let errorCount = 0;

    clients.forEach(function(client) {
      try {
        const existing = DWV3_findSettingByClient_(client);

        if (
          existing &&
          existing.responseSpreadsheetId &&
          existing.reportSpreadsheetId === client.reportSpreadsheetId &&
          existing.formId === client.formId &&
          existing.setupStatus === '設定済み'
        ) {
          skipCount++;
          return;
        }

        DWV3_setupOneClient_(client);
        successCount++;

      } catch (error) {
        errorCount++;

        DWV3_upsertSetting_({
          clientName: client.clientName,
          masterRow: client.masterRow,
          startDate: client.startDate,
          folderId: client.folderId,
          formId: client.formId,
          responseSpreadsheetId: '',
          responseSheetId: '',
          responseSheetName: '',
          reportSpreadsheetId: client.reportSpreadsheetId,
          lastProcessedRow: 1,
          setupStatus: 'エラー',
          lastSetupAt: new Date(),
          lastPollingAt: '',
          errorMessage: DWV3_errorToString_(error)
        });

        DWV3_writeLog_({
          level: 'ERROR',
          process: 'DWV3_runDailySetup',
          clientName: client.clientName,
          masterRow: client.masterRow,
          reportSpreadsheetId: client.reportSpreadsheetId,
          status: 'SETUP_ERROR',
          message: '初回設定に失敗しました。',
          error: error
        });
      }
    });

    Logger.log(
      'DWV3初回設定：成功' + successCount +
      '件／既存' + skipCount +
      '件／エラー' + errorCount + '件'
    );

  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}


/**
 * 指定された1人について回答先を確認・作成します。
 */
function DWV3_setupOneClient_(client) {
  DWV3_validateClient_(client);

const form = FormApp.openById(client.formId);

let responseSpreadsheetId = '';
let created = false;

try {
  responseSpreadsheetId = form.getDestinationId();
} catch (e) {
  // 回答先未設定
  responseSpreadsheetId = '';
}

if (!responseSpreadsheetId) {
    const responseSpreadsheet = SpreadsheetApp.create(
      client.clientName + DWV3_CONFIG.RESPONSE_SPREADSHEET_NAME_SUFFIX
    );

    responseSpreadsheetId = responseSpreadsheet.getId();

    const targetFolder = DriveApp.getFolderById(client.folderId);
    DriveApp.getFileById(responseSpreadsheetId).moveTo(targetFolder);

    form.setDestination(
      FormApp.DestinationType.SPREADSHEET,
      responseSpreadsheetId
    );

    created = true;
  }

  const responseSpreadsheet = SpreadsheetApp.openById(responseSpreadsheetId);
  const responseSheet = DWV3_waitForResponseSheet_(responseSpreadsheet);

  const reportSpreadsheet = SpreadsheetApp.openById(client.reportSpreadsheetId);
  DWV3_validateReportSpreadsheet_(reportSpreadsheet, client.clientName);

  const existing = DWV3_findSettingByClient_(client);
  const lastProcessedRow = existing
    ? Math.max(Number(existing.lastProcessedRow || 1), 1)
    : (created ? 1 : Math.max(responseSheet.getLastRow(), 1));

  DWV3_upsertSetting_({
    clientName: client.clientName,
    masterRow: client.masterRow,
    startDate: client.startDate,
    folderId: client.folderId,
    formId: client.formId,
    responseSpreadsheetId: responseSpreadsheetId,
    responseSheetId: responseSheet.getSheetId(),
    responseSheetName: responseSheet.getName(),
    reportSpreadsheetId: client.reportSpreadsheetId,
    lastProcessedRow: lastProcessedRow,
    setupStatus: '設定済み',
    lastSetupAt: new Date(),
    lastPollingAt: existing ? existing.lastPollingAt : '',
    errorMessage: ''
  });

  DWV3_writeLog_({
    level: 'SUCCESS',
    process: 'DWV3_setupOneClient_',
    clientName: client.clientName,
    masterRow: client.masterRow,
    responseSpreadsheetId: responseSpreadsheetId,
    responseSheetName: responseSheet.getName(),
    reportSpreadsheetId: client.reportSpreadsheetId,
    status: created ? 'RESPONSE_CREATED' : 'RESPONSE_CONFIRMED',
    message: created
      ? '回答用スプレッドシートを作成し、フォームの回答先に設定しました。'
      : '既存の回答用スプレッドシートを確認しました。'
  });
}


/* ============================================================================
 * 6. 1分ごとの回答確認
 * ========================================================================== */

/**
 * 1分ごとに実行します。
 * 各クライアントの回答用スプレッドシートを確認し、
 * 最終処理済み行より後ろの回答だけを処理します。
 */
function DWV3_pollNewResponses() {
  DWV3_initialize();

  const lock = LockService.getScriptLock();

  if (!lock.tryLock(DWV3_CONFIG.LOCK_WAIT_MS)) {
    DWV3_writeLog_({
      level: 'SKIP',
      process: 'DWV3_pollNewResponses',
      status: 'LOCKED',
      message: '別処理が実行中のため、今回のポーリングを見送りました。'
    });
    return;
  }

  try {
    const settings = DWV3_readSettings_().filter(function(setting) {
      return (
        setting.setupStatus === '設定済み' &&
        setting.responseSpreadsheetId &&
        setting.reportSpreadsheetId
      );
    });

    settings.forEach(function(setting) {
      try {
        DWV3_pollOneClient_(setting);
      } catch (error) {
        DWV3_writeLog_({
          level: 'ERROR',
          process: 'DWV3_pollNewResponses',
          clientName: setting.clientName,
          masterRow: setting.masterRow,
          responseSpreadsheetId: setting.responseSpreadsheetId,
          responseSheetName: setting.responseSheetName,
          reportSpreadsheetId: setting.reportSpreadsheetId,
          status: 'CLIENT_POLL_ERROR',
          message: 'このクライアントの回答確認に失敗しました。ほかのクライアントは続行します。',
          error: error
        });
      }
    });

  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}


/**
 * 1人分の未処理回答を順番に処理します。
 * ある行でエラーになった場合、その人についてはそこで止め、次回再試行します。
 * ほかのクライアントの処理は止めません。
 */
function DWV3_pollOneClient_(setting) {
  const responseSpreadsheet = SpreadsheetApp.openById(
    setting.responseSpreadsheetId
  );

  const responseSheet = DWV3_findResponseSheet_(
    responseSpreadsheet,
    setting.responseSheetId,
    setting.responseSheetName
  );

  const lastRow = responseSheet.getLastRow();
  let nextRow = Math.max(Number(setting.lastProcessedRow || 1) + 1, 2);

  if (nextRow > lastRow) {
    DWV3_updateSettingPollingTime_(setting, new Date());
    return;
  }

  const lastColumn = responseSheet.getLastColumn();

  if (lastColumn < 2) {
    throw new Error('回答シートに質問列がありません。');
  }

  const headers = responseSheet
    .getRange(1, 1, 1, lastColumn)
    .getDisplayValues()[0];

  const endRow = Math.min(
    lastRow,
    nextRow + DWV3_CONFIG.MAX_ROWS_PER_CLIENT_PER_RUN - 1
  );

  const rows = responseSheet
    .getRange(nextRow, 1, endRow - nextRow + 1, lastColumn)
    .getValues();

  for (let index = 0; index < rows.length; index++) {
    const actualRow = nextRow + index;

    try {
      const context = DWV3_buildResponseContext_(
        responseSpreadsheet,
        responseSheet,
        actualRow,
        headers,
        rows[index]
      );

      DWV3_processOneResponse_(setting, context, false);

      // 成功・重複・90件超過のいずれも、この行は処理済みとして進める
      setting.lastProcessedRow = actualRow;
      DWV3_updateSettingProgress_(setting, actualRow, new Date(), '');

    } catch (error) {
      // この人の後続行は処理せず、次回同じ行から再試行
      DWV3_updateSettingProgress_(
        setting,
        Number(setting.lastProcessedRow || 1),
        new Date(),
        DWV3_errorToString_(error)
      );

      DWV3_writeLog_({
        level: 'ERROR',
        process: 'DWV3_pollOneClient_',
        clientName: setting.clientName,
        masterRow: setting.masterRow,
        responseSpreadsheetId: setting.responseSpreadsheetId,
        responseSheetName: responseSheet.getName(),
        responseRow: actualRow,
        reportSpreadsheetId: setting.reportSpreadsheetId,
        status: 'ROW_ERROR_RETRY',
        message: 'この回答行で停止しました。次回ポーリング時に再試行します。',
        error: error
      });

      break;
    }
  }
}


/* ============================================================================
 * 7. 1回答の反映処理
 * ========================================================================== */

function DWV3_processOneResponse_(setting, context, dryRun) {
  const responseKey = DWV3_buildResponseKey_(context);

  const existingHistory = DWV3_findHistoryByKey_(responseKey);

  if (existingHistory && existingHistory.status === 'SUCCESS') {
    DWV3_writeLog_({
      level: 'DUPLICATE',
      process: 'DWV3_processOneResponse_',
      clientName: setting.clientName,
      masterRow: setting.masterRow,
      responseSpreadsheetId: context.responseSpreadsheetId,
      responseSheetName: context.responseSheetName,
      responseRow: context.responseRow,
      responseKey: responseKey,
      reportSpreadsheetId: setting.reportSpreadsheetId,
      status: 'DUPLICATE_HISTORY',
      message: '反映履歴に存在するため、二重反映をスキップしました。'
    });

    return { success: true, duplicate: true };
  }

  const reportSpreadsheet = SpreadsheetApp.openById(
    setting.reportSpreadsheetId
  );

  DWV3_validateReportSpreadsheet_(reportSpreadsheet, setting.clientName);

  const existingNote = DWV3_findResponseKeyInReport_(
    reportSpreadsheet,
    responseKey
  );

  if (existingNote) {
    if (!dryRun && !existingHistory) {
      DWV3_appendHistory_({
        responseKey: responseKey,
        clientName: setting.clientName,
        responseTimestamp: context.timestamp,
        responseSpreadsheetId: context.responseSpreadsheetId,
        responseSheetId: context.responseSheetId,
        responseSheetName: context.responseSheetName,
        responseRow: context.responseRow,
        sequence: existingNote.sequence,
        reportSpreadsheetId: setting.reportSpreadsheetId,
        targetSheetName: existingNote.sheetName,
        targetColumn: existingNote.column,
        status: 'SUCCESS',
        startedAt: new Date(),
        completedAt: new Date(),
        warning: '日報セルのメモから既反映を検出し、履歴を復旧しました。',
        error: ''
      });
    }

    return { success: true, duplicate: true, recovered: true };
  }

  const slot = DWV3_findNextAvailableSlot_(reportSpreadsheet);

  if (!slot) {
    if (!dryRun && !existingHistory) {
      DWV3_appendHistory_({
        responseKey: responseKey,
        clientName: setting.clientName,
        responseTimestamp: context.timestamp,
        responseSpreadsheetId: context.responseSpreadsheetId,
        responseSheetId: context.responseSheetId,
        responseSheetName: context.responseSheetName,
        responseRow: context.responseRow,
        sequence: 91,
        reportSpreadsheetId: setting.reportSpreadsheetId,
        targetSheetName: '',
        targetColumn: '',
        status: 'SKIP_OVER_90',
        startedAt: new Date(),
        completedAt: new Date(),
        warning: '91件目以降のため反映対象外です。',
        error: ''
      });
    }

    DWV3_writeLog_({
      level: 'SKIP',
      process: 'DWV3_processOneResponse_',
      clientName: setting.clientName,
      responseSpreadsheetId: context.responseSpreadsheetId,
      responseSheetName: context.responseSheetName,
      responseRow: context.responseRow,
      responseKey: responseKey,
      reportSpreadsheetId: setting.reportSpreadsheetId,
      status: 'SKIP_OVER_90',
      message: '90件分が埋まっているため反映しません。'
    });

    return { success: true, skipped: true, reason: 'OVER_90' };
  }

  const targetSheet = reportSpreadsheet.getSheetByName(slot.sheetName);
  const mapping = DWV3_buildQuestionMapping_(
    targetSheet,
    context.headers,
    context.rowValues
  );

  if (mapping.duplicateReportItems.length > 0) {
    throw new Error(
      '質問の照合候補が重複しています：' +
      mapping.duplicateReportItems.join('、')
    );
  }

  if (mapping.matchedCount === 0) {
    throw new Error('フォーム質問と日報A列が1件も一致しません。');
  }

  if (
    mapping.unmatchedQuestions.length > 0 &&
    !DWV3_CONFIG.ALLOW_PARTIAL_REFLECTION
  ) {
    throw new Error(
      '日報A列に存在しない質問があります：' +
      mapping.unmatchedQuestions.join('、')
    );
  }

  if (DWV3_CONFIG.BLOCK_IF_FORMULA_EXISTS) {
    DWV3_assertTargetColumnHasNoFormula_(targetSheet, slot.column);
  }

  const result = {
    success: true,
    dryRun: dryRun,
    clientName: setting.clientName,
    responseRow: context.responseRow,
    responseKey: responseKey,
    sequence: slot.sequence,
    targetSheetName: slot.sheetName,
    targetColumn: slot.column,
    targetColumnLetter: DWV3_columnToLetter_(slot.column),
    matchedCount: mapping.matchedCount,
    unmatchedQuestions: mapping.unmatchedQuestions
  };

  if (dryRun) {
    return result;
  }

  const startedAt = new Date();

  if (!existingHistory) {
    DWV3_appendHistory_({
      responseKey: responseKey,
      clientName: setting.clientName,
      responseTimestamp: context.timestamp,
      responseSpreadsheetId: context.responseSpreadsheetId,
      responseSheetId: context.responseSheetId,
      responseSheetName: context.responseSheetName,
      responseRow: context.responseRow,
      sequence: slot.sequence,
      reportSpreadsheetId: setting.reportSpreadsheetId,
      targetSheetName: slot.sheetName,
      targetColumn: slot.column,
      status: 'PROCESSING',
      startedAt: startedAt,
      completedAt: '',
      warning: mapping.unmatchedQuestions.join('、'),
      error: ''
    });
  }

  const headerCell = targetSheet.getRange(
    DWV3_CONFIG.REPORT_HEADER_ROW,
    slot.column
  );

  // 日本時間の日付だけを文字列として反映
  headerCell.setValue(
    Utilities.formatDate(
      context.timestamp,
      DWV3_CONFIG.TIME_ZONE,
      'yyyy/MM/dd'
    )
  );

  // 二重反映防止用メモ
  headerCell.setNote(
    DWV3_CONFIG.RESPONSE_KEY_NOTE_PREFIX + responseKey
  );

  const itemLastRow = Math.max(
    targetSheet.getLastRow(),
    DWV3_CONFIG.REPORT_ITEM_START_ROW
  );

  const outputRowCount =
    itemLastRow - DWV3_CONFIG.REPORT_ITEM_START_ROW + 1;

  const outputValues = Array.from(
    { length: outputRowCount },
    function() { return ['']; }
  );

  mapping.assignments.forEach(function(assignment) {
    const outputIndex =
      assignment.reportRow - DWV3_CONFIG.REPORT_ITEM_START_ROW;

    if (outputIndex >= 0 && outputIndex < outputValues.length) {
      outputValues[outputIndex][0] = assignment.answer;
    }
  });

  targetSheet
    .getRange(
      DWV3_CONFIG.REPORT_ITEM_START_ROW,
      slot.column,
      outputValues.length,
      1
    )
    .setValues(outputValues);

  SpreadsheetApp.flush();

  DWV3_updateHistoryStatus_(
    responseKey,
    'SUCCESS',
    new Date(),
    mapping.unmatchedQuestions.join('、'),
    ''
  );

  DWV3_writeLog_({
    level: 'SUCCESS',
    process: 'DWV3_processOneResponse_',
    clientName: setting.clientName,
    masterRow: setting.masterRow,
    responseSpreadsheetId: context.responseSpreadsheetId,
    responseSheetName: context.responseSheetName,
    responseRow: context.responseRow,
    responseKey: responseKey,
    reportSpreadsheetId: setting.reportSpreadsheetId,
    targetSheetName: slot.sheetName,
    targetColumn: slot.column,
    status: 'REFLECTED',
    message:
      '回答を反映しました。一致' + mapping.matchedCount +
      '件／未一致' + mapping.unmatchedQuestions.length + '件'
  });

  return result;
}


/* ============================================================================
 * 8. 手動確認・テスト関数
 * ========================================================================== */

/**
 * 開始日を待たず、現在条件を満たす未設定者を今すぐ設定します。
 * 本番運用中の緊急確認にも使用できます。
 */
function DWV3_runSetupNow() {
  DWV3_runDailySetup();
}


/**
 * 1分待たず、未処理回答を今すぐ確認します。
 */
function DWV3_pollNow() {
  DWV3_pollNewResponses();
}


/**
 * TEST_CLIENT_NAMEのクライアントを、開始日に関係なく1人だけ設定します。
 */
function DWV3_testSetupOneClient() {
  DWV3_initialize();
  const client = DWV3_getClientByName_(DWV3_CONFIG.TEST_CLIENT_NAME);
  DWV3_setupOneClient_(client);
  Logger.log('テスト対象1名の設定が完了しました。');
}


/**
 * TEST_RESPONSE_ROWの回答を、実際には書き込まず照合確認します。
 */
function DWV3_testDryRun() {
  const setting = DWV3_getTestSetting_();
  const context = DWV3_getTestResponseContext_(setting);
  const result = DWV3_processOneResponse_(setting, context, true);
  Logger.log(JSON.stringify(result, null, 2));
}


/**
 * TEST_RESPONSE_ROWの回答を手動反映します。
 */
function DWV3_testManualReflect() {
  const setting = DWV3_getTestSetting_();
  const context = DWV3_getTestResponseContext_(setting);
  const result = DWV3_processOneResponse_(setting, context, false);
  Logger.log(JSON.stringify(result, null, 2));
}


/* ============================================================================
 * 9. クライアントマスター読み取り
 * ========================================================================== */

function DWV3_readEligibleClients_() {
  const master = DWV3_getMasterSpreadsheet_();
  const sheet = master.getSheetByName(DWV3_CONFIG.MASTER_SHEET_NAME);

  if (!sheet) {
    throw new Error(
      '「' + DWV3_CONFIG.MASTER_SHEET_NAME + '」シートがありません。'
    );
  }

  const lastRow = sheet.getLastRow();

  if (lastRow < DWV3_CONFIG.MASTER_DATA_START_ROW) {
    return [];
  }

  const values = sheet
    .getRange(
      DWV3_CONFIG.MASTER_DATA_START_ROW,
      1,
      lastRow - DWV3_CONFIG.MASTER_DATA_START_ROW + 1,
      DWV3_CONFIG.MASTER_REQUIRED_LAST_COLUMN
    )
    .getValues();

  const todayKey = DWV3_todayKey_();

  return values
    .map(function(row, index) {
      return DWV3_clientFromMasterRow_(
        row,
        DWV3_CONFIG.MASTER_DATA_START_ROW + index
      );
    })
    .filter(function(client) {
      if (!client.startDate) {
        return false;
      }

      return DWV3_dateKey_(client.startDate) <= todayKey;
    })
    .filter(function(client) {
      return Boolean(
        client.clientName &&
        client.folderId &&
        client.formId &&
        client.reportSpreadsheetId
      );
    });
}


function DWV3_getClientByName_(clientName) {
  const target = String(clientName || '').trim();

  if (
    !target ||
    target === 'ここにテスト対象のクライアント名を入力'
  ) {
    throw new Error('DWV3_CONFIG.TEST_CLIENT_NAMEを設定してください。');
  }

  const master = DWV3_getMasterSpreadsheet_();
  const sheet = master.getSheetByName(DWV3_CONFIG.MASTER_SHEET_NAME);
  const lastRow = sheet.getLastRow();

  const values = sheet
    .getRange(
      DWV3_CONFIG.MASTER_DATA_START_ROW,
      1,
      lastRow - DWV3_CONFIG.MASTER_DATA_START_ROW + 1,
      DWV3_CONFIG.MASTER_REQUIRED_LAST_COLUMN
    )
    .getValues();

  const matches = values
    .map(function(row, index) {
      return DWV3_clientFromMasterRow_(
        row,
        DWV3_CONFIG.MASTER_DATA_START_ROW + index
      );
    })
    .filter(function(client) {
      return client.clientName === target;
    });

  if (matches.length === 0) {
    throw new Error('F列に「' + target + '」が見つかりません。');
  }

  if (matches.length > 1) {
    throw new Error('F列に「' + target + '」が複数あります。');
  }

  return matches[0];
}


function DWV3_clientFromMasterRow_(row, masterRow) {
  const startDate = DWV3_tryDate_(
    row[DWV3_CONFIG.COL_START_DATE - 1]
  );

  const folderUrl = String(
    row[DWV3_CONFIG.COL_CLIENT_FOLDER_URL - 1] || ''
  ).trim();

  const formUrl = String(
    row[DWV3_CONFIG.COL_DAILY_WORK_FORM_URL - 1] || ''
  ).trim();

  const reportUrl = String(
    row[DWV3_CONFIG.COL_SUPPORT_REPORT_URL - 1] || ''
  ).trim();

  return {
    masterRow: masterRow,
    clientName: String(
      row[DWV3_CONFIG.COL_CLIENT_NAME - 1] || ''
    ).trim(),
    startDate: startDate,
    folderId: DWV3_extractGoogleId_(folderUrl),
    formId: DWV3_extractFormId_(formUrl),
    reportSpreadsheetId: DWV3_extractGoogleId_(reportUrl)
  };
}


function DWV3_validateClient_(client) {
  const missing = [];

  if (!client.clientName) missing.push('F列：クライアント名');
  if (!client.startDate) missing.push('K列：開始日');
  if (!client.folderId) missing.push('P列：個別フォルダURL');
  if (!client.formId) missing.push('Q列：毎日ワークフォームURL');
  if (!client.reportSpreadsheetId) missing.push('R列：サポート日報URL');

  if (missing.length > 0) {
    throw new Error(
      client.masterRow + '行目の必須情報が不足しています：' +
      missing.join('、')
    );
  }
}


/* ============================================================================
 * 10. 質問照合
 * ========================================================================== */

function DWV3_buildQuestionMapping_(targetSheet, responseHeaders, responseValues) {
  const lastRow = Math.max(
    targetSheet.getLastRow(),
    DWV3_CONFIG.REPORT_ITEM_START_ROW
  );

  const itemValues = targetSheet
    .getRange(
      DWV3_CONFIG.REPORT_ITEM_START_ROW,
      DWV3_CONFIG.REPORT_ITEM_COLUMN,
      lastRow - DWV3_CONFIG.REPORT_ITEM_START_ROW + 1,
      1
    )
    .getDisplayValues()
    .map(function(row) { return row[0]; });

  const reportItems = [];

  itemValues.forEach(function(name, index) {
    const normalized = DWV3_normalizeQuestion_(name);

    if (!normalized) return;

    reportItems.push({
      originalName: String(name || '').trim(),
      normalizedName: normalized,
      reportRow: DWV3_CONFIG.REPORT_ITEM_START_ROW + index
    });
  });

  const duplicateReportItems = [];
  const nameCount = {};

  reportItems.forEach(function(item) {
    nameCount[item.normalizedName] =
      (nameCount[item.normalizedName] || 0) + 1;
  });

  Object.keys(nameCount).forEach(function(name) {
    if (nameCount[name] > 1) duplicateReportItems.push(name);
  });

  const assignments = [];
  const unmatchedQuestions = [];

  for (let columnIndex = 1; columnIndex < responseHeaders.length; columnIndex++) {
    const question = String(responseHeaders[columnIndex] || '').trim();
    const normalizedQuestion = DWV3_normalizeQuestion_(question);

    if (!normalizedQuestion) continue;

    // 完全一致を最優先
    const exact = reportItems.filter(function(item) {
      return item.normalizedName === normalizedQuestion;
    });

    if (exact.length === 1) {
      assignments.push({
        question: question,
        answer: responseValues[columnIndex],
        reportRow: exact[0].reportRow,
        matchType: '完全一致'
      });
      continue;
    }

    if (exact.length > 1) {
      duplicateReportItems.push('完全一致：' + question);
      continue;
    }

    // 登録パターンによる部分一致
    const partial = [];

    reportItems.forEach(function(item) {
      const patternKey = Object.keys(DWV3_QUESTION_MATCH_PATTERNS)
        .find(function(key) {
          return (
            DWV3_normalizeQuestion_(key) === item.normalizedName
          );
        });

      if (!patternKey) return;

      const matchedPattern = DWV3_QUESTION_MATCH_PATTERNS[patternKey]
        .find(function(pattern) {
          const normalizedPattern = DWV3_normalizeQuestion_(pattern);
          return (
            normalizedQuestion.includes(normalizedPattern) ||
            normalizedPattern.includes(normalizedQuestion)
          );
        });

      if (matchedPattern) {
        partial.push({ item: item, pattern: matchedPattern });
      }
    });

    if (partial.length === 1) {
      assignments.push({
        question: question,
        answer: responseValues[columnIndex],
        reportRow: partial[0].item.reportRow,
        matchType: '部分一致'
      });
      continue;
    }

    if (partial.length > 1) {
      duplicateReportItems.push(
        '部分一致：' + question + '→' +
        partial.map(function(match) {
          return match.item.originalName;
        }).join('、')
      );
      continue;
    }

    unmatchedQuestions.push(question);
  }

  return {
    assignments: assignments,
    matchedCount: assignments.length,
    unmatchedQuestions: DWV3_unique_(unmatchedQuestions),
    duplicateReportItems: DWV3_unique_(duplicateReportItems)
  };
}


/* ============================================================================
 * 11. 反映先列・二重反映
 * ========================================================================== */

function DWV3_findNextAvailableSlot_(reportSpreadsheet) {
  for (
    let sheetIndex = 0;
    sheetIndex < DWV3_CONFIG.REPORT_SHEET_NAMES.length;
    sheetIndex++
  ) {
    const sheetName = DWV3_CONFIG.REPORT_SHEET_NAMES[sheetIndex];
    const sheet = reportSpreadsheet.getSheetByName(sheetName);

    if (!sheet) {
      throw new Error('反映先シートがありません：' + sheetName);
    }

    const headers = sheet
      .getRange(
        DWV3_CONFIG.REPORT_HEADER_ROW,
        DWV3_CONFIG.REPORT_FIRST_RESPONSE_COLUMN,
        1,
        DWV3_CONFIG.RESPONSES_PER_SHEET
      )
      .getValues()[0];

    for (let offset = 0; offset < headers.length; offset++) {
      if (headers[offset] === '' || headers[offset] === null) {
        const column =
          DWV3_CONFIG.REPORT_FIRST_RESPONSE_COLUMN + offset;

        return {
          sequence:
            sheetIndex * DWV3_CONFIG.RESPONSES_PER_SHEET + offset + 1,
          sheetName: sheetName,
          column: column
        };
      }
    }
  }

  return null;
}


function DWV3_findResponseKeyInReport_(reportSpreadsheet, responseKey) {
  const expected = DWV3_CONFIG.RESPONSE_KEY_NOTE_PREFIX + responseKey;

  for (
    let sheetIndex = 0;
    sheetIndex < DWV3_CONFIG.REPORT_SHEET_NAMES.length;
    sheetIndex++
  ) {
    const sheetName = DWV3_CONFIG.REPORT_SHEET_NAMES[sheetIndex];
    const sheet = reportSpreadsheet.getSheetByName(sheetName);

    if (!sheet) continue;

    const notes = sheet
      .getRange(
        DWV3_CONFIG.REPORT_HEADER_ROW,
        DWV3_CONFIG.REPORT_FIRST_RESPONSE_COLUMN,
        1,
        DWV3_CONFIG.RESPONSES_PER_SHEET
      )
      .getNotes()[0];

    for (let index = 0; index < notes.length; index++) {
      if (notes[index] === expected) {
        return {
          sheetName: sheetName,
          column: DWV3_CONFIG.REPORT_FIRST_RESPONSE_COLUMN + index,
          sequence:
            sheetIndex * DWV3_CONFIG.RESPONSES_PER_SHEET + index + 1
        };
      }
    }
  }

  return null;
}


function DWV3_assertTargetColumnHasNoFormula_(sheet, column) {
  const rowCount = Math.max(sheet.getLastRow(), 2);
  const formulas = sheet.getRange(1, column, rowCount, 1).getFormulas();

  const exists = formulas.some(function(row) {
    return Boolean(row[0]);
  });

  if (exists) {
    throw new Error(
      sheet.getName() + 'の' + DWV3_columnToLetter_(column) +
      '列に既存数式があります。'
    );
  }
}


/* ============================================================================
 * 12. 回答シート・日報検証
 * ========================================================================== */

function DWV3_findResponseSheet_(spreadsheet, savedSheetId, savedSheetName) {
  if (savedSheetId) {
    const byId = spreadsheet.getSheets().find(function(sheet) {
      return sheet.getSheetId() === Number(savedSheetId);
    });
    if (byId) return byId;
  }

  if (savedSheetName) {
    const byName = spreadsheet.getSheetByName(savedSheetName);
    if (byName) return byName;
  }

  for (let i = 0; i < DWV3_CONFIG.RESPONSE_SHEET_NAMES.length; i++) {
    const sheet = spreadsheet.getSheetByName(
      DWV3_CONFIG.RESPONSE_SHEET_NAMES[i]
    );
    if (sheet) return sheet;
  }

  const candidates = spreadsheet.getSheets().filter(function(sheet) {
    if (sheet.getLastColumn() < 1) return false;

    const firstHeader = String(
      sheet.getRange(1, 1).getDisplayValue() || ''
    ).trim();

    return firstHeader === 'タイムスタンプ' || firstHeader === 'Timestamp';
  });

  if (candidates.length === 1) return candidates[0];

  if (candidates.length > 1) {
    throw new Error('回答シート候補が複数あります。');
  }

  throw new Error('フォーム回答シートが見つかりません。');
}


function DWV3_waitForResponseSheet_(spreadsheet) {
  let lastError = null;

  for (let count = 0; count < DWV3_CONFIG.RESPONSE_SHEET_WAIT_COUNT; count++) {
    try {
      return DWV3_findResponseSheet_(spreadsheet, '', '');
    } catch (error) {
      lastError = error;
      Utilities.sleep(DWV3_CONFIG.RESPONSE_SHEET_WAIT_MS);
    }
  }

  throw new Error(
    '回答シート作成の確認がタイムアウトしました：' +
    DWV3_errorToString_(lastError)
  );
}


function DWV3_validateReportSpreadsheet_(spreadsheet, expectedClientName) {
  const dashboard = spreadsheet.getSheetByName(
    DWV3_CONFIG.DASHBOARD_SHEET_NAME
  );

  if (!dashboard) {
    throw new Error(
      'サポート日報に「' +
      DWV3_CONFIG.DASHBOARD_SHEET_NAME +
      '」シートがありません。'
    );
  }

  DWV3_CONFIG.REPORT_SHEET_NAMES.forEach(function(sheetName) {
    if (!spreadsheet.getSheetByName(sheetName)) {
      throw new Error('サポート日報に「' + sheetName + '」がありません。');
    }
  });

  const reportClientName = String(
    dashboard.getRange(DWV3_CONFIG.DASHBOARD_CLIENT_CELL).getDisplayValue() || ''
  ).trim();

  if (
    expectedClientName &&
    reportClientName &&
    DWV3_normalizeQuestion_(expectedClientName) !==
      DWV3_normalizeQuestion_(reportClientName)
  ) {
    throw new Error(
      'マスターF列「' + expectedClientName +
      '」と日報C2「' + reportClientName + '」が一致しません。'
    );
  }
}


/* ============================================================================
 * 13. 設定管理シート
 * ========================================================================== */

function DWV3_readSettings_() {
  const master = DWV3_getMasterSpreadsheet_();
  const sheet = DWV3_ensureSheetWithHeaders_(
    master,
    DWV3_CONFIG.SETTINGS_SHEET_NAME,
    DWV3_SETTINGS_HEADERS
  );

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  return sheet
    .getRange(2, 1, lastRow - 1, DWV3_SETTINGS_HEADERS.length)
    .getValues()
    .map(function(row, index) {
      return {
        sheetRow: index + 2,
        clientName: String(row[0] || '').trim(),
        masterRow: Number(row[1] || 0),
        startDate: row[2],
        folderId: String(row[3] || ''),
        formId: String(row[4] || ''),
        responseSpreadsheetId: String(row[5] || ''),
        responseSheetId: Number(row[6] || 0),
        responseSheetName: String(row[7] || ''),
        reportSpreadsheetId: String(row[8] || ''),
        lastProcessedRow: Number(row[9] || 1),
        setupStatus: String(row[10] || ''),
        lastSetupAt: row[11],
        lastPollingAt: row[12],
        errorMessage: String(row[13] || '')
      };
    })
    .filter(function(setting) {
      return Boolean(setting.clientName);
    });
}


function DWV3_findSettingByClient_(client) {
  return DWV3_readSettings_().find(function(setting) {
    return (
      setting.masterRow === client.masterRow ||
      (
        setting.clientName === client.clientName &&
        setting.formId === client.formId
      )
    );
  }) || null;
}


function DWV3_upsertSetting_(data) {
  const master = DWV3_getMasterSpreadsheet_();
  const sheet = DWV3_ensureSheetWithHeaders_(
    master,
    DWV3_CONFIG.SETTINGS_SHEET_NAME,
    DWV3_SETTINGS_HEADERS
  );

  const existing = DWV3_readSettings_().find(function(setting) {
    return (
      (data.masterRow && setting.masterRow === data.masterRow) ||
      (
        data.responseSpreadsheetId &&
        setting.responseSpreadsheetId === data.responseSpreadsheetId
      )
    );
  });

  const row = [[
    data.clientName || '',
    data.masterRow || '',
    data.startDate || '',
    data.folderId || '',
    data.formId || '',
    data.responseSpreadsheetId || '',
    data.responseSheetId || '',
    data.responseSheetName || '',
    data.reportSpreadsheetId || '',
    Number(data.lastProcessedRow || 1),
    data.setupStatus || '',
    data.lastSetupAt || '',
    data.lastPollingAt || '',
    data.errorMessage || ''
  ]];

  if (existing) {
    sheet
      .getRange(existing.sheetRow, 1, 1, DWV3_SETTINGS_HEADERS.length)
      .setValues(row);
  } else {
    sheet.appendRow(row[0]);
  }
}


function DWV3_updateSettingProgress_(setting, lastProcessedRow, polledAt, error) {
  DWV3_upsertSetting_({
    clientName: setting.clientName,
    masterRow: setting.masterRow,
    startDate: setting.startDate,
    folderId: setting.folderId,
    formId: setting.formId,
    responseSpreadsheetId: setting.responseSpreadsheetId,
    responseSheetId: setting.responseSheetId,
    responseSheetName: setting.responseSheetName,
    reportSpreadsheetId: setting.reportSpreadsheetId,
    lastProcessedRow: lastProcessedRow,
    setupStatus: error ? '回答処理エラー' : '設定済み',
    lastSetupAt: setting.lastSetupAt,
    lastPollingAt: polledAt,
    errorMessage: error || ''
  });
}


function DWV3_updateSettingPollingTime_(setting, polledAt) {
  DWV3_updateSettingProgress_(
    setting,
    setting.lastProcessedRow,
    polledAt,
    ''
  );
}


/* ============================================================================
 * 14. 反映履歴
 * ========================================================================== */

function DWV3_appendHistory_(data) {
  const master = DWV3_getMasterSpreadsheet_();
  const sheet = DWV3_ensureSheetWithHeaders_(
    master,
    DWV3_CONFIG.HISTORY_SHEET_NAME,
    DWV3_HISTORY_HEADERS
  );

  sheet.appendRow([
    data.responseKey || '',
    data.clientName || '',
    data.responseTimestamp || '',
    data.responseSpreadsheetId || '',
    data.responseSheetId || '',
    data.responseSheetName || '',
    data.responseRow || '',
    data.sequence || '',
    data.reportSpreadsheetId || '',
    data.targetSheetName || '',
    data.targetColumn || '',
    data.targetColumn ? DWV3_columnToLetter_(data.targetColumn) : '',
    data.status || '',
    data.startedAt || '',
    data.completedAt || '',
    data.warning || '',
    data.error || ''
  ]);
}


function DWV3_findHistoryByKey_(responseKey) {
  const master = DWV3_getMasterSpreadsheet_();
  const sheet = DWV3_ensureSheetWithHeaders_(
    master,
    DWV3_CONFIG.HISTORY_SHEET_NAME,
    DWV3_HISTORY_HEADERS
  );

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  const cell = sheet
    .getRange(2, 1, lastRow - 1, 1)
    .createTextFinder(responseKey)
    .matchEntireCell(true)
    .findNext();

  if (!cell) return null;

  const row = sheet
    .getRange(cell.getRow(), 1, 1, DWV3_HISTORY_HEADERS.length)
    .getValues()[0];

  return {
    sheetRow: cell.getRow(),
    responseKey: String(row[0] || ''),
    status: String(row[12] || '')
  };
}


function DWV3_updateHistoryStatus_(
  responseKey,
  status,
  completedAt,
  warning,
  error
) {
  const history = DWV3_findHistoryByKey_(responseKey);
  if (!history) return;

  const sheet = DWV3_getMasterSpreadsheet_().getSheetByName(
    DWV3_CONFIG.HISTORY_SHEET_NAME
  );

  sheet.getRange(history.sheetRow, 13).setValue(status || '');
  sheet.getRange(history.sheetRow, 15).setValue(completedAt || '');
  sheet.getRange(history.sheetRow, 16).setValue(warning || '');
  sheet.getRange(history.sheetRow, 17).setValue(error || '');
}


/* ============================================================================
 * 15. ログ
 * ========================================================================== */

function DWV3_writeLog_(data) {
  try {
    const master = DWV3_getMasterSpreadsheet_();
    const sheet = DWV3_ensureSheetWithHeaders_(
      master,
      DWV3_CONFIG.LOG_SHEET_NAME,
      DWV3_LOG_HEADERS
    );

    sheet.appendRow([
      new Date(),
      data.level || 'INFO',
      data.process || '',
      data.clientName || '',
      data.masterRow || '',
      data.responseSpreadsheetId || '',
      data.responseSheetName || '',
      data.responseRow || '',
      data.responseKey || '',
      data.reportSpreadsheetId || '',
      data.targetSheetName || '',
      data.targetColumn || '',
      data.status || '',
      DWV3_truncate_(data.message || ''),
      DWV3_truncate_(data.error ? DWV3_errorToString_(data.error) : '')
    ]);

  } catch (logError) {
    console.error('DWV3ログ書き込み失敗：' + DWV3_errorToString_(logError));
  }
}


/* ============================================================================
 * 16. テスト補助
 * ========================================================================== */

function DWV3_getTestSetting_() {
  const client = DWV3_getClientByName_(DWV3_CONFIG.TEST_CLIENT_NAME);
  const setting = DWV3_findSettingByClient_(client);

  if (!setting || !setting.responseSpreadsheetId) {
    throw new Error('先にDWV3_testSetupOneClientを実行してください。');
  }

  return setting;
}


function DWV3_getTestResponseContext_(setting) {
  const spreadsheet = SpreadsheetApp.openById(setting.responseSpreadsheetId);
  const sheet = DWV3_findResponseSheet_(
    spreadsheet,
    setting.responseSheetId,
    setting.responseSheetName
  );

  const lastColumn = sheet.getLastColumn();
  const headers = sheet
    .getRange(1, 1, 1, lastColumn)
    .getDisplayValues()[0];

  const rowValues = sheet
    .getRange(DWV3_CONFIG.TEST_RESPONSE_ROW, 1, 1, lastColumn)
    .getValues()[0];

  return DWV3_buildResponseContext_(
    spreadsheet,
    sheet,
    DWV3_CONFIG.TEST_RESPONSE_ROW,
    headers,
    rowValues
  );
}


/* ============================================================================
 * 17. 共通補助関数（すべてDWV3専用）
 * ========================================================================== */

function DWV3_getMasterSpreadsheet_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();

  if (active) {
    PropertiesService.getScriptProperties().setProperty(
      DWV3_CONFIG.MASTER_SPREADSHEET_ID_PROPERTY,
      active.getId()
    );
    return active;
  }

  const savedId = PropertiesService
    .getScriptProperties()
    .getProperty(DWV3_CONFIG.MASTER_SPREADSHEET_ID_PROPERTY);

  if (!savedId) {
    throw new Error(
      'クライアントマスターIDが保存されていません。' +
      '最初にDWV3_initializeを手動実行してください。'
    );
  }

  return SpreadsheetApp.openById(savedId);
}


function DWV3_ensureSheetWithHeaders_(spreadsheet, sheetName, headers) {
  let sheet = spreadsheet.getSheetByName(sheetName);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
  }

  if (sheet.getMaxColumns() < headers.length) {
    sheet.insertColumnsAfter(
      sheet.getMaxColumns(),
      headers.length - sheet.getMaxColumns()
    );
  }

  const current = sheet
    .getRange(1, 1, 1, headers.length)
    .getDisplayValues()[0];

  const different = headers.some(function(header, index) {
    return current[index] !== header;
  });

  if (different) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  return sheet;
}


function DWV3_buildResponseContext_(
  responseSpreadsheet,
  responseSheet,
  responseRow,
  headers,
  rowValues
) {
  if (responseRow < 2) {
    throw new Error('回答行は2行目以降です。');
  }

  const timestamp = DWV3_toDate_(rowValues[0]);

  return {
    responseSpreadsheetId: responseSpreadsheet.getId(),
    responseSheetId: responseSheet.getSheetId(),
    responseSheetName: responseSheet.getName(),
    responseRow: responseRow,
    headers: headers,
    rowValues: rowValues,
    timestamp: timestamp
  };
}


function DWV3_buildResponseKey_(context) {
  const timestampText = Utilities.formatDate(
    context.timestamp,
    DWV3_CONFIG.TIME_ZONE,
    'yyyyMMddHHmmssSSS'
  );

  return [
    context.responseSpreadsheetId,
    context.responseSheetId,
    context.responseRow,
    timestampText
  ].join('_');
}


function DWV3_extractGoogleId_(value) {
  const text = String(value || '').trim();
  if (!text) return '';

  if (/^[a-zA-Z0-9_-]{20,}$/.test(text)) return text;

  const patterns = [
    /\/d\/([a-zA-Z0-9_-]+)/,
    /\/folders\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/
  ];

  for (let i = 0; i < patterns.length; i++) {
    const match = text.match(patterns[i]);
    if (match) return match[1];
  }

  return '';
}


function DWV3_extractFormId_(value) {
  const text = String(value || '').trim();
  if (!text) return '';

  // 編集用URL・フォームIDに対応
  const editMatch = text.match(/\/forms\/d\/([a-zA-Z0-9_-]+)/);
  if (editMatch) return editMatch[1];

  if (/^[a-zA-Z0-9_-]{20,}$/.test(text)) return text;

  // /d/e/ の回答者用URLは編集用フォームIDではないためエラー対象
  return '';
}


function DWV3_tryDate_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return value;
  }

  if (typeof value === 'string' && value.trim()) {
    const match = value.trim().match(
      /^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/
    );

    if (match) {
      const date = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3])
      );

      if (!isNaN(date.getTime())) return date;
    }

    const fallback = new Date(value);
    if (!isNaN(fallback.getTime())) return fallback;
  }

  return null;
}


function DWV3_toDate_(value) {
  const date = DWV3_tryDate_(value);

  if (!date) {
    throw new Error('タイムスタンプを日付として取得できません：' + value);
  }

  return date;
}


function DWV3_todayKey_() {
  return Utilities.formatDate(
    new Date(),
    DWV3_CONFIG.TIME_ZONE,
    'yyyy-MM-dd'
  );
}


function DWV3_dateKey_(date) {
  return Utilities.formatDate(
    date,
    DWV3_CONFIG.TIME_ZONE,
    'yyyy-MM-dd'
  );
}


function DWV3_normalizeQuestion_(value) {
  return String(value == null ? '' : value)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u3000/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();
}


function DWV3_columnToLetter_(column) {
  let result = '';
  let current = Number(column);

  while (current > 0) {
    const remainder = (current - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    current = Math.floor((current - 1) / 26);
  }

  return result;
}


function DWV3_unique_(values) {
  return Array.from(new Set(values.map(function(value) {
    return String(value);
  })));
}


function DWV3_errorToString_(error) {
  if (!error) return '';

  const message = error.message ? String(error.message) : String(error);
  const stack = error.stack ? String(error.stack) : '';

  return stack ? message + '\n' + stack : message;
}


function DWV3_truncate_(value) {
  const text = String(value == null ? '' : value);
  return text.length > 45000 ? text.slice(0, 45000) + '…' : text;
}
