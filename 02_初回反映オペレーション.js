/**
 * ============================================================
 * 02_初回反映オペレーション.gs
 * ============================================================
 *
 * 【主な処理】
 * ・クライアントマスターB列が「実行」になった行を処理
 * ・サポート日報へ基本情報を反映
 * ・既存カレンダーの日付セルを土日祝日で色分け
 * ・当日のDay番号セルを黄色・太字で強調
 *
 * 【ステータスの流れ】
 * 実行 → 反映中 → 終了
 *                 └→ エラー
 */


/* ============================================================
 * 基本設定
 * ============================================================
 */

/** クライアントマスターのシート名 */
const MASTER_SHEET_NAME = 'クライアントマスター';

/** サポート日報内の基本情報反映先シート名 */
const CLIENT_DASHBOARD_SHEET_NAME = 'クライアントダッシュボード';

/** 既存カレンダーの書式更新対象シート名 */
const CALENDAR_DASHBOARD_SHEET_NAME = '記録ダッシュボード';



/* ============================================================
 * クライアントマスターの列番号
 * ============================================================
 *
 * A列＝1、B列＝2、C列＝3……
 */

const INITIAL_REFLECTION_COLUMN = 2;  // B列：初期反映オペレーション
const ADMISSION_STATUS_COLUMN = 3;    // C列：入会オペレーション
const INITIAL_REFLECTION_CLIENT_ID_COLUMN = 4;          // D列：顧客ID
const INITIAL_REFLECTION_LINE_NAME_COLUMN = 5;          // E列：LINE name
const INITIAL_REFLECTION_CLIENT_NAME_COLUMN = 6;        // F列：クライアント名
const INITIAL_REFLECTION_COURSE_NAME_COLUMN = 7;         // G列：コース名
const INITIAL_REFLECTION_START_DATE_COLUMN = 11;         // K列：開始日
const INITIAL_REFLECTION_EMAIL_COLUMN = 13;              // M列：mailaddress
const INITIAL_REFLECTION_SUPPORT_SHEET_URL_COLUMN = 18;  // R列：サポート日報URL

/** 使用する最大列番号 */
const MASTER_LAST_REQUIRED_COLUMN = 18;


/* ============================================================
 * ステータス
 * ============================================================
 */

const STATUS_EXECUTE = '実行';
const STATUS_PROCESSING = '反映中';
const STATUS_COMPLETE = '完了';
const STATUS_ERROR = 'エラー';


/* ============================================================
 * クライアントダッシュボードの反映先セル
 * ============================================================
 */

const CLIENT_ID_DESTINATION_CELL = 'M1';
const EMAIL_DESTINATION_CELL = 'M2';
const CLIENT_NAME_DESTINATION_CELL = 'B7';
const LINE_NAME_DESTINATION_CELL = 'D7';
const COURSE_NAME_DESTINATION_CELL = 'F7';
const START_DATE_DESTINATION_CELL = 'H7';
const END_DATE_DESTINATION_CELL = 'J7';
const METABOLIC_SCORE_DESTINATION_CELL = 'D16';
const METABOLIC_EVALUATION_DESTINATION_CELL = 'E16';
const METABOLIC_JUDGMENT_DESTINATION_CELL = 'F16';

const END_DATE_FORMULA =
  '=IF(OR(H7="",F7=""),"",' +
  'IF(REGEXMATCH(F7,"[3３][かヶケヵカ]月"),H7+90,' +
  'IF(REGEXMATCH(F7,"[6６][かヶケヵカ]月"),H7+180,"")))';

const END_DATE_FORMULA_VERSION_2 =
  '=IF(OR(H7="",F7=""),"",' +
  'IF(REGEXMATCH(F7,"[3３][かヶケヵカ]月"),H7+90,' +
  'IF(REGEXMATCH(F7,"[6６][かヶケヵカ]月"),H7+180,"")))';

const METABOLIC_SCORE_FORMULA =
  '=IF(\'記録の比較\'!R30<>"",\'記録の比較\'!R30,' +
  'IF(\'記録の比較\'!P30<>"",\'記録の比較\'!P30,' +
  'IF(\'記録の比較\'!N30<>"",\'記録の比較\'!N30,' +
  'IF(\'記録の比較\'!L30<>"",\'記録の比較\'!L30,""))))';

const METABOLIC_EVALUATION_FORMULA =
  '=IF(\'記録の比較\'!R32<>"",\'記録の比較\'!R32,' +
  'IF(\'記録の比較\'!P32<>"",\'記録の比較\'!P32,' +
  'IF(\'記録の比較\'!N32<>"",\'記録の比較\'!N32,' +
  'IF(\'記録の比較\'!L32<>"",\'記録の比較\'!L32,""))))';

