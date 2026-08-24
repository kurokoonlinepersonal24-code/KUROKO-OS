/**
 * 03_初回ヒアリング反映オペレーション（修正版）
 *
 * 修正内容
 * 1. 「初回ヒアリング」シート全体を検索せず、質問欄の列だけを検索します。
 * 2. 回答は、見つかった質問セルと同じ行の「1列右」にだけ書き込みます。
 * 3. 結合セルが質問欄までまたがっている場合は、質問文を壊さないため書き込みを中止します。
 * 4. 同名項目が複数ある場合は自動選択せず、その項目だけスキップしてログへ記録します。
 * 5. 反映前に質問欄・回答欄の位置を検証できます。
 */


/* =========================================================
 * 基本設定
 * ======================================================= */

const HEARING_MASTER_SHEET_NAME = 'クライアントマスター';

const HEARING_FORM_RESPONSE_SPREADSHEET_ID_PROPERTY =
  'HEARING_FORM_RESPONSE_SPREADSHEET_ID';

/**
 * 実際のGoogleフォーム回答シートのタブ名と異なる場合は変更してください。
 */
const HEARING_FORM_RESPONSE_SHEET_NAME = 'フォームの回答 1';

const HEARING_DASHBOARD_SHEET_NAME = 'クライアントダッシュボード';
const HEARING_RECORD_DASHBOARD_SHEET_NAME = '記録ダッシュボード';
const HEARING_DETAIL_SHEET_NAME = '初回ヒアリング';

const HEARING_TIME_ZONE = 'Asia/Tokyo';
const HEARING_TRIGGER_FUNCTION_NAME =
  'HEARING_runInitialHearingReflection';

const HEARING_MASTER_DATA_START_ROW = 2;
const HEARING_LOCK_WAIT_MILLISECONDS = 10000;


/* =========================================================
 * 「初回ヒアリング」シートのレイアウト設定
 * ======================================================= */

/**
 * 質問文が入っている列だけを指定します。
 *
 * 現在のレイアウト：
 * A列＝番号、B列＝質問、C列＝回答
 * D列＝番号、E列＝質問、F列＝回答
 * G列＝番号、H列＝質問、I列＝回答
 *
 * したがって、質問列はB・E・H列です。
 */
const HEARING_DETAIL_QUESTION_COLUMNS = [2, 5, 8];

/**
 * 回答欄は、質問欄の1列右です。
 */
const HEARING_DETAIL_ANSWER_COLUMN_OFFSET = 1;

/**
 * フォーム回答が空欄の場合の扱い。
 * true：空欄では既存値を上書きしない
 * false：空欄も反映する
 */
const HEARING_SKIP_BLANK_RESPONSES = false;


/* =========================================================
 * クライアントマスターの列番号
 * ======================================================= */

const HEARING_COL_STATUS = 2;              // B列：初回反映オペレーション
const HEARING_COL_ADMISSION_STATUS = 3;    // C列：入会オペレーション（今回未使用）
const HEARING_COL_CLIENT_ID = 4;           // D列：Client ID
const HEARING_COL_LINE_NAME = 5;           // E列：LINE名
const HEARING_COL_CLIENT_NAME = 6;         // F列：クライアント名
const HEARING_COL_COURSE_NAME = 7;         // G列：コース名
const HEARING_COL_ADDRESS = 14;            // N列：住所
const HEARING_COL_EMERGENCY_CONTACT = 15;  // O列：緊急連絡先
const HEARING_COL_SUPPORT_REPORT_URL = 18; // R列：サポート日報URL


/* =========================================================
 * ステータス
 * ======================================================= */

const HEARING_STATUS_PREVIOUS_FINISHED = '終了';
const HEARING_STATUS_WAITING = '回答待ち';
const HEARING_STATUS_PROCESSING = '反映中';
const HEARING_STATUS_COMPLETED = '完了';
const HEARING_STATUS_ERROR = 'エラー';


/* =========================================================
 * Googleフォームの照合用ヘッダー
 * ======================================================= */

const HEARING_CLIENT_MATCH_HEADER = 'クライアントID';


/* =========================================================
 * クライアントマスターへの反映設定
 * ======================================================= */

const HEARING_MASTER_MAPPINGS = [
  {
    header: 'LINEのお名前をご入力ください',
    column: HEARING_COL_LINE_NAME,
  },
  {
    header: '住所',
    column: HEARING_COL_ADDRESS,
  },
  {
    header: '緊急連絡先',
    column: HEARING_COL_EMERGENCY_CONTACT,
  },
];


/* =========================================================
 * クライアントダッシュボードへの固定セル反映設定
 * ======================================================= */

const HEARING_DASHBOARD_MAPPINGS = [
  {
    header: 'ご年齢',
    cell: 'B13',
  },
  {
    header: '身長を教えてください（cm ）',
    cell: 'C13',
  },
  {
    header: '現在の体重を教えて下さい（㎏ ）',
    cell: 'F13',
  },
  {
    header: 'サポート終了後のなりたい姿を教えて下さい',
    cell: 'G13',
  },
  {
    header: '在りたい姿を教えて下さい',
    cell: 'G16',
  },
];

