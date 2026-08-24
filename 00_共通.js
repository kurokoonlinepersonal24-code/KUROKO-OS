/**
 * ========================================
 * KUROKO OS 共通設定
 * ========================================
 */

/** 1行目は見出し */
const HEADER_ROW = 1;

/** クライアントマスターの運用状態（S列）に関する共通定義。 */
const KUROKO_CLIENT_OPERATIONAL_STATUS_COLUMN_ = 19;
const KUROKO_CLIENT_OPERATIONAL_STATUS_HEADER_ = '運用状態';
const KUROKO_CLIENT_OPERATIONAL_STATUSES_ = Object.freeze([
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'DECOMMISSIONED',
  'DECOMMISSIONED_TEST',
  'QA_ONLY'
]);

/** S列ヘッダーを検証する。Spreadsheetにはアクセスしない純粋関数。 */
function KUROKO_validateClientOperationalStatusHeader_(value) {
  if (String(value === null || value === undefined ? '' : value).trim() !==
      KUROKO_CLIENT_OPERATIONAL_STATUS_HEADER_) {
    throw KUROKO_clientOperationalStatusError_(
      'CLIENT_OPERATIONAL_STATUS_HEADER_INVALID',
      'S列の見出しが「運用状態」ではありません。'
    );
  }
  return true;
}

/** 空欄をACTIVEとして正規化し、未知値は拒否する純粋関数。 */
function KUROKO_normalizeClientOperationalStatus_(value) {
  const normalized = String(value === null || value === undefined ? '' : value)
    .trim().toUpperCase() || 'ACTIVE';
  if (KUROKO_CLIENT_OPERATIONAL_STATUSES_.indexOf(normalized) === -1) {
    throw KUROKO_clientOperationalStatusError_(
      'CLIENT_OPERATIONAL_STATUS_INVALID',
      'クライアントの運用状態が許可値ではありません。'
    );
  }
  return normalized;
}

/** 通常処理を明示的に許可する状態か判定する純粋関数。 */
function KUROKO_isClientOperational_(value) {
  return KUROKO_normalizeClientOperationalStatus_(value) === 'ACTIVE';
}

/** 通常Workerで除外すべき状態か判定する純粋関数。 */
function KUROKO_shouldSkipClient_(value) {
  return !KUROKO_isClientOperational_(value);
}

function KUROKO_clientOperationalStatusError_(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

/** クライアントダッシュボードのバージョン判定とセル配置。 */
const KUROKO_DASHBOARD_VERSION_2_MARKER_CELL_ = 'X8';
const KUROKO_DASHBOARD_VERSION_2_MARKER_VALUE_ = 'KCDUI_MANAGED_DASHBOARD';
const KUROKO_DASHBOARD_VERSION_2_VERSION_CELL_ = 'Y8';
const KUROKO_DASHBOARD_VERSION_2_VERSION_VALUE_ = 'VERSION_2';

const KUROKO_DASHBOARD_CELL_MAP_ = Object.freeze({
  LEGACY: Object.freeze({
    clientId: 'M1', email: 'M2', clientName: 'B7', lineName: 'D7',
    planName: 'F7', startDate: 'H7', endDate: 'J7',
    age: 'B13', height: 'C13', currentWeight: 'F13',
    desiredState: 'G13', beingState: 'G16',
    metabolicScore: 'D16', metabolicEvaluation: 'E16',
    metabolicJudgment: 'F16', clientNameVerification: 'B7'
  }),
  VERSION_2: Object.freeze({
    clientId: 'M1', dashboardTitle: 'D1', email: '',
    clientName: 'B7', lineName: 'D7',
    planName: 'F7', startDate: 'H7', endDate: 'J7',
    age: 'B13', height: 'C13', currentWeight: 'F13',
    desiredState: 'G13', beingState: 'G16',
    metabolicScore: 'D16', metabolicEvaluation: 'E16',
    metabolicJudgment: 'F16', clientNameVerification: 'B7'
  })
});

/** X8/Y8が完全一致する場合だけVERSION_2と判定する。 */
function KUROKO_getDashboardVersion_(dashboardSheet) {
  const marker = String(dashboardSheet
    .getRange(KUROKO_DASHBOARD_VERSION_2_MARKER_CELL_)
    .getDisplayValue() || '');
  const version = String(dashboardSheet
    .getRange(KUROKO_DASHBOARD_VERSION_2_VERSION_CELL_)
    .getDisplayValue() || '');
  return marker === KUROKO_DASHBOARD_VERSION_2_MARKER_VALUE_ &&
    version === KUROKO_DASHBOARD_VERSION_2_VERSION_VALUE_
    ? 'VERSION_2' : 'LEGACY';
}

function KUROKO_getDashboardCellMap_(dashboardSheet, dashboardVersion) {
  return KUROKO_DASHBOARD_CELL_MAP_[
    dashboardVersion || KUROKO_getDashboardVersion_(dashboardSheet)
  ];
}

/** 全対象セルが存在し、結合セルなら左上セルであることを事前検証する。 */
function KUROKO_validateDashboardTargetCells_(dashboardSheet, cells) {
  (cells || []).filter(Boolean).forEach(function(a1Notation) {
    let targetRange;
    try {
      targetRange = dashboardSheet.getRange(a1Notation);
    } catch (error) {
      throw KUROKO_dashboardCellError_(
        'DASHBOARD_TARGET_CELL_INVALID',
        'ダッシュボードの対象セルが無効です：' + a1Notation
      );
    }

    const mergedRanges = targetRange.getMergedRanges();
    if (mergedRanges.length === 0) return;
    const mergedRange = mergedRanges[0];
    if (targetRange.getRow() !== mergedRange.getRow() ||
        targetRange.getColumn() !== mergedRange.getColumn()) {
      throw KUROKO_dashboardCellError_(
        'DASHBOARD_TARGET_CELL_MERGE_INVALID',
        'ダッシュボードの対象セルが結合範囲の左上ではありません：' +
          a1Notation + ' / ' + mergedRange.getA1Notation()
      );
    }
  });
  return true;
}

function KUROKO_dashboardCellError_(code, message) {
  const error = new Error(code + ': ' + message);
  error.code = code;
  return error;
}
