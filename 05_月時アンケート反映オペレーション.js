/**
 * ============================================================
 * 05_月次アンケート連携.gs
 * Version: MA_V2
 * ============================================================
 *
 * 【対象】
 * 1. 代謝チェックシート
 * 2. 部位測定シート
 *
 * 【起動】
 * 各Googleフォームの「フォーム送信時」インストール型トリガー
 *
 * 【仕様】
 * ・氏名をクライアントマスターF列と照合
 * ・空白／全角半角を正規化
 * ・C列「完了」を確認
 * ・K列開始日と回答日の差で初回～3回目を判定
 * ・同一期間の再回答は同じ欄へ上書き
 * ・R列の個別サポート日報「記録の比較」へ反映
 * ・回答IDで二重処理防止
 * ・通常処理で管理シートを毎回再作成しない
 * ・openByIdの重複呼び出しを削減
 *
 * 【最初に1回だけ手動実行】
 * MA2_setup
 *
 * 【手動実行禁止】
 * MA2_handleMetabolismSubmit
 * MA2_handleBodyMeasurementSubmit
 */

const MA2_CONFIG = Object.freeze({
  VERSION: 'MA_V2',

  MASTER_SHEET_NAME: 'クライアントマスター',
  MASTER_START_ROW: 2,

  MASTER_COLUMNS: Object.freeze({
    ENROLLMENT_STATUS: 3,
    CLIENT_NAME: 6,
    CONTRACT_DATE: 10,
    START_DATE: 11,
    SUPPORT_REPORT: 18
  }),

  ENROLLMENT_COMPLETED_VALUE: '完了',
  SUPPORT_TARGET_SHEET_NAME: '記録の比較',

  SETTINGS_SHEET_NAME: '月次アンケート_設定管理',
  HISTORY_SHEET_NAME: '月次アンケート_反映履歴',
  LOG_SHEET_NAME: '月次アンケート_処理ログ',

  PROPERTY_MASTER_SPREADSHEET_ID: 'MA2_MASTER_SPREADSHEET_ID',
  PROPERTY_METABOLISM_FORM_ID: 'MA2_METABOLISM_FORM_ID',
  PROPERTY_METABOLISM_RESPONSE_SPREADSHEET_ID:
    'MA2_METABOLISM_RESPONSE_SPREADSHEET_ID',
  PROPERTY_BODY_MEASUREMENT_FORM_ID:
    'MA2_BODY_MEASUREMENT_FORM_ID',
  PROPERTY_BODY_MEASUREMENT_RESPONSE_SPREADSHEET_ID:
    'MA2_BODY_MEASUREMENT_RESPONSE_SPREADSHEET_ID',
  LOCK_WAIT_MILLISECONDS: 5000,

  SURVEYS: Object.freeze({
    METABOLISM: Object.freeze({
      surveyKey: 'METABOLISM',
      surveyName: '代謝チェックシート',
      triggerHandler: 'MA2_handleMetabolismSubmit',
      useContractDateForInitial: true,

      nameQuestionCandidates: Object.freeze(['お名前', '名前']),
      targetLabelColumn: 10,

      targetColumns: Object.freeze({
        INITIAL: 12,
        MONTH_1: 14,
        MONTH_2: 16,
        MONTH_3: 18
      }),

      periods: Object.freeze({
        INITIAL: Object.freeze({
          roundKey: 'INITIAL',
          roundLabel: '初回'
        }),
        MONTH_1: Object.freeze({
          roundKey: 'MONTH_1',
          roundLabel: '1回目',
          minDay: 18,
          maxDay: 23
        }),
        MONTH_2: Object.freeze({
          roundKey: 'MONTH_2',
          roundLabel: '2回目',
          minDay: 48,
          maxDay: 54
        }),
        MONTH_3: Object.freeze({
          roundKey: 'MONTH_3',
          roundLabel: '3回目',
          minDay: 78,
          maxDay: 84
        })
      }),

      itemMappings: Object.freeze([
        { sourceTitle: '体温', targetLabel: '体温' },
        { sourceTitle: '血圧', targetLabel: '血圧' },
        { sourceTitle: '便の調子', targetLabel: '便の調子' },
        { sourceTitle: '疲労感', targetLabel: '疲労感' },
        { sourceTitle: '睡眠の質', targetLabel: '睡眠の質' },
        { sourceTitle: '異常な空腹感', targetLabel: '異常な空腹感' },
        { sourceTitle: 'お腹が張る', targetLabel: 'お腹が張る' },
        { sourceTitle: '食欲がわかない', targetLabel: '食欲がわかない' },
        { sourceTitle: '肌の調子が悪い', targetLabel: '肌の調子が悪い' },
        { sourceTitle: '貧血症状', targetLabel: '貧血症状' },
        { sourceTitle: '冷え性の症状', targetLabel: '冷え性の症状' },
        { sourceTitle: 'むくみ症状', targetLabel: 'むくみ症状' },
        { sourceTitle: 'アレルギー', targetLabel: 'アレルギー' }
      ])
    }),

    BODY_MEASUREMENT: Object.freeze({
      surveyKey: 'BODY_MEASUREMENT',
      surveyName: '部位測定シート',
      triggerHandler: 'MA2_handleBodyMeasurementSubmit',

      nameQuestionCandidates: Object.freeze(['名前', 'お名前']),
      targetLabelColumn: 22,

      targetColumns: Object.freeze({
        INITIAL: 24,
        MONTH_1: 26,
        MONTH_2: 28,
        MONTH_3: 30
      }),

      periods: Object.freeze({
        INITIAL: Object.freeze({
          roundKey: 'INITIAL',
          roundLabel: '初回'
        }),
        MONTH_1: Object.freeze({
          roundKey: 'MONTH_1',
          roundLabel: '1回目',
          minDay: 28,
          maxDay: 33
        }),
        MONTH_2: Object.freeze({
          roundKey: 'MONTH_2',
          roundLabel: '2回目',
          minDay: 58,
          maxDay: 62
        }),
        MONTH_3: Object.freeze({
          roundKey: 'MONTH_3',
          roundLabel: '3回目',
          minDay: 85,
          maxDay: 90
        })
      }),

      itemMappings: Object.freeze([
        { sourceTitle: 'ウエスト', targetLabel: 'ウエスト' },
        { sourceTitle: 'へそ周り', targetLabel: 'へそ周り' },
        { sourceTitle: '太もも', targetLabel: '太もも' },
        { sourceTitle: '二の腕', targetLabel: '二の腕' }
      ])
    })
  })
});