function HEARING_getDashboardMappings_(dashboardSheet) {
  const cellMap = KUROKO_getDashboardCellMap_(dashboardSheet);
  return [
    { header: 'ご年齢', cell: cellMap.age },
    { header: '身長を教えてください（cm ）', cell: cellMap.height },
    { header: '現在の体重を教えて下さい（㎏ ）', cell: cellMap.currentWeight },
    { header: 'サポート終了後のなりたい姿を教えて下さい', cell: cellMap.desiredState },
    { header: '在りたい姿を教えて下さい', cell: cellMap.beingState }
  ];
}

/** 今回の移動対象外である既存の職業反映を維持する。 */
const HEARING_RECORD_DASHBOARD_MAPPINGS = [
  {
    header: '職業',
    cell: 'U5',
  },
];


/* =========================================================
 * 初回ヒアリングシートへの項目名反映設定
 * ======================================================= */

/**
 * header：Googleフォーム回答シートの質問名
 * label ：サポート日報「初回ヒアリング」シートの質問名
 *
 * 質問名がフォームと日報で異なる場合は、
 * labelだけを日報側の表記へ変更してください。
 */
const HEARING_DETAIL_LABEL_MAPPINGS = [
  { header: '低血糖症状の有無', label: '低血糖症状の有無' },
  {
    header: '低血糖症状（自律神経系）の有無',
    label: '低血糖症状（自律神経系）の有無',
  },
  { header: '貧血状態の有無', label: '貧血状態の有無' },
  { header: '冷え症状の有無', label: '冷え症状の有無' },
  { header: 'むくみ症状の有無', label: 'むくみ症状の有無' },
  { header: '低血圧症状の有無', label: '低血圧症状の有無' },
  { header: 'アレルギー症状の有無', label: 'アレルギー症状の有無' },
  { header: 'エネルギー不足症状の有無', label: 'エネルギー不足症状の有無' },
  {
    header: '消化不良・腸内環境悪化症状の有無',
    label: '消化不良・腸内環境悪化症状の有無',
  },
  { header: '食前後の体調の変化', label: '食前後の体調の変化' },
  { header: '1日の体調の良い時間', label: '1日の体調の良い時間' },
  { header: '生理周期', label: '生理周期' },
  { header: '月経量', label: '月経量' },
  { header: '生理痛の有無', label: '生理痛の有無' },
  { header: 'PMSの有無', label: 'PMSの有無' },
  { header: 'ピルの服用', label: 'ピルの服用' },
  { header: '便の回数', label: '便の回数' },
  { header: '便の形状', label: '便の形状' },
  { header: '食事習慣について', label: '食事習慣について' },
  { header: '食事回数', label: '食事回数' },
  { header: '食事時間', label: '食事時間' },
  { header: '食間について', label: '食間について' },
  {
    header: '過去に実践したことのある食事法',
    label: '過去に実践したことのある食事法',
  },
  { header: '1週間の平均外食回数', label: '1週間の平均外食回数' },
  { header: '避けている食べ物', label: '避けている食べ物' },
  { header: '避けている理由', label: '避けている理由' },
  { header: '体調が悪化する食べ物', label: '体調が悪化する食べ物' },
  { header: '飲酒の有無', label: '飲酒の有無' },
  { header: '喫煙の有無', label: '喫煙の有無' },
  { header: '主食の摂取状況', label: '主食の摂取状況' },
  { header: '食事量は写真に比べて', label: '食事量は写真に比べて' },
  { header: '肉の摂取状況', label: '肉の摂取状況' },
  { header: '魚の摂取状況', label: '魚の摂取状況' },
  { header: '緑黄色野菜の摂取状況', label: '緑黄色野菜の摂取状況' },
  { header: '他の野菜の摂取状況', label: '他の野菜の摂取状況' },
  { header: '果物の摂取状況', label: '果物の摂取状況' },
  { header: '海藻の摂取状況', label: '海藻の摂取状況' },
  { header: '大豆製品の摂取状況', label: '大豆製品の摂取状況' },
  { header: '乳製品の摂取状況', label: '乳製品の摂取状況' },
  { header: '睡眠時間', label: '睡眠時間' },
  { header: '就寝時間と起床時間', label: '就寝時間と起床時間' },
  {
    header: 'ストレスを感じることはあるか',
    label: 'ストレスを感じることはあるか',
  },
  { header: 'ストレス解消法', label: 'ストレス解消法' },
  { header: '趣味', label: '趣味' },
  { header: '運動習慣の有無', label: '運動習慣の有無' },
  { header: '運動内容', label: '運動内容' },
  {
  header: 'その他、事前に伝えておきたいことがあればご入力ください',
  label: 'その他',
},
];


/* =========================================================
 * 初回ヒアリングシートへの固定セル反映設定
 * ======================================================= */