const METABOLIC_JUDGMENT_FORMULA =
  '=IF(\'記録の比較\'!R34<>"",\'記録の比較\'!R34,' +
  'IF(\'記録の比較\'!P34<>"",\'記録の比較\'!P34,' +
  'IF(\'記録の比較\'!N34<>"",\'記録の比較\'!N34,' +
  'IF(\'記録の比較\'!L34<>"",\'記録の比較\'!L34,""))))';


/* ============================================================
 * カレンダー範囲
 * ============================================================
 *
 * 配列の同じ位置同士が対応します。
 *
 * A5:A34 ↔ B5:B34
 * G5:G34 ↔ H5:H34
 * M5:M34 ↔ N5:N34
 */

const CALENDAR_DAY_RANGES = [
  'A5:A34',
  'G5:G34',
  'M5:M34'
];

const CALENDAR_DATE_RANGES = [
  'B5:B34',
  'H5:H34',
  'N5:N34'
];


/* ============================================================
 * カレンダーの色
 * ============================================================
 */

const SATURDAY_BACKGROUND_COLOR = '#D9EAF7';      // 薄い青
const SUNDAY_HOLIDAY_BACKGROUND_COLOR = '#FCE8E6'; // 薄い赤
const NORMAL_BACKGROUND_COLOR = '#FFFFFF';         // 白
const TODAY_BACKGROUND_COLOR = '#FFF2CC';          // 黄色


/* ============================================================
 * 日付・祝日設定
 * ============================================================
 */

/** 日付判定に使用するタイムゾーン */
const CALENDAR_TIME_ZONE = 'Asia/Tokyo';

/** Googleカレンダー「日本の祝日」のカレンダーID保存用キー */
const REFLECTION_HOLIDAY_CALENDAR_ID_PROPERTY =
  'REFLECTION_HOLIDAY_CALENDAR_ID';


/* ============================================================
 * トリガー・プロパティ設定
 * ============================================================
 */

/**
 * 毎日のカレンダー更新で使用する、
 * クライアントマスターのスプレッドシートID保存用キー
 */
const MASTER_SPREADSHEET_ID_PROPERTY =
  'INITIAL_REFLECTION_MASTER_SPREADSHEET_ID';

/** 毎日のカレンダー更新を行う時間 */
const DAILY_CALENDAR_UPDATE_HOUR = 5;


/**
 * ============================================================
 * メイン関数
 * インストール型「編集時」トリガーで実行する
 * ============================================================
 *
 * @param {GoogleAppsScript.Events.SheetsOnEdit} e 編集イベント
 */