function MA2_getRequiredProperty_(propertyKey) {
  const value = String(
    PropertiesService
      .getScriptProperties()
      .getProperty(propertyKey) || ''
  ).trim();

  if (!value) {
    throw new Error(
      '必須設定『' + propertyKey +
        '』が未設定です。Script Propertiesを確認してください。'
    );
  }

  return value;
}


function MA2_getMetabolismFormId_() {
  return MA2_getRequiredProperty_(
    MA2_CONFIG.PROPERTY_METABOLISM_FORM_ID
  );
}


function MA2_getMetabolismResponseSpreadsheetId_() {
  return MA2_getRequiredProperty_(
    MA2_CONFIG.PROPERTY_METABOLISM_RESPONSE_SPREADSHEET_ID
  );
}


function MA2_getBodyMeasurementFormId_() {
  return MA2_getRequiredProperty_(
    MA2_CONFIG.PROPERTY_BODY_MEASUREMENT_FORM_ID
  );
}


function MA2_getBodyMeasurementResponseSpreadsheetId_() {
  return MA2_getRequiredProperty_(
    MA2_CONFIG.PROPERTY_BODY_MEASUREMENT_RESPONSE_SPREADSHEET_ID
  );
}


function MA2_getRequiredResourceIds_() {
  return {
    metabolismFormId:
      MA2_getMetabolismFormId_(),
    metabolismResponseSpreadsheetId:
      MA2_getMetabolismResponseSpreadsheetId_(),
    bodyMeasurementFormId:
      MA2_getBodyMeasurementFormId_(),
    bodyMeasurementResponseSpreadsheetId:
      MA2_getBodyMeasurementResponseSpreadsheetId_()
  };
}


function MA2_buildRuntimeSurveyConfigs_(resourceIds) {
  return {
    METABOLISM: Object.assign(
      {},
      MA2_CONFIG.SURVEYS.METABOLISM,
      {
        formId: resourceIds.metabolismFormId,
        responseSpreadsheetId:
          resourceIds.metabolismResponseSpreadsheetId
      }
    ),
    BODY_MEASUREMENT: Object.assign(
      {},
      MA2_CONFIG.SURVEYS.BODY_MEASUREMENT,
      {
        formId: resourceIds.bodyMeasurementFormId,
        responseSpreadsheetId:
          resourceIds.bodyMeasurementResponseSpreadsheetId
      }
    )
  };
}


function MA2_getRuntimeSurveyConfigs_() {
  return MA2_buildRuntimeSurveyConfigs_(
    MA2_getRequiredResourceIds_()
  );
}


function MA2_validateResourceConnections_(surveyConfigs) {
  try {
    const metabolismForm = FormApp.openById(
      surveyConfigs.METABOLISM.formId
    );

    const metabolismResponses = SpreadsheetApp.openById(
      surveyConfigs.METABOLISM.responseSpreadsheetId
    );

    const bodyMeasurementForm = FormApp.openById(
      surveyConfigs.BODY_MEASUREMENT.formId
    );

    const bodyMeasurementResponses = SpreadsheetApp.openById(
      surveyConfigs.BODY_MEASUREMENT.responseSpreadsheetId
    );

    if (
      !metabolismForm ||
      !metabolismResponses ||
      !bodyMeasurementForm ||
      !bodyMeasurementResponses
    ) {
      throw new Error('RESOURCE_NOT_AVAILABLE');
    }
  } catch (error) {
    throw new Error(
      '月次アンケートに必要なGoogle資源へ接続できません。' +
        'Script Propertiesとアクセス権を確認してください。'
    );
  }
}