const HEARING_DETAIL_FIXED_MAPPINGS = [];


/* =========================================================
 * メイン処理
 * ======================================================= */

function HEARING_runInitialHearingReflection() {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(HEARING_LOCK_WAIT_MILLISECONDS)) {
    console.log(
      '【初回ヒアリング反映】別の処理が実行中のため終了しました。'
    );
    return;
  }

  try {
    const masterSpreadsheet = SpreadsheetApp.getActiveSpreadsheet();

    if (!masterSpreadsheet) {
      throw new Error(
        'クライアントマスターのスプレッドシートを取得できませんでした。'
      );
    }

    const masterSheet = masterSpreadsheet.getSheetByName(
      HEARING_MASTER_SHEET_NAME
    );

    if (!masterSheet) {
      throw new Error(
        'クライアントマスターシート「' +
          HEARING_MASTER_SHEET_NAME +
          '」が見つかりません。'
      );
    }

    const lastRow = masterSheet.getLastRow();

    if (lastRow < HEARING_MASTER_DATA_START_ROW) {
      console.log(
        '【初回ヒアリング反映】処理対象となるクライアントがいません。'
      );
      return;
    }

    const lastColumn = Math.max(
      masterSheet.getLastColumn(),
      HEARING_COL_SUPPORT_REPORT_URL
    );

    const masterValues = masterSheet
      .getRange(
        HEARING_MASTER_DATA_START_ROW,
        1,
        lastRow - HEARING_MASTER_DATA_START_ROW + 1,
        lastColumn
      )
      .getDisplayValues();

    const masterClientIdCounts =
      HEARING_buildMasterClientIdCounts_(masterValues);
    let formData;
    try {
      formData = HEARING_getFormResponseData_();
    } catch (error) {
      HEARING_markEligibleRowsError_(masterSheet, masterValues);
      throw error;
    }

    masterValues.forEach(function (rowValues, index) {
      const rowNumber = HEARING_MASTER_DATA_START_ROW + index;
      const status = String(
        rowValues[HEARING_COL_STATUS - 1] || ''
      ).trim();

      if (
        status !== HEARING_STATUS_PREVIOUS_FINISHED &&
        status !== HEARING_STATUS_WAITING
      ) {
        return;
      }

      HEARING_processClientRow_(
        masterSheet,
        rowNumber,
        rowValues,
        formData,
        masterClientIdCounts
      );
    });
  } catch (error) {
    console.error(
      '【初回ヒアリング反映・全体エラー】' +
        HEARING_getErrorMessage_(error)
    );
    throw error;
  } finally {
    lock.releaseLock();
  }
}


/* =========================================================
 * クライアントごとの処理
 * ======================================================= */