function handleInitialReflectionEdit(e) {
  if (!e || !e.range || !e.source) {
    console.log(
      'イベントオブジェクトが取得できません。' +
      'この関数はインストール型編集トリガーから実行してください。'
    );
    return;
  }

  const editedRange = e.range;
  const editedSheet = editedRange.getSheet();

  // 対象シート以外の編集は何もしない
  if (editedSheet.getName() !== MASTER_SHEET_NAME) {
    return;
  }

  // 編集範囲にB列が含まれていなければ何もしない
  if (!rangeIncludesColumn_(editedRange, INITIAL_REFLECTION_COLUMN)) {
    return;
  }

  const firstEditedRow = Math.max(
    editedRange.getRow(),
    HEADER_ROW + 1
  );

  const lastEditedRow = editedRange.getLastRow();

  // 見出し行しか編集されていない場合
  if (firstEditedRow > lastEditedRow) {
    return;
  }

  const lock = LockService.getScriptLock();

  try {
    // 同時実行による競合を防止
    if (!lock.tryLock(30000)) {
      e.source.toast(
        '別の反映処理が実行中です。しばらくしてから再度お試しください。',
        '初期情報反映',
        5
      );
      return;
    }

    // 毎日のカレンダー更新に使うため、
    // マスタースプレッドシートIDを保存する
    saveMasterSpreadsheetId_(e.source.getId());

    // 複数行の一括貼り付けにも対応
    for (let row = firstEditedRow; row <= lastEditedRow; row++) {
      const operationValue = editedSheet
        .getRange(row, INITIAL_REFLECTION_COLUMN)
        .getDisplayValue()
        .trim();

      // B列が「実行」の行だけ処理
      if (operationValue !== STATUS_EXECUTE) {
        continue;
      }

      processInitialReflectionRow_(e.source, editedSheet, row);
    }
  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}


/**
 * ============================================================
 * 対象の1行を処理する
 * ============================================================
 *
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} masterSpreadsheet
 * @param {GoogleAppsScript.Spreadsheet.Sheet} masterSheet
 * @param {number} row 対象行番号
 */
function processInitialReflectionRow_(
  masterSpreadsheet,
  masterSheet,
  row
) {
  const statusCell = masterSheet.getRange(
    row,
    INITIAL_REFLECTION_COLUMN
  );

  let clientName = '';

  try {
    const rowValues = masterSheet
      .getRange(row, 1, 1, MASTER_LAST_REQUIRED_COLUMN)
      .getValues()[0];

    clientName = normalizeText_(
      rowValues[INITIAL_REFLECTION_CLIENT_NAME_COLUMN - 1]
    );

    const admissionStatus = normalizeText_(
      rowValues[ADMISSION_STATUS_COLUMN - 1]
    );

    const clientId = normalizeText_(
      rowValues[INITIAL_REFLECTION_CLIENT_ID_COLUMN - 1]
    );

    const lineName = normalizeText_(
      rowValues[INITIAL_REFLECTION_LINE_NAME_COLUMN - 1]
    );

    const courseName = normalizeText_(
      rowValues[INITIAL_REFLECTION_COURSE_NAME_COLUMN - 1]
    );

    const startDateValue =
      rowValues[INITIAL_REFLECTION_START_DATE_COLUMN - 1];

    const email = normalizeText_(
      rowValues[INITIAL_REFLECTION_EMAIL_COLUMN - 1]
    );

    const supportSheetUrl = normalizeText_(
      rowValues[INITIAL_REFLECTION_SUPPORT_SHEET_URL_COLUMN - 1]
    );

    // 必須項目を確認
    const missingItems = validateRequiredInformation_({
      admissionStatus: admissionStatus,
      clientName: clientName,
      courseName: courseName,
      startDate: startDateValue,
      email: email,
      supportSheetUrl: supportSheetUrl
    });

    if (missingItems.length > 0) {
      statusCell.setValue(STATUS_ERROR);

      console.log(
        '初期反映を中止しました。' +
        ' 行番号: ' + row +
        '、クライアント名: ' + (clientName || '未入力') +
        '、不足・不備項目: ' + missingItems.join('、')
      );

      masterSpreadsheet.toast(
        '必要な情報を入力してから実行してください',
        '初期情報反映',
        5
      );

      return;
    }

    const holidayCalendar =
      REFLECTION_getHolidayCalendar_();

    // 処理開始
    statusCell.setValue(STATUS_PROCESSING);
    SpreadsheetApp.flush();

    const spreadsheetId =
      extractSpreadsheetId_(supportSheetUrl);

    const supportSpreadsheet =
      SpreadsheetApp.openById(spreadsheetId);

    const clientDashboardSheet =
      supportSpreadsheet.getSheetByName(
        CLIENT_DASHBOARD_SHEET_NAME
      );

    if (!clientDashboardSheet) {
      throw new Error(
        'サポート日報に「' +
        CLIENT_DASHBOARD_SHEET_NAME +
        '」シートが見つかりません。'
      );
    }

    const calendarDashboardSheet =
      supportSpreadsheet.getSheetByName(
        CALENDAR_DASHBOARD_SHEET_NAME
      );

    if (!calendarDashboardSheet) {
      throw new Error(
        'サポート日報に「' +
        CALENDAR_DASHBOARD_SHEET_NAME +
        '」シートが見つかりません。'
      );
    }

    const startDate = normalizeDate_(startDateValue);

    // 基本情報を反映
    reflectBasicInformation_(
      clientDashboardSheet,
      {
        clientId: clientId,
        clientName: clientName,
        lineName: lineName,
        email: email,
        startDate: startDate,
        courseName: courseName
      }
    );

    // 既存カレンダーの書式を更新
    formatExistingCalendar_(
      calendarDashboardSheet,
      holidayCalendar
    );

    // M1・マスターD/R列の反映後、作成済み日報へ再分析トリガーを保証する。
    // 失敗しても入会・初期反映の成果は巻き戻さず、WARNINGとして残す。
    SpreadsheetApp.flush();
    let reanalysisTriggerResult;
    try {
      if (typeof BTORREANALYSIS_ensureSupportDailyEditTrigger_ !==
          'function') {
        throw new Error('BTORREANALYSIS_TRIGGER_HELPER_UNAVAILABLE');
      }
      reanalysisTriggerResult =
        BTORREANALYSIS_ensureSupportDailyEditTrigger_(
          spreadsheetId,
          clientId
        );
    } catch (triggerError) {
      reanalysisTriggerResult = {
        status: 'BLOCKING',
        existingTriggerCount: 0,
        triggerCreated: false,
        blockingReasonCodes: ['BTORREANALYSIS_TRIGGER_UNEXPECTED_ERROR']
      };
    }
    console.log('INITIAL_REFLECTION_REANALYSIS_TRIGGER ' + JSON.stringify({
      integrationStatus:
        reanalysisTriggerResult.status === 'CREATED' ||
        reanalysisTriggerResult.status === 'ALREADY_EXISTS' ?
          'SUCCESS' : 'WARNING',
      status: reanalysisTriggerResult.status,
      existingTriggerCount: reanalysisTriggerResult.existingTriggerCount,
      triggerCreated: reanalysisTriggerResult.triggerCreated,
      blockingReasonCodes:
        (reanalysisTriggerResult.blockingReasonCodes || []).slice()
    }));

    // 正常終了
    statusCell.setValue("終了");

    masterSpreadsheet.toast(
      'サポート日報へ初期情報を反映しました',
      '初期情報反映',
      5
    );

    console.log(
      '初期情報の反映が完了しました。' +
      ' 行番号: ' + row +
      '、クライアント名: ' + clientName
    );
  } catch (error) {
    statusCell.setValue(STATUS_ERROR);

    const errorMessage =
      error && error.message
        ? error.message
        : String(error);

    console.error(
      '初期情報の反映中にエラーが発生しました。' +
      ' 行番号: ' + row +
      '、クライアント名: ' + (clientName || '未入力') +
      '、エラー: ' + errorMessage +
      '\n' +
      (error && error.stack ? error.stack : '')
    );

    masterSpreadsheet.toast(
      '初期情報の反映中にエラーが発生しました',
      '初期情報反映',
      5
    );
  }
}


/**
 * ============================================================
 * 基本情報をクライアントダッシュボードへ反映する
 * ============================================================
 *
 * @param {GoogleAppsScript.Spreadsheet.Sheet} dashboardSheet
 * @param {{
 *   clientId: string,
 *   clientName: string,
 *   lineName: string,
 *   email: string,
 *   startDate: Date,
 *   courseName: string
 * }} information
 */
function reflectBasicInformation_(
  dashboardSheet,
  information
) {
  const dashboardVersion = KUROKO_getDashboardVersion_(dashboardSheet);
  const cellMap = KUROKO_getDashboardCellMap_(
    dashboardSheet,
    dashboardVersion
  );
  const targetCells = [
    cellMap.clientId,
    cellMap.clientName,
    cellMap.lineName,
    cellMap.planName,
    cellMap.startDate,
    cellMap.endDate,
    cellMap.metabolicScore,
    cellMap.metabolicEvaluation
  ];
  if (dashboardVersion === 'VERSION_2' && cellMap.dashboardTitle) {
    targetCells.push(cellMap.dashboardTitle);
  }
  if (cellMap.email) targetCells.push(cellMap.email);
  if (cellMap.metabolicJudgment) {
    targetCells.push(cellMap.metabolicJudgment);
  }
  KUROKO_validateDashboardTargetCells_(dashboardSheet, targetCells);

  if (dashboardVersion === 'VERSION_2' && cellMap.dashboardTitle) {
    dashboardSheet
      .getRange(cellMap.dashboardTitle)
      .setValue(information.clientName + ' 様 Client Dashboard');
  }

  dashboardSheet
    .getRange(cellMap.clientId)
    .setValue(information.clientId);

  dashboardSheet
    .getRange(cellMap.clientName)
    .setValue(information.clientName);

  dashboardSheet
    .getRange(cellMap.lineName)
    .setValue(information.lineName);

  if (cellMap.email) {
    dashboardSheet
      .getRange(cellMap.email)
      .setValue(information.email);
  }

  dashboardSheet
    .getRange(cellMap.startDate)
    .setValue(information.startDate);

  dashboardSheet
    .getRange(cellMap.planName)
    .setValue(information.courseName);

  dashboardSheet
    .getRange(cellMap.endDate)
    .setFormula(
      dashboardVersion === 'VERSION_2'
        ? END_DATE_FORMULA_VERSION_2
        : END_DATE_FORMULA
    );

  dashboardSheet
    .getRange(cellMap.metabolicScore)
    .setFormula(METABOLIC_SCORE_FORMULA);

  dashboardSheet
    .getRange(cellMap.metabolicEvaluation)
    .setFormula(METABOLIC_EVALUATION_FORMULA);

  if (cellMap.metabolicJudgment) {
    dashboardSheet
      .getRange(cellMap.metabolicJudgment)
      .setFormula(METABOLIC_JUDGMENT_FORMULA);
  }
}


/**
 * ============================================================
 * 既存カレンダーの書式を更新する
 * ============================================================
 *
 * ・日付、Day番号、数式は変更しない
 * ・日付セルの背景色のみ変更
 * ・Day番号セルの背景色と太字のみ変更
 *
 * @param {GoogleAppsScript.Spreadsheet.Sheet} dashboardSheet
 * @param {GoogleAppsScript.Calendar.Calendar} holidayCalendar
 */
function formatExistingCalendar_(
  dashboardSheet,
  holidayCalendar
) {
  validateCalendarRangeSettings_();

  const calendarPairs = getCalendarPairs_(
    dashboardSheet
  );

  const allDates = [];

  // すべての日付を収集
  calendarPairs.forEach(function (pair) {
    pair.dateValues.forEach(function (rowValues) {
      const date = tryNormalizeDate_(rowValues[0]);

      if (date) {
        allDates.push(date);
      }
    });
  });

  // 有効な日付が1件もない場合
  if (allDates.length === 0) {
    throw new Error(
      'カレンダーの日付セルに有効な日付が見つかりません。'
    );
  }

  const holidayDateSet =
    getJapaneseHolidayDateSet_(
      allDates,
      holidayCalendar
    );

  const today = getTodayInJapan_();
  const todayKey = formatDateKey_(today);

  calendarPairs.forEach(function (pair) {
    const dateBackgrounds = [];
    const dayBackgrounds = [];
    const dayFontWeights = [];

    for (let i = 0; i < pair.dateValues.length; i++) {
      const date =
        tryNormalizeDate_(pair.dateValues[i][0]);

      // 日付セルに有効な日付がない場合は白
      if (!date) {
        dateBackgrounds.push([
          NORMAL_BACKGROUND_COLOR
        ]);

        dayBackgrounds.push([
          NORMAL_BACKGROUND_COLOR
        ]);

        dayFontWeights.push(['normal']);
        continue;
      }

      const dateKey = formatDateKey_(date);
      const dayOfWeek = date.getDay();

      let dateBackground =
        NORMAL_BACKGROUND_COLOR;

      // 祝日を優先して赤色
      if (holidayDateSet.has(dateKey)) {
        dateBackground =
          SUNDAY_HOLIDAY_BACKGROUND_COLOR;
      } else if (dayOfWeek === 0) {
        // 日曜日
        dateBackground =
          SUNDAY_HOLIDAY_BACKGROUND_COLOR;
      } else if (dayOfWeek === 6) {
        // 土曜日
        dateBackground =
          SATURDAY_BACKGROUND_COLOR;
      }

      dateBackgrounds.push([dateBackground]);

      // 対応するDay番号セルの当日表示
      if (dateKey === todayKey) {
        dayBackgrounds.push([
          TODAY_BACKGROUND_COLOR
        ]);

        dayFontWeights.push(['bold']);
      } else {
        dayBackgrounds.push([
          NORMAL_BACKGROUND_COLOR
        ]);

        dayFontWeights.push(['normal']);
      }
    }

    // 日付セルは背景色だけ変更
    pair.dateRange.setBackgrounds(
      dateBackgrounds
    );

    // Day番号セルは背景色と太字だけ変更
    pair.dayRange
      .setBackgrounds(dayBackgrounds)
      .setFontWeights(dayFontWeights);
  });
}


/**
 * 日本の祝日カレンダーIDをScript Propertiesから取得する。
 *
 * @return {string} 前後空白を除去したカレンダーID
 */
function REFLECTION_getHolidayCalendarId_() {
  const propertyKey =
    REFLECTION_HOLIDAY_CALENDAR_ID_PROPERTY;

  const calendarId = String(
    PropertiesService
      .getScriptProperties()
      .getProperty(propertyKey) || ''
  ).trim();

  if (!calendarId) {
    throw new Error(
      '必須設定『' + propertyKey +
        '』が未設定です。Script Propertiesを確認してください。'
    );
  }

  return calendarId;
}


/**
 * 日本の祝日カレンダーを取得する。
 *
 * @return {GoogleAppsScript.Calendar.Calendar}
 */
function REFLECTION_getHolidayCalendar_() {
  const calendarId =
    REFLECTION_getHolidayCalendarId_();

  const holidayCalendar =
    CalendarApp.getCalendarById(calendarId);

  if (!holidayCalendar) {
    throw new Error(
      'Googleカレンダーの「日本の祝日」を取得できません。' +
        'Script Propertiesと実行アカウントの権限を確認してください。'
    );
  }

  return holidayCalendar;
}


/**
 * 祝日カレンダーIDが設定されているかだけを確認する。
 *
 * @return {boolean} 設定済みならtrue
 */
function REFLECTION_checkHolidayCalendarProperty() {
  REFLECTION_getHolidayCalendarId_();

  console.log(
    '「' +
      REFLECTION_HOLIDAY_CALENDAR_ID_PROPERTY +
      '」は設定済みです。'
  );

  return true;
}


/**
 * 日本の祝日カレンダーへ読み取り専用で接続確認する。
 *
 * @return {boolean} 接続できたらtrue
 */
function REFLECTION_checkHolidayCalendarConnection() {
  try {
    REFLECTION_getHolidayCalendar_();

    console.log(
      '日本の祝日カレンダーへの接続確認に成功しました。'
    );

    return true;
  } catch (error) {
    throw new Error(
      '日本の祝日カレンダーへ接続できません。' +
        'Script Propertiesと実行アカウントの権限を確認してください。'
    );
  }
}


/**
 * ============================================================
 * 日本の祝日を取得する
 * ============================================================
 *
 * @param {Date[]} dates カレンダー内の日付一覧
 * @param {GoogleAppsScript.Calendar.Calendar} holidayCalendar
 * @returns {Set<string>} yyyy-MM-dd形式の祝日一覧
 */
function getJapaneseHolidayDateSet_(
  dates,
  holidayCalendar
) {
  const normalizedDates = dates.map(function (date) {
    return normalizeDate_(date);
  });

  const earliestDate = new Date(
    Math.min.apply(
      null,
      normalizedDates.map(function (date) {
        return date.getTime();
      })
    )
  );

  const latestDate = new Date(
    Math.max.apply(
      null,
      normalizedDates.map(function (date) {
        return date.getTime();
      })
    )
  );

  // getEventsの終了時刻は範囲に含まれないため、
  // 最終日の翌日を終了時刻にする
  const endExclusive = new Date(
    latestDate.getFullYear(),
    latestDate.getMonth(),
    latestDate.getDate() + 1
  );

  const holidayEvents =
    holidayCalendar.getEvents(
      earliestDate,
      endExclusive
    );

  const holidayDateSet = new Set();

  holidayEvents.forEach(function (event) {
    let eventDate;

    if (event.isAllDayEvent()) {
      eventDate = event.getAllDayStartDate();
    } else {
      eventDate = event.getStartTime();
    }

    holidayDateSet.add(
      formatDateKey_(eventDate)
    );
  });

  return holidayDateSet;
}


/**
 * ============================================================
 * 毎日のカレンダー表示更新
 * ============================================================
 *
 * 毎朝の時間主導型トリガーから実行します。
 * 入会オペレーションが「完了」で、
 * サポート日報URLが入力されているクライアントを対象にします。
 */
function refreshAllClientCalendarsDaily() {
  const lock = LockService.getScriptLock();

  try {
    if (!lock.tryLock(30000)) {
      console.log(
        '別の処理が実行中のため、' +
        '毎日のカレンダー更新を中止しました。'
      );
      return;
    }

    const holidayCalendar =
      REFLECTION_getHolidayCalendar_();

    const masterSpreadsheet =
      openSavedMasterSpreadsheet_();

    const masterSheet =
      masterSpreadsheet.getSheetByName(
        MASTER_SHEET_NAME
      );

    if (!masterSheet) {
      throw new Error(
        '「' + MASTER_SHEET_NAME +
        '」シートが見つかりません。'
      );
    }

    const lastRow = masterSheet.getLastRow();

    if (lastRow <= HEADER_ROW) {
      return;
    }

    const numberOfRows =
      lastRow - HEADER_ROW;

    const values = masterSheet
      .getRange(
        HEADER_ROW + 1,
        1,
        numberOfRows,
        MASTER_LAST_REQUIRED_COLUMN
      )
      .getValues();

    values.forEach(function (rowValues, index) {
      const actualRow = HEADER_ROW + 1 + index;

      const admissionStatus = normalizeText_(
        rowValues[ADMISSION_STATUS_COLUMN - 1]
      );

      const supportSheetUrl = normalizeText_(
        rowValues[INITIAL_REFLECTION_SUPPORT_SHEET_URL_COLUMN - 1]
      );

      const clientName = normalizeText_(
        rowValues[INITIAL_REFLECTION_CLIENT_NAME_COLUMN - 1]
      );

      // 入会完了かつURLありのクライアントのみ更新
      if (
        admissionStatus !== STATUS_COMPLETE ||
        !supportSheetUrl
      ) {
        return;
      }

      try {
        const spreadsheetId =
          extractSpreadsheetId_(
            supportSheetUrl
          );

        const supportSpreadsheet =
          SpreadsheetApp.openById(
            spreadsheetId
          );

        const dashboardSheet =
          supportSpreadsheet.getSheetByName(
            CALENDAR_DASHBOARD_SHEET_NAME
          );

        if (!dashboardSheet) {
          throw new Error(
            '「' + CALENDAR_DASHBOARD_SHEET_NAME +
            '」シートが見つかりません。'
          );
        }

        formatExistingCalendar_(
          dashboardSheet,
          holidayCalendar
        );

        console.log(
          'カレンダー更新完了。' +
          ' 行番号: ' + actualRow +
          '、クライアント名: ' +
          (clientName || '未入力')
        );
      } catch (error) {
        console.error(
          '毎日のカレンダー更新でエラーが発生しました。' +
          ' 行番号: ' + actualRow +
          '、クライアント名: ' +
          (clientName || '未入力') +
          '、エラー: ' +
          (
            error && error.message
              ? error.message
              : String(error)
          )
        );
      }
    });
  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
  if (typeof BTORDASH64_refreshPendingBloodTests === 'function') {
    try {
      BTORDASH64_refreshPendingBloodTests();
    } catch (dashboardSyncError) {
      console.error('BTORDASH64_PERIODIC_SYNC_WARNING');
    }
  }
}


/**
 * ============================================================
 * 毎朝5時ごろのトリガーを作成する
 * ============================================================
 *
 * この関数は、初回のみスクリプト画面から手動実行してください。
 *
 * すでに同じ関数のトリガーがある場合は削除して作り直します。
 */
function setupDailyCalendarRefreshTrigger() {
  const activeSpreadsheet =
    SpreadsheetApp.getActiveSpreadsheet();

  if (!activeSpreadsheet) {
    throw new Error(
      'クライアントマスターのスプレッドシートに' +
      '紐づいたApps Scriptから実行してください。'
    );
  }

  saveMasterSpreadsheetId_(
    activeSpreadsheet.getId()
  );

  const handlerFunctionName =
    'refreshAllClientCalendarsDaily';

  ScriptApp.getProjectTriggers().forEach(
    function (trigger) {
      if (
        trigger.getHandlerFunction() ===
        handlerFunctionName
      ) {
        ScriptApp.deleteTrigger(trigger);
      }
    }
  );

  ScriptApp.newTrigger(handlerFunctionName)
    .timeBased()
    .atHour(DAILY_CALENDAR_UPDATE_HOUR)
    .everyDays(1)
    .inTimezone(CALENDAR_TIME_ZONE)
    .create();

  activeSpreadsheet.toast(
    '毎日のカレンダー更新トリガーを設定しました',
    'トリガー設定',
    5
  );
}


/**
 * ============================================================
 * 必須情報を確認する
 * ============================================================
 *
 * @param {{
 *   admissionStatus: string,
 *   clientName: string,
 *   courseName: string,
 *   startDate: *,
 *   email: string,
 *   supportSheetUrl: string
 * }} information
 *
 * @returns {string[]} 不足または不備の項目名
 */
function validateRequiredInformation_(information) {
  const missingItems = [];

  if (
    information.admissionStatus !==
    STATUS_COMPLETE
  ) {
    missingItems.push(
      'C列の入会オペレーションが「完了」ではありません'
    );
  }

  if (!information.clientName) {
    missingItems.push('F列：クライアント名');
  }

  if (!information.email) {
    missingItems.push('M列：mailaddress');
  }

  if (!information.courseName) {
    missingItems.push('G列：コース名');
  }

  if (!tryNormalizeDate_(information.startDate)) {
    missingItems.push('K列：開始日');
  }

  if (!information.supportSheetUrl) {
    missingItems.push('R列：サポート日報URL');
  } else {
    try {
      extractSpreadsheetId_(
        information.supportSheetUrl
      );
    } catch (error) {
      missingItems.push(
        'R列：有効なサポート日報URL'
      );
    }
  }

  return missingItems;
}


/**
 * ============================================================
 * URLからスプレッドシートIDを抽出する
 * ============================================================
 *
 * URL全体とID単体の両方に対応します。
 *
 * @param {*} urlOrId
 * @returns {string}
 */
function extractSpreadsheetId_(urlOrId) {
  const value = normalizeText_(urlOrId);

  if (!value) {
    throw new Error(
      'サポート日報URLが空です。'
    );
  }

  // 通常のGoogleスプレッドシートURL
  const urlMatch = value.match(
    /\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/
  );

  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }

  // 万が一、IDだけが保存されている場合にも対応
  if (/^[a-zA-Z0-9_-]{20,}$/.test(value)) {
    return value;
  }

  throw new Error(
    'R列から有効なスプレッドシートIDを抽出できません。'
  );
}


/**
 * ============================================================
 * カレンダーの日付範囲とDay範囲を取得する
 * ============================================================
 *
 * @param {GoogleAppsScript.Spreadsheet.Sheet} dashboardSheet
 * @returns {Array<{
 *   dayRange: GoogleAppsScript.Spreadsheet.Range,
 *   dateRange: GoogleAppsScript.Spreadsheet.Range,
 *   dateValues: Array<Array<*>>
 * }>}
 */
function getCalendarPairs_(dashboardSheet) {
  return CALENDAR_DAY_RANGES.map(
    function (dayRangeA1, index) {
      const dateRangeA1 =
        CALENDAR_DATE_RANGES[index];

      const dayRange =
        dashboardSheet.getRange(
          dayRangeA1
        );

      const dateRange =
        dashboardSheet.getRange(
          dateRangeA1
        );

      if (
        dayRange.getNumRows() !==
          dateRange.getNumRows() ||
        dayRange.getNumColumns() !==
          dateRange.getNumColumns()
      ) {
        throw new Error(
          'Day番号範囲「' +
          dayRangeA1 +
          '」と日付範囲「' +
          dateRangeA1 +
          '」のサイズが一致していません。'
        );
      }

      return {
        dayRange: dayRange,
        dateRange: dateRange,
        dateValues: dateRange.getValues()
      };
    }
  );
}


/**
 * カレンダー範囲の設定を確認する
 */
function validateCalendarRangeSettings_() {
  if (
    CALENDAR_DAY_RANGES.length !==
    CALENDAR_DATE_RANGES.length
  ) {
    throw new Error(
      'CALENDAR_DAY_RANGESと' +
      'CALENDAR_DATE_RANGESの設定数が一致していません。'
    );
  }

  if (CALENDAR_DAY_RANGES.length === 0) {
    throw new Error(
      'カレンダー範囲が設定されていません。'
    );
  }
}


/**
 * 編集された範囲に指定列が含まれるか確認する
 *
 * @param {GoogleAppsScript.Spreadsheet.Range} range
 * @param {number} columnNumber
 * @returns {boolean}
 */
function rangeIncludesColumn_(range, columnNumber) {
  return (
    range.getColumn() <= columnNumber &&
    range.getLastColumn() >= columnNumber
  );
}


/**
 * 日本時間の今日を取得する
 *
 * @returns {Date}
 */
function getTodayInJapan_() {
  const todayText = Utilities.formatDate(
    new Date(),
    CALENDAR_TIME_ZONE,
    'yyyy/MM/dd'
  );

  const parts = todayText
    .split('/')
    .map(Number);

  return new Date(
    parts[0],
    parts[1] - 1,
    parts[2]
  );
}


/**
 * 日付を時刻なしのDateへ変換する
 *
 * @param {*} value
 * @returns {Date}
 */
function normalizeDate_(value) {
  const date = tryNormalizeDate_(value);

  if (!date) {
    throw new Error(
      '有効な日付ではありません。値: ' +
      String(value)
    );
  }

  return date;
}


/**
 * 日付へ変換できる場合はDate、できない場合はnullを返す
 *
 * @param {*} value
 * @returns {Date|null}
 */
function tryNormalizeDate_(value) {
  if (
    value instanceof Date &&
    !isNaN(value.getTime())
  ) {
    return new Date(
      value.getFullYear(),
      value.getMonth(),
      value.getDate()
    );
  }

  if (
    typeof value === 'number' &&
    !isNaN(value)
  ) {
    const numericDate = new Date(value);

    if (!isNaN(numericDate.getTime())) {
      return new Date(
        numericDate.getFullYear(),
        numericDate.getMonth(),
        numericDate.getDate()
      );
    }
  }

  if (typeof value === 'string') {
    const trimmedValue = value.trim();

    if (!trimmedValue) {
      return null;
    }

    // 例：2026/7/30、2026-07-30
    const dateMatch = trimmedValue.match(
      /^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/
    );

    if (dateMatch) {
      const year = Number(dateMatch[1]);
      const month = Number(dateMatch[2]);
      const day = Number(dateMatch[3]);

      const parsedDate = new Date(
        year,
        month - 1,
        day
      );

      if (
        parsedDate.getFullYear() === year &&
        parsedDate.getMonth() === month - 1 &&
        parsedDate.getDate() === day
      ) {
        return parsedDate;
      }
    }

    const fallbackDate =
      new Date(trimmedValue);

    if (!isNaN(fallbackDate.getTime())) {
      return new Date(
        fallbackDate.getFullYear(),
        fallbackDate.getMonth(),
        fallbackDate.getDate()
      );
    }
  }

  return null;
}


/**
 * 日付を比較用のyyyy-MM-ddへ変換する
 *
 * @param {Date} date
 * @returns {string}
 */
function formatDateKey_(date) {
  return Utilities.formatDate(
    date,
    CALENDAR_TIME_ZONE,
    'yyyy-MM-dd'
  );
}


/**
 * 文字列を整える
 *
 * @param {*} value
 * @returns {string}
 */
function normalizeText_(value) {
  if (
    value === null ||
    value === undefined
  ) {
    return '';
  }

  return String(value).trim();
}


/**
 * クライアントマスターのIDを保存する
 *
 * @param {string} spreadsheetId
 */
function saveMasterSpreadsheetId_(spreadsheetId) {
  PropertiesService
    .getScriptProperties()
    .setProperty(
      MASTER_SPREADSHEET_ID_PROPERTY,
      spreadsheetId
    );
}


/**
 * 保存済みIDからクライアントマスターを開く
 *
 * @returns {GoogleAppsScript.Spreadsheet.Spreadsheet}
 */
function openSavedMasterSpreadsheet_() {
  const spreadsheetId =
    PropertiesService
      .getScriptProperties()
      .getProperty(
        MASTER_SPREADSHEET_ID_PROPERTY
      );

  if (!spreadsheetId) {
    throw new Error(
      'クライアントマスターのスプレッドシートIDが' +
      '保存されていません。' +
      'setupDailyCalendarRefreshTrigger関数を' +
      '手動で実行してください。'
    );
  }

  return SpreadsheetApp.openById(
    spreadsheetId
  );
}