function MA2_openFormForRead_(formId) {
  try {
    return FormApp.openById(formId);
  } catch (error) {
    throw new Error(
      '月次アンケートフォームへ接続できません。' +
        'Script Propertiesとアクセス権を確認してください。'
    );
  }
}


function MA2_checkResourceProperties() {
  MA2_getRequiredResourceIds_();

  console.log(
    '月次アンケートに必要な設定は登録済みです。'
  );

  return true;
}


function MA2_checkResourceConnections() {
  const surveyConfigs =
    MA2_getRuntimeSurveyConfigs_();

  MA2_validateResourceConnections_(surveyConfigs);

  console.log(
    '月次アンケートに必要なGoogle資源への接続確認に成功しました。'
  );

  return true;
}


function MA2_setup() {
  const surveyConfigs =
    MA2_getRuntimeSurveyConfigs_();

  MA2_validateResourceConnections_(surveyConfigs);

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (!ss) {
    throw new Error('クライアントマスターから実行してください。');
  }

  PropertiesService.getScriptProperties().setProperty(
    MA2_CONFIG.PROPERTY_MASTER_SPREADSHEET_ID,
    ss.getId()
  );

  MA2_ensureManagementSheets_(ss);
  MA2_writeSettings_(ss, surveyConfigs);

  MA2_removeMonthlySurveyTriggers_();

  MA2_createFormTriggerIfNeeded_(
    surveyConfigs.METABOLISM
  );

  MA2_createFormTriggerIfNeeded_(
    surveyConfigs.BODY_MEASUREMENT
  );

  ss.toast(
    '月次アンケート連携MA2の初期設定が完了しました。',
    'MA2',
    8
  );
}


function MA2_handleMetabolismSubmit(e) {
  const surveyConfigs =
    MA2_getRuntimeSurveyConfigs_();

  MA2_processFormSubmit_(
    e,
    surveyConfigs.METABOLISM
  );
}


function MA2_handleBodyMeasurementSubmit(e) {
  const surveyConfigs =
    MA2_getRuntimeSurveyConfigs_();

  MA2_processFormSubmit_(
    e,
    surveyConfigs.BODY_MEASUREMENT
  );
}