function HEARING_processClientRow_(
  masterSheet,
  rowNumber,
  rowValues,
  formData,
  masterClientIdCounts
) {
  const clientName = String(
    rowValues[HEARING_COL_CLIENT_NAME - 1] || ''
  ).trim();

  try {
    const clientId = HEARING_normalizeClientId_(
      rowValues[HEARING_COL_CLIENT_ID - 1]
    );
    const clientIdMatchCount = clientId
      ? Number(masterClientIdCounts[clientId] || 0)
      : 0;

    if (clientIdMatchCount !== 1) {
      throw new Error('HEARING_MASTER_CLIENT_ID_NOT_UNIQUE');
    }

    if (!clientName) {
      throw new Error('クライアント名が入力されていません。');
    }

    const supportReportUrl = String(
      rowValues[HEARING_COL_SUPPORT_REPORT_URL - 1] || ''
    ).trim();

    if (!supportReportUrl) {
      throw new Error(
        'サポート日報のスプレッドシートURLが入力されていません。'
      );
    }

    const responseRow = HEARING_findClientResponse_(
      formData,
      clientId
    );

    if (!responseRow) {
      masterSheet
        .getRange(rowNumber, HEARING_COL_STATUS)
        .setValue(HEARING_STATUS_WAITING);

      console.log(
        '【初回ヒアリング反映・回答待ち】' +
          '行番号：' +
          rowNumber +
          '、クライアント名：' +
          clientName
      );
      return;
    }

    masterSheet
      .getRange(rowNumber, HEARING_COL_STATUS)
      .setValue(HEARING_STATUS_PROCESSING);

    SpreadsheetApp.flush();

    const supportSpreadsheet = HEARING_openSupportSpreadsheet_(
      supportReportUrl
    );

    const dashboardSheet = supportSpreadsheet.getSheetByName(
      HEARING_DASHBOARD_SHEET_NAME
    );

    if (!dashboardSheet) {
      throw new Error(
        'サポート日報に「' +
          HEARING_DASHBOARD_SHEET_NAME +
          '」シートが見つかりません。'
      );
    }

    const recordDashboardSheet = supportSpreadsheet.getSheetByName(
      HEARING_RECORD_DASHBOARD_SHEET_NAME
    );

    if (!recordDashboardSheet) {
      throw new Error(
        'サポート日報に「' +
          HEARING_RECORD_DASHBOARD_SHEET_NAME +
          '」シートが見つかりません。'
      );
    }

    const detailSheet = supportSpreadsheet.getSheetByName(
      HEARING_DETAIL_SHEET_NAME
    );

    if (!detailSheet) {
      throw new Error(
        'サポート日報に「' +
          HEARING_DETAIL_SHEET_NAME +
          '」シートが見つかりません。'
      );
    }

    /**
     * 書き込み前に、質問欄と回答欄を検証します。
     * 重大なレイアウト異常があれば質問欄を壊す前に中止します。
     */
    HEARING_validateDetailLayout_(detailSheet);

    const hearingDashboardMappings =
      HEARING_getDashboardMappings_(dashboardSheet);
    KUROKO_validateDashboardTargetCells_(
      dashboardSheet,
      hearingDashboardMappings.map(function(mapping) {
        return mapping.cell;
      })
    );

    HEARING_writeToMaster_(
      masterSheet,
      rowNumber,
      formData.headerMap,
      responseRow
    );

    HEARING_writeToDashboard_(
      dashboardSheet,
      formData.headerMap,
      responseRow,
      hearingDashboardMappings
    );

    HEARING_writeToDashboard_(
      recordDashboardSheet,
      formData.headerMap,
      responseRow,
      HEARING_RECORD_DASHBOARD_MAPPINGS
    );

    HEARING_writeToDetailSheet_(
      detailSheet,
      formData.headerMap,
      responseRow
    );

    SpreadsheetApp.flush();

    masterSheet
      .getRange(rowNumber, HEARING_COL_STATUS)
      .setValue(HEARING_STATUS_COMPLETED);

    console.log(
      '【初回ヒアリング反映・完了】' +
        '行番号：' +
        rowNumber +
        '、クライアント名：' +
        clientName
    );
  } catch (error) {
    masterSheet
      .getRange(rowNumber, HEARING_COL_STATUS)
      .setValue(HEARING_STATUS_ERROR);

    console.error(
      '【初回ヒアリング反映・エラー】' +
        '行番号：' +
        rowNumber +
        '、クライアント名：' +
        (clientName || '未入力') +
        '、エラー内容：' +
        HEARING_getErrorMessage_(error)
    );
  }
}


function HEARING_buildMasterClientIdCounts_(masterValues) {
  const counts = Object.create(null);

  (masterValues || []).forEach(function(rowValues) {
    const clientId = HEARING_normalizeClientId_(
      rowValues[HEARING_COL_CLIENT_ID - 1]
    );
    if (!clientId) return;
    counts[clientId] = Number(counts[clientId] || 0) + 1;
  });

  return counts;
}


function HEARING_markEligibleRowsError_(masterSheet, masterValues) {
  const targetCells = [];

  (masterValues || []).forEach(function(rowValues, index) {
    const status = String(
      rowValues[HEARING_COL_STATUS - 1] || ''
    ).trim();
    if (status !== HEARING_STATUS_PREVIOUS_FINISHED &&
        status !== HEARING_STATUS_WAITING) return;
    targetCells.push(
      HEARING_toA1_(HEARING_MASTER_DATA_START_ROW + index, HEARING_COL_STATUS)
    );
  });

  if (targetCells.length > 0) {
    masterSheet.getRangeList(targetCells).getRanges().forEach(function(range) {
      range.setValue(HEARING_STATUS_ERROR);
    });
  }
}


/* =========================================================
 * Googleフォーム回答データ
 * ======================================================= */

/**
 * 初回ヒアリング回答スプレッドシートIDを
 * Script Propertiesから取得する。
 *
 * @return {string} 前後空白を除去したスプレッドシートID
 */
function HEARING_getFormResponseSpreadsheetId_() {
  const propertyKey =
    HEARING_FORM_RESPONSE_SPREADSHEET_ID_PROPERTY;

  const spreadsheetId = String(
    PropertiesService
      .getScriptProperties()
      .getProperty(propertyKey) || ''
  ).trim();

  if (!spreadsheetId) {
    throw new Error(
      '必須設定『' + propertyKey +
        '』が未設定です。Script Propertiesを確認してください。'
    );
  }

  return spreadsheetId;
}


function HEARING_getFormResponseData_() {
  const responseSpreadsheetId =
    HEARING_getFormResponseSpreadsheetId_();

  if (!HEARING_FORM_RESPONSE_SHEET_NAME) {
    throw new Error(
      'Googleフォーム回答シート名が設定されていません。'
    );
  }

  const formSpreadsheet = SpreadsheetApp.openById(
    responseSpreadsheetId
  );

  const formSheet = formSpreadsheet.getSheetByName(
    HEARING_FORM_RESPONSE_SHEET_NAME
  );

  if (!formSheet) {
    throw new Error(
      'Googleフォーム回答シート「' +
        HEARING_FORM_RESPONSE_SHEET_NAME +
        '」が見つかりません。'
    );
  }

  const lastRow = formSheet.getLastRow();
  const lastColumn = formSheet.getLastColumn();

  if (lastRow < 1 || lastColumn < 1) {
    throw new Error(
      'Googleフォーム回答シートにヘッダーがありません。'
    );
  }

  const dataRange = formSheet.getRange(
    1,
    1,
    lastRow,
    lastColumn
  );

  const values = dataRange.getValues();
  const displayValues = dataRange.getDisplayValues();

  const rawHeaders = displayValues[0];
  const exactClientIdHeaderCount = HEARING_countExactHeaders_(
    rawHeaders,
    HEARING_CLIENT_MATCH_HEADER
  );

  if (exactClientIdHeaderCount !== 1) {
    throw new Error('HEARING_FORM_CLIENT_ID_HEADER_NOT_UNIQUE');
  }

  const headers = rawHeaders.map(function (header) {
    return HEARING_normalizeHeader_(header);
  });

  const headerMap = HEARING_createHeaderMap_(headers);
  const matchHeader = HEARING_normalizeHeader_(
    HEARING_CLIENT_MATCH_HEADER
  );

  if (
    !Object.prototype.hasOwnProperty.call(
      headerMap,
      matchHeader
    )
  ) {
    throw new Error(
      'Googleフォーム回答シートに照合用ヘッダー「' +
        HEARING_CLIENT_MATCH_HEADER +
        '」が見つかりません。'
    );
  }

  return {
    headerMap: headerMap,
    rows: values.slice(1),
    displayRows: displayValues.slice(1),
  };
}


function HEARING_createHeaderMap_(headers) {
  const headerMap = {};

  headers.forEach(function (header, index) {
    if (!header) {
      return;
    }

    if (
      Object.prototype.hasOwnProperty.call(
        headerMap,
        header
      )
    ) {
      console.warn(
        '【初回ヒアリング反映】' +
          'Googleフォーム回答シート内でヘッダーが重複しています：' +
          header
      );
      return;
    }

    headerMap[header] = index;
  });

  return headerMap;
}


function HEARING_countExactHeaders_(headers, expectedHeader) {
  return (headers || []).filter(function(header) {
    return String(header == null ? '' : header).trim() === expectedHeader;
  }).length;
}


/* =========================================================
 * クライアント回答行の照合
 * ======================================================= */

function HEARING_findClientResponse_(formData, clientId) {
  const matchHeader = HEARING_normalizeHeader_(
    HEARING_CLIENT_MATCH_HEADER
  );

  const clientIdColumnIndex = formData.headerMap[matchHeader];
  const normalizedClientId = HEARING_normalizeClientId_(clientId);

  if (!normalizedClientId) {
    return null;
  }

  /**
   * 下から検索し、同じ名前の回答が複数ある場合は最新回答を使用します。
   */
  for (
    let index = formData.displayRows.length - 1;
    index >= 0;
    index--
  ) {
    const responseClientId =
      formData.displayRows[index][clientIdColumnIndex];

    if (
      HEARING_normalizeClientId_(responseClientId) ===
      normalizedClientId
    ) {
      return formData.rows[index];
    }
  }

  return null;
}


/* =========================================================
 * クライアントマスターへの反映
 * ======================================================= */

function HEARING_writeToMaster_(
  masterSheet,
  rowNumber,
  headerMap,
  responseRow
) {
  HEARING_MASTER_MAPPINGS.forEach(function (mapping) {
    const result = HEARING_getResponseValue_(
      mapping.header,
      headerMap,
      responseRow
    );

    if (!result.found || HEARING_shouldSkipValue_(result.value)) {
      return;
    }

    masterSheet
      .getRange(rowNumber, mapping.column)
      .setValue(result.value);
  });
}


/* =========================================================
 * 指定ダッシュボードへの反映
 * ======================================================= */

function HEARING_writeToDashboard_(
  dashboardSheet,
  headerMap,
  responseRow,
  mappings
) {
  mappings.forEach(function (mapping) {
    const result = HEARING_getResponseValue_(
      mapping.header,
      headerMap,
      responseRow
    );

    if (!result.found || HEARING_shouldSkipValue_(result.value)) {
      return;
    }

    HEARING_setFixedCellValue_(
      dashboardSheet.getRange(mapping.cell),
      result.value
    );
  });
}


/* =========================================================
 * 初回ヒアリングシートへの反映
 * ======================================================= */