function MA2_processFormSubmit_(e, surveyConfig) {
  const state = {
    responseId: '',
    responseTimestamp: '',
    rawClientName: '',
    normalizedClientName: '',
    clientRow: '',
    roundKey: '',
    roundLabel: '',
    dayDifference: '',
    targetSpreadsheetId: ''
  };

  let context = null;
  let lock = null;
  let locked = false;

  try {
    if (!e || !e.response) {
      throw new Error(
        'フォーム送信イベントを取得できません。送信関数は手動実行しないでください。'
      );
    }

    const response = e.response;

    state.responseId = MA2_getResponseId_(response);
    state.responseTimestamp = response.getTimestamp();

    if (!MA2_isValidDate_(state.responseTimestamp)) {
      throw new Error('回答日時を取得できません。');
    }

    const answers = MA2_formResponseToMap_(response);

    state.rawClientName = MA2_getFirstAnswer_(
      answers,
      surveyConfig.nameQuestionCandidates
    );

    if (!state.rawClientName) {
      throw new Error(
        `氏名を取得できません。質問名：` +
        surveyConfig.nameQuestionCandidates.join('、')
      );
    }

    state.normalizedClientName = MA2_normalizeName_(
      state.rawClientName
    );

    context = MA2_getContext_();

    lock = LockService.getScriptLock();
    locked = lock.tryLock(
      MA2_CONFIG.LOCK_WAIT_MILLISECONDS
    );

    if (!locked) {
      throw new Error(
        '他のKUROKO OS処理が実行中のため、今回は処理できませんでした。'
      );
    }

    if (
      state.responseId &&
      MA2_isResponseProcessed_(
        context.historySheet,
        surveyConfig.surveyKey,
        state.responseId
      )
    ) {
      MA2_appendLog_(context.logSheet, {
        level: 'INFO',
        surveyKey: surveyConfig.surveyKey,
        surveyName: surveyConfig.surveyName,
        responseId: state.responseId,
        clientName: state.rawClientName,
        clientRow: '',
        roundLabel: '',
        message: '処理済み回答のためスキップしました。',
        detail: ''
      });
      return;
    }

    const client = MA2_findClient_(
      context.masterSheet,
      state.normalizedClientName
    );

    state.clientRow = client.row;
    state.targetSpreadsheetId = client.supportReportId;

    if (
      MA2_normalizeText_(client.enrollmentStatus) !==
      MA2_normalizeText_(MA2_CONFIG.ENROLLMENT_COMPLETED_VALUE)
    ) {
      throw new Error(
        `入会オペレーション未完了です。C列：${client.enrollmentStatus}`
      );
    }

    if (!MA2_isValidDate_(client.startDate)) {
      throw new Error(
        'クライアントマスターK列の開始日が未入力、または日付ではありません。'
      );
    }

    let contractDayDifference = null;

    if (surveyConfig.useContractDateForInitial) {
      if (!MA2_isValidDate_(client.contractDate)) {
        throw new Error(
          'クライアントマスターJ列の契約日が未入力、または日付ではありません。'
        );
      }

      const startDayDifferenceFromContract =
        MA2_getDayDifference_(
          client.startDate,
          client.contractDate,
          context.timeZone
        );

      if (startDayDifferenceFromContract < 0) {
        throw new Error(
          'クライアントマスターJ列の契約日がK列の開始日より後です。'
        );
      }

      contractDayDifference = MA2_getDayDifference_(
        state.responseTimestamp,
        client.contractDate,
        context.timeZone
      );
    }

    state.dayDifference = MA2_getDayDifference_(
      state.responseTimestamp,
      client.startDate,
      context.timeZone
    );

    const round = MA2_determineRound_(
      surveyConfig,
      state.dayDifference,
      contractDayDifference
    );

    if (!round) {
      const message =
        `${surveyConfig.surveyName}は対象期間外です。` +
        `開始日との差：${state.dayDifference}日`;

      MA2_appendHistory_(context.historySheet, {
        surveyKey: surveyConfig.surveyKey,
        surveyName: surveyConfig.surveyName,
        responseId: state.responseId,
        responseTimestamp: state.responseTimestamp,
        rawClientName: state.rawClientName,
        normalizedClientName: state.normalizedClientName,
        clientRow: state.clientRow,
        roundKey: '',
        roundLabel: '対象期間外',
        dayDifference: state.dayDifference,
        targetSpreadsheetId: state.targetSpreadsheetId,
        action: '反映なし',
        result: 'SKIPPED',
        writtenCount: 0,
        detail: message
      });

      MA2_appendLog_(context.logSheet, {
        level: 'WARNING',
        surveyKey: surveyConfig.surveyKey,
        surveyName: surveyConfig.surveyName,
        responseId: state.responseId,
        clientName: state.rawClientName,
        clientRow: state.clientRow,
        roundLabel: '対象期間外',
        message: message,
        detail: ''
      });
      return;
    }

    state.roundKey = round.roundKey;
    state.roundLabel = round.roundLabel;

    if (!state.targetSpreadsheetId) {
      throw new Error(
        'クライアントマスターR列から個別サポート日報IDを取得できません。'
      );
    }

    const alreadyReflected = MA2_hasSuccessfulRound_(
      context.historySheet,
      surveyConfig.surveyKey,
      state.clientRow,
      state.roundKey
    );

    const targetSpreadsheet = SpreadsheetApp.openById(
      state.targetSpreadsheetId
    );

    const targetSheet = targetSpreadsheet.getSheetByName(
      MA2_CONFIG.SUPPORT_TARGET_SHEET_NAME
    );

    if (!targetSheet) {
      throw new Error(
        `個別サポート日報に「${MA2_CONFIG.SUPPORT_TARGET_SHEET_NAME}」シートがありません。`
      );
    }

    const targetColumn =
      surveyConfig.targetColumns[state.roundKey];

    const writeResult = MA2_writeAnswers_(
      targetSheet,
      surveyConfig,
      answers,
      targetColumn
    );

    const action = alreadyReflected
      ? '上書き'
      : '新規反映';

    MA2_appendHistory_(context.historySheet, {
      surveyKey: surveyConfig.surveyKey,
      surveyName: surveyConfig.surveyName,
      responseId: state.responseId,
      responseTimestamp: state.responseTimestamp,
      rawClientName: state.rawClientName,
      normalizedClientName: state.normalizedClientName,
      clientRow: state.clientRow,
      roundKey: state.roundKey,
      roundLabel: state.roundLabel,
      dayDifference: state.dayDifference,
      targetSpreadsheetId: state.targetSpreadsheetId,
      action: action,
      result: 'SUCCESS',
      writtenCount: writeResult.writtenCount,
      detail: writeResult.missingItems.length
        ? `未反映項目：${writeResult.missingItems.join('、')}`
        : 'すべて反映'
    });

    if (writeResult.missingItems.length) {
      MA2_appendLog_(context.logSheet, {
        level: 'WARNING',
        surveyKey: surveyConfig.surveyKey,
        surveyName: surveyConfig.surveyName,
        responseId: state.responseId,
        clientName: state.rawClientName,
        clientRow: state.clientRow,
        roundLabel: state.roundLabel,
        message: '一部項目を反映できませんでした。',
        detail: writeResult.missingItems.join('、')
      });
    }

  } catch (error) {
    if (!context) {
      try {
        context = MA2_getContext_();
      } catch (contextError) {
        console.error(contextError);
      }
    }

    if (context) {
      MA2_appendHistory_(context.historySheet, {
        surveyKey: surveyConfig ? surveyConfig.surveyKey : '',
        surveyName: surveyConfig ? surveyConfig.surveyName : '',
        responseId: state.responseId,
        responseTimestamp: state.responseTimestamp || new Date(),
        rawClientName: state.rawClientName,
        normalizedClientName: state.normalizedClientName,
        clientRow: state.clientRow,
        roundKey: state.roundKey,
        roundLabel: state.roundLabel,
        dayDifference: state.dayDifference,
        targetSpreadsheetId: state.targetSpreadsheetId,
        action: '反映なし',
        result: 'ERROR',
        writtenCount: 0,
        detail: error.message || String(error)
      });

      MA2_appendLog_(context.logSheet, {
        level: 'ERROR',
        surveyKey: surveyConfig ? surveyConfig.surveyKey : '',
        surveyName: surveyConfig ? surveyConfig.surveyName : '',
        responseId: state.responseId,
        clientName: state.rawClientName,
        clientRow: state.clientRow,
        roundLabel: state.roundLabel,
        message: error.message || String(error),
        detail: MA2_getErrorDetail_(error)
      });
    }

    console.error(error);

  } finally {
    if (locked && lock) {
      lock.releaseLock();
    }
  }
}