function HEARING_writeToDetailSheet_(
  detailSheet,
  headerMap,
  responseRow
) {
  const questionMap = HEARING_createQuestionMap_(detailSheet);

  HEARING_DETAIL_LABEL_MAPPINGS.forEach(function (mapping) {
    const result = HEARING_getResponseValue_(
      mapping.header,
      headerMap,
      responseRow
    );

    if (!result.found || HEARING_shouldSkipValue_(result.value)) {
      return;
    }

    const normalizedLabel = HEARING_normalizeLabel_(mapping.label);
    const matches = questionMap[normalizedLabel] || [];

    if (matches.length === 0) {
      console.warn(
        '【初回ヒアリング反映】' +
          '質問欄に項目名が見つかりません：' +
          mapping.label
      );
      return;
    }

    if (matches.length > 1) {
      console.warn(
        '【初回ヒアリング反映】' +
          '質問欄に同じ項目名が複数あります。安全のため反映をスキップします：' +
          mapping.label +
          '／候補：' +
          matches
            .map(function (match) {
              return HEARING_toA1_(match.row, match.column);
            })
            .join('、')
      );
      return;
    }

    const questionPosition = matches[0];
    const answerColumn =
      questionPosition.column +
      HEARING_DETAIL_ANSWER_COLUMN_OFFSET;

    const answerRange = HEARING_getSafeDetailAnswerRange_(
      detailSheet,
      questionPosition.row,
      questionPosition.column,
      answerColumn,
      mapping.label
    );

    if (!answerRange) {
      return;
    }

    answerRange.setValue(result.value);

    console.log(
      '【初回ヒアリング反映・項目反映】' +
        mapping.label +
        ' → ' +
        answerRange.getA1Notation()
    );
  });

  HEARING_DETAIL_FIXED_MAPPINGS.forEach(function (mapping) {
    const result = HEARING_getResponseValue_(
      mapping.header,
      headerMap,
      responseRow
    );

    if (!result.found || HEARING_shouldSkipValue_(result.value)) {
      return;
    }

    HEARING_setFixedCellValue_(
      detailSheet.getRange(mapping.cell),
      result.value
    );
  });
}


/**
 * B・E・H列など、設定した質問列だけを検索します。
 * 回答列や説明欄は検索しません。
 */
function HEARING_createQuestionMap_(sheet) {
  const lastRow = sheet.getLastRow();
  const questionMap = {};

  if (lastRow < 1) {
    return questionMap;
  }

  HEARING_DETAIL_QUESTION_COLUMNS.forEach(function (columnNumber) {
    if (columnNumber > sheet.getMaxColumns()) {
      throw new Error(
        '質問列の設定がシートの列数を超えています：' +
          columnNumber
      );
    }

    const displayValues = sheet
      .getRange(1, columnNumber, lastRow, 1)
      .getDisplayValues();

    displayValues.forEach(function (rowValues, rowIndex) {
      const normalizedLabel = HEARING_normalizeLabel_(
        rowValues[0]
      );

      if (!normalizedLabel) {
        return;
      }

      if (!questionMap[normalizedLabel]) {
        questionMap[normalizedLabel] = [];
      }

      questionMap[normalizedLabel].push({
        row: rowIndex + 1,
        column: columnNumber,
      });
    });
  });

  return questionMap;
}


/**
 * 質問セルと同じ行の「1列右」が、安全な回答欄か確認します。
 *
 * 質問欄まで含む結合セルが検出された場合は、
 * 質問文を上書きしないよう、その項目だけスキップします。
 */
function HEARING_getSafeDetailAnswerRange_(
  sheet,
  row,
  questionColumn,
  answerColumn,
  label
) {
  if (answerColumn > sheet.getMaxColumns()) {
    console.warn(
      '【初回ヒアリング反映】' +
        '質問「' +
        label +
        '」の右側に回答列がありません。'
    );
    return null;
  }

  const questionRange = sheet.getRange(row, questionColumn);
  const answerCell = sheet.getRange(row, answerColumn);

  const answerMergedRanges = answerCell.getMergedRanges();

  if (answerMergedRanges.length === 0) {
    return answerCell;
  }

  const mergedRange = answerMergedRanges[0];
  const mergedFirstColumn = mergedRange.getColumn();
  const mergedLastColumn = mergedRange.getLastColumn();

  /**
   * 回答セルの結合範囲が質問列まで含んでいる場合は、
   * 左上セルが質問欄になるため絶対に書き込みません。
   */
  if (
    mergedFirstColumn <= questionColumn &&
    mergedLastColumn >= questionColumn
  ) {
    console.error(
      '【初回ヒアリング反映・書き込み中止】' +
        '回答欄の結合範囲が質問欄まで含まれています：' +
        label +
        '／質問セル=' +
        questionRange.getA1Notation() +
        '／結合範囲=' +
        mergedRange.getA1Notation()
    );
    return null;
  }

  /**
   * 回答欄だけの結合であれば、その結合範囲の左上へ書き込みます。
   */
  return sheet.getRange(
    mergedRange.getRow(),
    mergedRange.getColumn()
  );
}


/**
 * 書き込み前に、質問列の設定とレイアウトを検証します。
 */