function MA2_getContext_() {
  const masterSpreadsheet = MA2_getMasterSpreadsheet_();

  const masterSheet = masterSpreadsheet.getSheetByName(
    MA2_CONFIG.MASTER_SHEET_NAME
  );

  const settingsSheet = masterSpreadsheet.getSheetByName(
    MA2_CONFIG.SETTINGS_SHEET_NAME
  );

  const historySheet = masterSpreadsheet.getSheetByName(
    MA2_CONFIG.HISTORY_SHEET_NAME
  );

  const logSheet = masterSpreadsheet.getSheetByName(
    MA2_CONFIG.LOG_SHEET_NAME
  );

  if (!masterSheet) {
    throw new Error(
      `「${MA2_CONFIG.MASTER_SHEET_NAME}」シートがありません。`
    );
  }

  if (!settingsSheet || !historySheet || !logSheet) {
    throw new Error(
      '月次アンケート管理シートが不足しています。MA2_setupを実行してください。'
    );
  }

  return {
    masterSpreadsheet: masterSpreadsheet,
    masterSheet: masterSheet,
    settingsSheet: settingsSheet,
    historySheet: historySheet,
    logSheet: logSheet,
    timeZone:
      masterSpreadsheet.getSpreadsheetTimeZone() ||
      Session.getScriptTimeZone()
  };
}


function MA2_getMasterSpreadsheet_() {
  const id = PropertiesService
    .getScriptProperties()
    .getProperty(
      MA2_CONFIG.PROPERTY_MASTER_SPREADSHEET_ID
    );

  if (id) {
    return SpreadsheetApp.openById(id);
  }

  const active = SpreadsheetApp.getActiveSpreadsheet();

  if (active) {
    return active;
  }

  throw new Error(
    'クライアントマスターIDが未保存です。MA2_setupを実行してください。'
  );
}


function MA2_findClient_(masterSheet, normalizedName) {
  const lastRow = masterSheet.getLastRow();

  if (lastRow < MA2_CONFIG.MASTER_START_ROW) {
    throw new Error(
      'クライアントマスターにデータがありません。'
    );
  }

  const rowCount =
    lastRow - MA2_CONFIG.MASTER_START_ROW + 1;

  const range = masterSheet.getRange(
    MA2_CONFIG.MASTER_START_ROW,
    1,
    rowCount,
    MA2_CONFIG.MASTER_COLUMNS.SUPPORT_REPORT
  );

  const rawValues = range.getValues();
  const displayValues = range.getDisplayValues();
  const matches = [];

  for (let i = 0; i < rowCount; i++) {
    const rawName = displayValues[i][
      MA2_CONFIG.MASTER_COLUMNS.CLIENT_NAME - 1
    ];

    if (
      MA2_normalizeName_(rawName) !== normalizedName
    ) {
      continue;
    }

    const actualRow =
      MA2_CONFIG.MASTER_START_ROW + i;

    const reportCell = masterSheet.getRange(
      actualRow,
      MA2_CONFIG.MASTER_COLUMNS.SUPPORT_REPORT
    );

    matches.push({
      row: actualRow,
      enrollmentStatus:
        displayValues[i][
          MA2_CONFIG.MASTER_COLUMNS.ENROLLMENT_STATUS - 1
        ],
      startDate:
        rawValues[i][
          MA2_CONFIG.MASTER_COLUMNS.START_DATE - 1
        ],
      contractDate:
        rawValues[i][
          MA2_CONFIG.MASTER_COLUMNS.CONTRACT_DATE - 1
        ],
      supportReportId:
        MA2_getSpreadsheetIdFromCell_(reportCell)
    });
  }

  if (matches.length === 0) {
    throw new Error(
      `クライアントマスターF列に一致する氏名がありません。照合名：${normalizedName}`
    );
  }

  if (matches.length > 1) {
    throw new Error(
      `同じ氏名が${matches.length}件あります。誤反映防止のため停止しました。`
    );
  }

  return matches[0];
}


function MA2_determineRound_(
  surveyConfig,
  dayDifference,
  contractDayDifference
) {
  const isInitial = surveyConfig.useContractDateForInitial
    ? contractDayDifference >= 0 && dayDifference <= 3
    : dayDifference <= 0;

  if (isInitial) {
    return {
      roundKey: 'INITIAL',
      roundLabel:
        surveyConfig.periods.INITIAL.roundLabel
    };
  }

  for (const key of [
    'MONTH_1',
    'MONTH_2',
    'MONTH_3'
  ]) {
    const period = surveyConfig.periods[key];

    if (
      dayDifference >= period.minDay &&
      dayDifference <= period.maxDay
    ) {
      return {
        roundKey: period.roundKey,
        roundLabel: period.roundLabel
      };
    }
  }

  return null;
}


function MA2_getDayDifference_(
  responseDate,
  startDate,
  timeZone
) {
  const responseUtc = MA2_toUtcDateOnly_(
    responseDate,
    timeZone
  );

  const startUtc = MA2_toUtcDateOnly_(
    startDate,
    timeZone
  );

  return Math.round(
    (responseUtc.getTime() - startUtc.getTime()) /
    86400000
  );
}


function MA2_toUtcDateOnly_(date, timeZone) {
  const text = Utilities.formatDate(
    date,
    timeZone,
    'yyyy-MM-dd'
  );

  const parts = text.split('-').map(Number);

  return new Date(
    Date.UTC(
      parts[0],
      parts[1] - 1,
      parts[2]
    )
  );
}


function MA2_formResponseToMap_(formResponse) {
  const answers = {};

  formResponse.getItemResponses().forEach(itemResponse => {
    const key = MA2_normalizeText_(
      itemResponse.getItem().getTitle()
    );

    answers[key] = MA2_answerToString_(
      itemResponse.getResponse()
    );
  });

  return answers;
}


function MA2_answerToString_(response) {
  if (
    response === null ||
    response === undefined
  ) {
    return '';
  }

  if (Array.isArray(response)) {
    return response.map(String).join('、');
  }

  return String(response);
}


function MA2_getFirstAnswer_(answers, candidates) {
  for (const title of candidates) {
    const key = MA2_normalizeText_(title);

    if (
      Object.prototype.hasOwnProperty.call(
        answers,
        key
      ) &&
      String(answers[key]).trim() !== ''
    ) {
      return answers[key];
    }
  }

  return '';
}


function MA2_writeAnswers_(
  targetSheet,
  surveyConfig,
  answers,
  targetColumn
) {
  const rowMap = MA2_buildRowMap_(
    targetSheet,
    surveyConfig.targetLabelColumn
  );

  let writtenCount = 0;
  const missingItems = [];

  surveyConfig.itemMappings.forEach(mapping => {
    const sourceKey = MA2_normalizeText_(
      mapping.sourceTitle
    );

    const targetKey = MA2_normalizeText_(
      mapping.targetLabel
    );

    if (
      !Object.prototype.hasOwnProperty.call(
        answers,
        sourceKey
      )
    ) {
      missingItems.push(
        `フォーム「${mapping.sourceTitle}」`
      );
      return;
    }

    const targetRow = rowMap[targetKey];

    if (!targetRow) {
      missingItems.push(
        `反映先「${mapping.targetLabel}」`
      );
      return;
    }

    MA2_setMergedAware_(
      targetSheet,
      targetRow,
      targetColumn,
      answers[sourceKey]
    );

    writtenCount++;
  });

  if (writtenCount === 0) {
    throw new Error(
      '個別サポート日報へ反映できる項目が1件もありません。'
    );
  }

  SpreadsheetApp.flush();

  return {
    writtenCount: writtenCount,
    missingItems: missingItems
  };
}


function MA2_buildRowMap_(
  sheet,
  labelColumn
) {
  const lastRow = Math.max(
    sheet.getLastRow(),
    1
  );

  const values = sheet.getRange(
    1,
    labelColumn,
    lastRow,
    1
  ).getDisplayValues();

  const map = {};

  values.forEach((row, index) => {
    const key = MA2_normalizeText_(row[0]);

    if (key && !map[key]) {
      map[key] = index + 1;
    }
  });

  return map;
}


function MA2_setMergedAware_(
  sheet,
  row,
  column,
  value
) {
  const range = sheet.getRange(
    row,
    column
  );

  const merged = range.getMergedRanges();

  if (merged.length) {
    merged[0].getCell(1, 1).setValue(value);
  } else {
    range.setValue(value);
  }
}


function MA2_appendHistory_(
  historySheet,
  data
) {
  historySheet.appendRow([
    new Date(),
    data.surveyKey || '',
    data.surveyName || '',
    data.responseId || '',
    data.responseTimestamp || '',
    data.rawClientName || '',
    data.normalizedClientName || '',
    data.clientRow || '',
    data.roundKey || '',
    data.roundLabel || '',
    data.dayDifference === 0
      ? 0
      : (data.dayDifference || ''),
    data.targetSpreadsheetId || '',
    data.action || '',
    data.result || '',
    data.writtenCount === 0
      ? 0
      : (data.writtenCount || ''),
    data.detail || ''
  ]);
}