function HEARING_validateDetailLayout_(sheet) {
  const questionMap = HEARING_createQuestionMap_(sheet);

  let foundCount = 0;

  HEARING_DETAIL_LABEL_MAPPINGS.forEach(function (mapping) {
    const key = HEARING_normalizeLabel_(mapping.label);
    const matches = questionMap[key] || [];

    if (matches.length === 1) {
      foundCount++;
      return;
    }

    if (matches.length === 0) {
      console.warn(
        '【初回ヒアリング反映・事前確認】' +
          '質問欄に見つからない項目：' +
          mapping.label
      );
      return;
    }

    console.warn(
      '【初回ヒアリング反映・事前確認】' +
        '質問欄に複数見つかった項目：' +
        mapping.label
    );
  });

  if (foundCount === 0) {
    throw new Error(
      '初回ヒアリングシートの質問欄を1件も認識できませんでした。' +
        'HEARING_DETAIL_QUESTION_COLUMNSの設定を確認してください。'
    );
  }

  console.log(
    '【初回ヒアリング反映・レイアウト確認】' +
      foundCount +
      '件の質問欄を認識しました。'
  );
}


/* =========================================================
 * 回答値取得
 * ======================================================= */

function HEARING_getResponseValue_(
  header,
  headerMap,
  responseRow
) {
  const normalizedHeader = HEARING_normalizeHeader_(header);

  if (
    !Object.prototype.hasOwnProperty.call(
      headerMap,
      normalizedHeader
    )
  ) {
    console.warn(
      '【初回ヒアリング反映】' +
        'Googleフォーム回答シートにヘッダーが見つかりません：' +
        header
    );

    return {
      found: false,
      value: '',
    };
  }

  return {
    found: true,
    value: responseRow[headerMap[normalizedHeader]],
  };
}


function HEARING_shouldSkipValue_(value) {
  if (!HEARING_SKIP_BLANK_RESPONSES) {
    return false;
  }

  return String(value == null ? '' : value).trim() === '';
}


/* =========================================================
 * サポート日報を開く
 * ======================================================= */

function HEARING_openSupportSpreadsheet_(urlOrId) {
  const value = String(urlOrId || '').trim();

  if (!value) {
    throw new Error(
      'サポート日報のスプレッドシートURLが空欄です。'
    );
  }

  try {
    if (/^https?:\/\//i.test(value)) {
      return SpreadsheetApp.openByUrl(value);
    }

    return SpreadsheetApp.openById(value);
  } catch (error) {
    throw new Error(
      'サポート日報を開けませんでした。' +
        'URL・ID・アクセス権限を確認してください。' +
        '詳細：' +
        HEARING_getErrorMessage_(error)
    );
  }
}


/* =========================================================
 * 固定セルへの書き込み
 * ======================================================= */

function HEARING_setFixedCellValue_(targetRange, value) {
  const mergedRanges = targetRange.getMergedRanges();

  if (mergedRanges.length === 0) {
    targetRange.setValue(value);
    return;
  }

  const mergedRange = mergedRanges[0];

  mergedRange
    .getSheet()
    .getRange(
      mergedRange.getRow(),
      mergedRange.getColumn()
    )
    .setValue(value);
}


/* =========================================================
 * 文字列の正規化
 * ======================================================= */

function HEARING_normalizeClientId_(value) {
  return String(value == null ? '' : value).trim();
}


function HEARING_normalizeName_(value) {
  let text = String(value == null ? '' : value);

  if (typeof text.normalize === 'function') {
    text = text.normalize('NFKC');
  }

  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\s　]+/g, '')
    .trim();
}


function HEARING_normalizeHeader_(value) {
  let text = String(value == null ? '' : value);

  if (typeof text.normalize === 'function') {
    text = text.normalize('NFKC');
  }

  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\s　]+/g, '')
    .trim();
}


function HEARING_normalizeLabel_(value) {
  let text = String(value == null ? '' : value);

  if (typeof text.normalize === 'function') {
    text = text.normalize('NFKC');
  }

  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\s　]+/g, '')
    .replace(/[:：]+$/g, '')
    .trim();
}


/* =========================================================
 * 共通処理
 * ======================================================= */

function HEARING_getErrorMessage_(error) {
  if (error instanceof Error) {
    return error.stack || error.message;
  }

  return String(error);
}


function HEARING_toA1_(row, column) {
  let number = column;
  let letters = '';

  while (number > 0) {
    const remainder = (number - 1) % 26;
    letters = String.fromCharCode(65 + remainder) + letters;
    number = Math.floor((number - 1) / 26);
  }

  return letters + row;
}


/* =========================================================
 * 安全確認用のテスト関数
 * ======================================================= */

/**
 * Script Propertiesに回答元IDが設定されているかだけを確認する。
 * Google資源への接続や書き込みは行わない。
 *
 * @return {boolean} 設定済みならtrue
 */
function HEARING_checkFormResponseSpreadsheetProperty() {
  HEARING_getFormResponseSpreadsheetId_();

  console.log(
    '「' +
      HEARING_FORM_RESPONSE_SPREADSHEET_ID_PROPERTY +
      '」は設定済みです。'
  );

  return true;
}


/**
 * 回答元スプレッドシートと回答シートへ
 * 読み取り専用で接続できることを確認する。
 *
 * @return {boolean} 接続確認に成功したらtrue
 */