function MA2_appendLog_(
  logSheet,
  data
) {
  logSheet.appendRow([
    new Date(),
    data.level || 'INFO',
    data.surveyKey || '',
    data.surveyName || '',
    data.responseId || '',
    data.clientName || '',
    data.clientRow || '',
    data.roundLabel || '',
    data.message || '',
    data.detail || ''
  ]);
}


function MA2_isResponseProcessed_(
  historySheet,
  surveyKey,
  responseId
) {
  if (
    !responseId ||
    historySheet.getLastRow() < 2
  ) {
    return false;
  }

  const values = historySheet.getRange(
    2,
    2,
    historySheet.getLastRow() - 1,
    13
  ).getDisplayValues();

  return values.some(row => {
    return (
      row[0] === surveyKey &&
      row[2] === responseId &&
      ['SUCCESS', 'SKIPPED'].includes(row[12])
    );
  });
}


function MA2_hasSuccessfulRound_(
  historySheet,
  surveyKey,
  clientRow,
  roundKey
) {
  if (historySheet.getLastRow() < 2) {
    return false;
  }

  const values = historySheet.getRange(
    2,
    2,
    historySheet.getLastRow() - 1,
    13
  ).getDisplayValues();

  return values.some(row => {
    return (
      row[0] === surveyKey &&
      String(row[6]) === String(clientRow) &&
      row[7] === roundKey &&
      row[12] === 'SUCCESS'
    );
  });
}


function MA2_ensureManagementSheets_(ss) {
  const definitions = [
    {
      name: MA2_CONFIG.SETTINGS_SHEET_NAME,
      headers: [
        'バージョン',
        'アンケートキー',
        'アンケート名',
        'フォームID',
        '回答スプレッドシートID',
        'トリガー関数',
        '有効',
        '更新日時'
      ]
    },
    {
      name: MA2_CONFIG.HISTORY_SHEET_NAME,
      headers: [
        '処理日時',
        'アンケートキー',
        'アンケート名',
        '回答ID',
        '回答日時',
        '回答氏名',
        '正規化氏名',
        'クライアントマスター行',
        '回数キー',
        '回数',
        '開始日との差',
        '反映先スプレッドシートID',
        '処理種別',
        '結果',
        '反映件数',
        '詳細'
      ]
    },
    {
      name: MA2_CONFIG.LOG_SHEET_NAME,
      headers: [
        '記録日時',
        'レベル',
        'アンケートキー',
        'アンケート名',
        '回答ID',
        '氏名',
        'クライアントマスター行',
        '回数',
        'メッセージ',
        '詳細'
      ]
    }
  ];

  definitions.forEach(def => {
    let sheet = ss.getSheetByName(def.name);

    if (!sheet) {
      sheet = ss.insertSheet(def.name);
    }

    sheet.getRange(
      1,
      1,
      1,
      def.headers.length
    ).setValues([def.headers]);

    sheet.getRange(
      1,
      1,
      1,
      def.headers.length
    )
      .setFontWeight('bold')
      .setBackground('#d9eaf7');

    sheet.setFrozenRows(1);
  });
}


function MA2_writeSettings_(ss, surveyConfigs) {
  const sheet = ss.getSheetByName(
    MA2_CONFIG.SETTINGS_SHEET_NAME
  );

  if (!sheet) {
    throw new Error(
      '設定管理シートがありません。'
    );
  }

  if (sheet.getLastRow() > 1) {
    sheet.getRange(
      2,
      1,
      sheet.getLastRow() - 1,
      sheet.getLastColumn()
    ).clearContent();
  }

  const rows = [
    surveyConfigs.METABOLISM,
    surveyConfigs.BODY_MEASUREMENT
  ].map(survey => [
    MA2_CONFIG.VERSION,
    survey.surveyKey,
    survey.surveyName,
    '',
    '',
    survey.triggerHandler,
    true,
    new Date()
  ]);

  sheet.getRange(
    2,
    1,
    rows.length,
    rows[0].length
  ).setValues(rows);
}


function MA2_removeMonthlySurveyTriggers_() {
  const handlers = [
    'MA_handleMetabolismSubmit',
    'MA_handleBodyMeasurementSubmit',
    'MA2_handleMetabolismSubmit',
    'MA2_handleBodyMeasurementSubmit'
  ];

  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (
      handlers.includes(
        trigger.getHandlerFunction()
      )
    ) {
      ScriptApp.deleteTrigger(trigger);
    }
  });
}


function MA2_createFormTriggerIfNeeded_(
  surveyConfig
) {
  const exists =
    ScriptApp.getProjectTriggers().some(
      trigger =>
        trigger.getHandlerFunction() ===
        surveyConfig.triggerHandler
    );

  if (exists) {
    return;
  }

  const form = MA2_openFormForRead_(
    surveyConfig.formId
  );

  ScriptApp.newTrigger(
    surveyConfig.triggerHandler
  )
    .forForm(form)
    .onFormSubmit()
    .create();
}


function MA2_getResponseId_(formResponse) {
  try {
    return String(
      formResponse.getId() || ''
    );
  } catch (error) {
    return '';
  }
}


function MA2_getSpreadsheetIdFromCell_(cell) {
  const candidates = [
    cell.getValue(),
    cell.getDisplayValue(),
    cell.getFormula()
  ];

  try {
    const richText = cell.getRichTextValue();

    if (richText) {
      const directUrl = richText.getLinkUrl();

      if (directUrl) {
        candidates.push(directUrl);
      }

      richText.getRuns().forEach(run => {
        const url = run.getLinkUrl();

        if (url) {
          candidates.push(url);
        }
      });
    }
  } catch (error) {
    // 無視
  }

  for (const candidate of candidates) {
    const id = MA2_extractSpreadsheetId_(
      candidate
    );

    if (id) {
      return id;
    }
  }

  return '';
}


function MA2_extractSpreadsheetId_(value) {
  const text = String(
    value || ''
  ).trim();

  if (!text) {
    return '';
  }

  const urlMatch = text.match(
    /\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/
  );

  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }

  const idMatch = text.match(
    /^[a-zA-Z0-9_-]{20,}$/
  );

  return idMatch ? idMatch[0] : '';
}


function MA2_normalizeName_(value) {
  return String(
    value || ''
  )
    .normalize('NFKC')
    .replace(/[\s\u3000]+/g, '')
    .trim();
}


function MA2_normalizeText_(value) {
  return String(
    value || ''
  )
    .normalize('NFKC')
    .replace(/[\s\u3000]+/g, '')
    .trim();
}


function MA2_isValidDate_(value) {
  return (
    value instanceof Date &&
    !isNaN(value.getTime())
  );
}


function MA2_getErrorDetail_(error) {
  if (!error) {
    return '';
  }

  return [
    error.name || '',
    error.message || String(error),
    error.stack || ''
  ]
    .filter(Boolean)
    .join('\n');
}

/* ============================================================
 * 13. 過去回答の手動取り込み
 * ============================================================ */

/**
 * 代謝チェックシートの過去回答を取り込む。
 *
 * 必要なときだけ手動実行する。
 */
function MA2_importPastMetabolismResponses() {
  const surveyConfigs =
    MA2_getRuntimeSurveyConfigs_();

  MA2_importPastResponses_(
    surveyConfigs.METABOLISM
  );
}


/**
 * 部位測定シートの過去回答を取り込む。
 *
 * 必要なときだけ手動実行する。
 */
function MA2_importPastBodyMeasurementResponses() {
  const surveyConfigs =
    MA2_getRuntimeSurveyConfigs_();

  MA2_importPastResponses_(
    surveyConfigs.BODY_MEASUREMENT
  );
}


/**
 * 代謝チェック・部位測定の過去回答を
 * 両方まとめて取り込む。
 */
function MA2_importAllPastResponses() {
  const surveyConfigs =
    MA2_getRuntimeSurveyConfigs_();

  MA2_importPastResponses_(
    surveyConfigs.METABOLISM
  );

  MA2_importPastResponses_(
    surveyConfigs.BODY_MEASUREMENT
  );

  const ss = MA2_getMasterSpreadsheet_();

  ss.toast(
    '過去回答の一括取り込みが完了しました。',
    'MA2',
    8
  );
}


/**
 * 指定フォームの過去回答を古い順に処理する。
 *
 * ・処理済み回答は反映履歴を確認してスキップ
 * ・同じ期間内の再回答は最新回答で上書き
 * ・対象期間外やエラーも既存処理と同様に履歴へ記録
 */
function MA2_importPastResponses_(surveyConfig) {
  const form = MA2_openFormForRead_(
    surveyConfig.formId
  );

  const responses = form
    .getResponses()
    .slice()
    .sort((a, b) => {
      return (
        a.getTimestamp().getTime() -
        b.getTimestamp().getTime()
      );
    });

  let processedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;

  console.log(
    `${surveyConfig.surveyName}の過去回答取込を開始します。` +
    `回答数：${responses.length}件`
  );

  responses.forEach((formResponse, index) => {
    try {
      const responseId =
        MA2_getResponseId_(formResponse);

      const context = MA2_getContext_();

      if (
        responseId &&
        MA2_isResponseProcessed_(
          context.historySheet,
          surveyConfig.surveyKey,
          responseId
        )
      ) {
        skippedCount++;

        console.log(
          `${index + 1}/${responses.length}：` +
          `処理済みのためスキップ`
        );

        return;
      }

      MA2_processFormSubmit_(
        {
          response: formResponse
        },
        surveyConfig
      );

      processedCount++;

      console.log(
        `${index + 1}/${responses.length}：処理完了`
      );

    } catch (error) {
      errorCount++;

      console.error(
        `${index + 1}/${responses.length}：処理失敗`,
        error
      );
    }
  });

  const summary = [
    `${surveyConfig.surveyName}の過去回答取込が完了しました。`,
    `全回答：${responses.length}件`,
    `処理対象：${processedCount}件`,
    `処理済みスキップ：${skippedCount}件`,
    `取込処理の例外：${errorCount}件`
  ].join('\n');

  console.log(summary);

  const ss = MA2_getMasterSpreadsheet_();

  ss.toast(
    summary,
    'MA2 過去回答取込',
    10
  );
}