function HEARING_checkFormResponseSpreadsheetConnection() {
  const spreadsheetId =
    HEARING_getFormResponseSpreadsheetId_();

  try {
    const spreadsheet =
      SpreadsheetApp.openById(spreadsheetId);

    const responseSheet = spreadsheet.getSheetByName(
      HEARING_FORM_RESPONSE_SHEET_NAME
    );

    if (!responseSheet) {
      throw new Error('RESPONSE_SHEET_NOT_FOUND');
    }

    console.log(
      '初回ヒアリング回答元への接続確認に成功しました。'
    );

    return true;
  } catch (error) {
    throw new Error(
      '初回ヒアリング回答元へ接続できません。' +
        'Script Properties、アクセス権、回答シート名を確認してください。'
    );
  }
}


/**
 * 実際の回答を書き込まず、
 * 対象者のサポート日報で質問欄を認識できるかだけ確認します。
 *
 * クライアントマスターで対象者のB列を「終了」または「回答待ち」にしてから、
 * この関数を手動実行してください。
 */
function HEARING_checkLayoutOnly() {
  const masterSpreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const masterSheet = masterSpreadsheet.getSheetByName(
    HEARING_MASTER_SHEET_NAME
  );

  if (!masterSheet) {
    throw new Error(
      'クライアントマスターシートが見つかりません。'
    );
  }

  const lastRow = masterSheet.getLastRow();

  if (lastRow < HEARING_MASTER_DATA_START_ROW) {
    throw new Error('確認対象のクライアントがいません。');
  }

  const values = masterSheet
    .getRange(
      HEARING_MASTER_DATA_START_ROW,
      1,
      lastRow - HEARING_MASTER_DATA_START_ROW + 1,
      Math.max(
        masterSheet.getLastColumn(),
        HEARING_COL_SUPPORT_REPORT_URL
      )
    )
    .getDisplayValues();

  let checkedCount = 0;

  values.forEach(function (rowValues, index) {
    const status = String(
      rowValues[HEARING_COL_STATUS - 1] || ''
    ).trim();

    if (
      status !== HEARING_STATUS_PREVIOUS_FINISHED &&
      status !== HEARING_STATUS_WAITING
    ) {
      return;
    }

    const rowNumber = HEARING_MASTER_DATA_START_ROW + index;
    const clientName = String(
      rowValues[HEARING_COL_CLIENT_NAME - 1] || ''
    ).trim();

    const supportReportUrl = String(
      rowValues[HEARING_COL_SUPPORT_REPORT_URL - 1] || ''
    ).trim();

    if (!supportReportUrl) {
      console.warn(
        '【レイアウト確認】R列が空欄です：行' + rowNumber
      );
      return;
    }

    const supportSpreadsheet = HEARING_openSupportSpreadsheet_(
      supportReportUrl
    );

    const detailSheet = supportSpreadsheet.getSheetByName(
      HEARING_DETAIL_SHEET_NAME
    );

    if (!detailSheet) {
      console.warn(
        '【レイアウト確認】初回ヒアリングシートがありません：' +
          clientName
      );
      return;
    }

    console.log(
      '【レイアウト確認開始】行番号：' +
        rowNumber +
        '、クライアント名：' +
        clientName
    );

    HEARING_validateDetailLayout_(detailSheet);
    checkedCount++;
  });

  console.log(
    '【レイアウト確認完了】確認人数：' + checkedCount
  );
}


/**
 * トリガーを待たずに反映テストする場合に手動実行します。
 */
function HEARING_testRun() {
  HEARING_runInitialHearingReflection();
}


/* =========================================================
 * トリガー管理
 * ======================================================= */

/**
 * 毎日5時台・12時台・18時台のトリガーを作成します。
 *
 * 以前、自動作成時に不明なエラーが出ているため、
 * トリガー画面から手動で3件作成しても問題ありません。
 */
function HEARING_setupTimeTriggers() {
  const targetHours = [5, 12, 18];

  HEARING_deleteTimeTriggers();

  targetHours.forEach(function (hour) {
    ScriptApp
      .newTrigger(HEARING_TRIGGER_FUNCTION_NAME)
      .timeBased()
      .atHour(hour)
      .everyDays(1)
      .inTimezone(HEARING_TIME_ZONE)
      .create();
  });

  console.log(
    '【初回ヒアリング反映】' +
      '5時台・12時台・18時台のトリガーを設定しました。'
  );
}


function HEARING_deleteTimeTriggers() {
  let deletedCount = 0;

  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (
      trigger.getHandlerFunction() ===
      HEARING_TRIGGER_FUNCTION_NAME
    ) {
      ScriptApp.deleteTrigger(trigger);
      deletedCount++;
    }
  });

  console.log(
    '【初回ヒアリング反映】' +
      'トリガーを' +
      deletedCount +
      '件削除しました。'
  );
}
function HEARING_ping() {
  console.log('テスト成功');
}
