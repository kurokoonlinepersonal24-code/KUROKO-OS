/**
 * KUROKO Client Dashboard UI (KCDUI)
 *
 * クライアントダッシュボードのREAD ONLY診断とUI骨格構築を提供する。
 * 実データ連携は行わない。
 */

const KCDUI_CONFIG_ = Object.freeze({
  TEMPLATE_FOLDER_ID_PROPERTY: 'ADMISSION_TEMPLATE_FOLDER_ID',
  DASHBOARD_SHEET_NAME: 'クライアントダッシュボード',
  SPREADSHEET_MIME_TYPE: 'application/vnd.google-apps.spreadsheet',
  UI_RANGE: 'A1:P62',
  HELPER_RANGE: 'Q1:Y8',
  MIN_ROWS: 62,
  MIN_COLUMNS: 25,
  MANAGEMENT: Object.freeze({
    markerCell: 'X8', markerValue: 'KCDUI_MANAGED_DASHBOARD',
    versionCell: 'Y8', versionValue: 'VERSION_2',
    uiRangeCell: 'X7', uiRangeValue: 'A1:P62',
    helperRangeCell: 'Y7', helperRangeValue: 'Q1:Y8'
  }),
  DATA_CELLS: Object.freeze({
    clientId: 'M1', headerClientName: 'D1', clientName: 'B7',
    lineName: 'D7', planName: 'F7',
    startDate: 'H7', endDate: 'J7', elapsedDays: 'M2',
    goal: 'B14', desiredState: 'G13', beingState: 'G16', targetWeight: 'D19',
    age: 'B13', height: 'C13', bodyFat: 'D13', initialWeight: 'E13',
    currentWeight: 'F13', bmiEvaluation: 'I16',
    metabolicScore: 'D16', metabolicEvaluation: 'E16',
    carbohydrateTarget: 'N12', carbohydratePeriod: 'N13',
    carbohydrateCurrentSource: 'X2', carbohydrateFinalTarget: 'L19',
    latestSelfEvaluation: 'B24', latestSteps: 'E24', quickMetabolic: 'H24',
    supportStatus: 'L24', averageWeightMonthly: 'B43',
    maximumWeightMonthly: 'D43', minimumWeightMonthly: 'F43',
    latestStepsSummary: 'I43', averageStepsLast7Days: 'K43',
    averageStepsPreviousMonth: 'M43', aiCurrentState: 'B51', aiMainChange: 'D51',
    aiCaution: 'G51', aiSupportPlan: 'J51', aiAnalysisDate: 'M51',
    aiStatusLabel: 'O51', aiHistoryLink: 'M54', nextSession: 'F59',
    archiveVideoLink: 'F61', dailyWorkFormLink: 'I59',
    metabolicFormLink: 'K59', bodyMeasurementFormLink: 'I61',
    posturePhotoFormLink: 'K61', memo: 'M59'
  }),
  COLORS: Object.freeze({
    canvas: '#FCF8F7', card: '#FFFFFF', cardSoft: '#F7EEEC',
    accent: '#C9908D', accentSoft: '#E8C9C5', sage: '#F3E4E2',
    blush: '#F8EDEE', blueGray: '#F6EFE9', ink: '#4A4140',
    muted: '#817574', line: '#E8DAD7',
    white: '#FFFFFF'
  })
});

const KCDUI_V1_MERGED_RANGES_ = Object.freeze([
  'B2:F3', 'G2:O3', 'G4:O4', 'B5:O5', 'B7:O7',
  'B9:C9', 'B10:C11', 'D9:E9', 'D10:E11', 'F9:G9', 'F10:G11',
  'H9:I9', 'H10:I11', 'J9:K9', 'J10:K11', 'L9:M9', 'L10:M11',
  'N9:O9', 'N10:O11', 'B16:O16', 'B18:O20', 'B23:I23',
  'B25:C25', 'B26:C28', 'D25:E25', 'D26:E28', 'F25:G25', 'F26:G28',
  'H25:I25', 'H26:I28', 'B30:C30', 'B31:C33', 'D30:F30', 'D31:F33',
  'G30:I30', 'G31:I33', 'J23:O23', 'J25:K25', 'J26:K26', 'L25:O25',
  'L26:O26', 'J31:O31', 'J33:O33', 'B36:O36', 'B38:D38', 'B39:D41',
  'E38:G38', 'E39:G41', 'H38:K38', 'H39:K41', 'L38:O38', 'L39:O41',
  'B44:I44', 'B45:I45', 'J44:O44', 'J45:L45', 'J46:L47', 'M45:O45',
  'M46:O47', 'B61:H61', 'B63:C63', 'B64:C67', 'D63:E63', 'D64:E67',
  'F64:F67', 'G63:H63', 'G64:H67', 'I61:O61', 'I62:O62', 'B72:O72',
  'B74:D74', 'B75:D78', 'E74:G74', 'E75:G78', 'H74:J74', 'H75:J78',
  'K74:M74', 'K75:M78', 'N74:O74', 'N75:O78', 'B81:H81', 'B83:D83',
  'B84:D86', 'E84:H86', 'I81:O81', 'I84:J86', 'K84:L86', 'M84:N86',
  'O84:O86'
]);

const KCDUI_V1_DATA_CELLS_ = Object.freeze({
  clientId: 'B10', clientName: 'D10', lineName: 'F10', planName: 'H10',
  startDate: 'J10', endDate: 'L10', elapsedDays: 'N10', goal: 'B18',
  age: 'B26', height: 'D26', currentWeight: 'F26', currentBmi: 'H26',
  bmiEvaluation: 'B31', metabolicScore: 'D31', metabolicEvaluation: 'G31',
  carbohydrateTarget: 'J25', carbohydratePeriod: 'L25',
  carbohydrateCurrentSource: 'X2', carbohydrateFinalTarget: 'J33',
  latestSelfEvaluation: 'B39', latestSteps: 'E39', quickMetabolic: 'H39',
  supportStatus: 'L39', latestWeightMonthly: 'B64', averageWeightMonthly: 'D64',
  maximumWeightMonthly: 'F64', minimumWeightMonthly: 'G64',
  nextSession: 'B84', archiveVideoLink: 'E84', dailyWorkFormLink: 'I84',
  metabolicFormLink: 'K84', bodyMeasurementFormLink: 'M84',
  posturePhotoFormLink: 'O84'
});

const KCDUI_V2_MERGED_RANGES_ = Object.freeze([
  'B1:C3', 'D1:J2', 'D3:J3', 'K1:L1', 'M1:O1', 'K2:L2', 'M2:O2',
  'K3:O3', 'B5:O5', 'B6:C6', 'B7:C8', 'D6:E6', 'D7:E8', 'F6:G6',
  'F7:G8', 'H6:I6', 'H7:I8', 'J6:K6', 'J7:K8', 'L6:M6', 'L7:M8',
  'N6:O6', 'N7:O8', 'B10:F10', 'B12:F13', 'B14:F15', 'B16:F16',
  'B17:F18', 'B19:C19', 'D19:F20', 'G10:K10', 'G12:H12', 'G13:H14',
  'I12:J12', 'I13:J14', 'K13:K14', 'G15:H15', 'G16:H17', 'I15:J15',
  'I16:J17', 'K16:K17', 'G18:K18', 'G19:K20', 'L10:O10', 'L12:M12',
  'N12:O12', 'L13:M13', 'N13:O13', 'L18:O18', 'L19:O20', 'B22:O22',
  'B24:D26', 'E24:G26', 'H24:K26', 'L24:O26', 'B28:I28', 'B29:I29',
  'J28:O28', 'J29:L29', 'J30:L31', 'M29:O29', 'M30:O31', 'B40:H40',
  'B42:C42', 'B43:C46', 'D42:E42', 'D43:E46', 'F42:H42', 'F43:H46',
  'I40:O40', 'I41:O41', 'I42:J42', 'I43:J44', 'K42:L42', 'K43:L44',
  'M42:O42', 'M43:O44', 'B49:O49', 'B50:C50', 'B51:C52', 'D50:F50',
  'D51:F52', 'G50:I50', 'G51:I52', 'J50:L50', 'J51:L52', 'M50:N50',
  'M51:N52', 'O51:O52', 'B54:L55', 'M54:O55', 'B57:E57', 'B59:E59',
  'B60:C61', 'D60:E61', 'B62:C62', 'D62:E62', 'F57:H57', 'F59:H60',
  'F61:H62', 'I57:L57', 'I59:J60', 'K59:L60', 'I61:J62', 'K61:L62',
  'M57:O57', 'M59:O62'
]);

/**
 * テンプレート日報とダッシュボードシートの現状をREAD ONLYで診断する。
 *
 * @return {Object} UI構築前診断結果
 */
function KCDUI_dryRunDashboardSetup() {
  const result = {
    status: 'COMPLETED',
    errorCode: '',
    targetResolved: false,
    spreadsheet: null,
    sheet: null,
    existingContentRisk: {
      hasRisk: false,
      riskCodes: []
    },
    googleSheetsWritten: false,
    driveModified: false,
    formsModified: false,
    notionCalled: false,
    openAiCalled: false,
    triggersModified: false,
    propertiesModified: false
  };

  try {
    const spreadsheetFile = KCDUI_resolveTemplateSpreadsheetFileReadOnly_();
    const spreadsheet = SpreadsheetApp.openById(spreadsheetFile.getId());
    const sheet = spreadsheet.getSheetByName(KCDUI_CONFIG_.DASHBOARD_SHEET_NAME);
    if (!sheet) throw KCDUI_error_('DASHBOARD_SHEET_NOT_FOUND');

    result.targetResolved = true;
    result.spreadsheet = {
      spreadsheetId: spreadsheet.getId(),
      spreadsheetName: spreadsheet.getName(),
      dashboardSheetMatched: true
    };
    result.sheet = KCDUI_inspectDashboardSheetReadOnly_(spreadsheet, sheet);
    result.existingContentRisk = KCDUI_buildExistingContentRisk_(result.sheet);
  } catch (error) {
    result.status = 'ERROR';
    result.errorCode = KCDUI_errorCode_(error);
  }

  console.log(JSON.stringify(result));
  return result;
}

/** helper実値と埋め込みグラフ設定を変更せずに診断する。 */
function KCDUI_diagnoseEmbeddedChartsReadOnly() {
  const result = {
    status: 'COMPLETED', errorCode: '', spreadsheetId: '', spreadsheetName: '',
    sheetId: null, sheetName: '', helperRanges: [], charts: [], causes: {},
    googleSheetsWritten: false, driveModified: false, formsModified: false,
    notionCalled: false, openAiCalled: false, triggersModified: false,
    propertiesModified: false
  };
  try {
    const spreadsheetFile = KCDUI_resolveTemplateSpreadsheetFileReadOnly_();
    const spreadsheet = SpreadsheetApp.openById(spreadsheetFile.getId());
    const sheet = spreadsheet.getSheetByName(KCDUI_CONFIG_.DASHBOARD_SHEET_NAME);
    if (!sheet) throw KCDUI_error_('DASHBOARD_SHEET_NOT_FOUND');

    result.spreadsheetId = spreadsheet.getId();
    result.spreadsheetName = spreadsheet.getName();
    result.sheetId = sheet.getSheetId();
    result.sheetName = sheet.getName();

    const specs = [
      { key: 'weight', range: 'Q1:R8', row: 30, column: 2, series: 1, type: 'LINE' },
      { key: 'selfEvaluation', range: 'S1:T8', row: 32, column: 10, series: 1, type: 'LINE' },
      { key: 'steps', range: 'U1:W8', row: 44, column: 9, series: 2, type: 'LINE' },
      { key: 'carbohydrate', range: 'X1:Y3', row: 14, column: 12, series: 1, type: 'PIE' }
    ];
    const helperByA1 = {};
    specs.forEach(function(spec) {
      const diagnosis = KCDUI_inspectHelperRangeReadOnly_(sheet, spec.range);
      helperByA1[spec.range] = diagnosis;
      result.helperRanges.push(diagnosis);
    });

    const charts = sheet.getCharts();
    result.charts = charts.map(function(chart, index) {
      return KCDUI_inspectEmbeddedChartReadOnly_(chart, index);
    });
    specs.forEach(function(spec) {
      const chart = result.charts.filter(function(item) {
        return item.anchorRow === spec.row && item.anchorColumn === spec.column;
      })[0] || null;
      result.causes[spec.key] = KCDUI_classifyChartCauseReadOnly_(
        spec, helperByA1[spec.range], chart
      );
    });
    return result;
  } catch (error) {
    result.status = 'ERROR';
    result.errorCode = KCDUI_errorCode_(error);
    return result;
  } finally {
    console.log('KCDUI_CHART_DIAG_SUMMARY ' + JSON.stringify({
      status: result.status, errorCode: result.errorCode,
      spreadsheetId: result.spreadsheetId, spreadsheetName: result.spreadsheetName,
      sheetId: result.sheetId, sheetName: result.sheetName,
      helperRangeCount: result.helperRanges.length, chartCount: result.charts.length,
      causes: result.causes, googleSheetsWritten: result.googleSheetsWritten
    }));
    console.log('KCDUI_CHART_DIAG_HELPER_WEIGHT ' + JSON.stringify(result.helperRanges[0] || null));
    console.log('KCDUI_CHART_DIAG_HELPER_SELF_EVAL ' + JSON.stringify(result.helperRanges[1] || null));
    console.log('KCDUI_CHART_DIAG_HELPER_STEPS ' + JSON.stringify(result.helperRanges[2] || null));
    console.log('KCDUI_CHART_DIAG_HELPER_CARBS ' + JSON.stringify(result.helperRanges[3] || null));
    console.log('KCDUI_CHART_DIAG_CHART_1 ' + JSON.stringify(result.charts[0] || null));
    console.log('KCDUI_CHART_DIAG_CHART_2 ' + JSON.stringify(result.charts[1] || null));
    console.log('KCDUI_CHART_DIAG_CHART_3 ' + JSON.stringify(result.charts[2] || null));
    console.log('KCDUI_CHART_DIAG_CHART_4 ' + JSON.stringify(result.charts[3] || null));
  }
}

function KCDUI_inspectHelperRangeReadOnly_(sheet, a1Notation) {
  const values = sheet.getRange(a1Notation).getValues();
  let nonEmptyCellCount = 0;
  let numericCellCount = 0;
  values.forEach(function(row) {
    row.forEach(function(value) {
      if (value !== '' && value !== null) nonEmptyCellCount++;
      if (typeof value === 'number' && isFinite(value)) numericCellCount++;
    });
  });
  return {
    a1Notation: a1Notation, values: values,
    nonEmptyCellCount: nonEmptyCellCount, numericCellCount: numericCellCount,
    hasNumericData: numericCellCount > 0, allBlank: nonEmptyCellCount === 0
  };
}

function KCDUI_inspectEmbeddedChartReadOnly_(chart, index) {
  const container = chart.getContainerInfo();
  const ranges = chart.getRanges().map(function(range) { return range.getA1Notation(); });
  const numHeaders = chart.getNumHeaders();
  const builder = chart.modify();
  return {
    index: index, anchorRow: container.getAnchorRow(),
    anchorColumn: container.getAnchorColumn(), ranges: ranges,
    hiddenDimensionStrategy: String(chart.getHiddenDimensionStrategy() || ''),
    numHeaders: numHeaders,
    transposeRowsAndColumns: chart.getTransposeRowsAndColumns(),
    chartType: String(builder.getChartType() || ''),
    estimatedSeriesCount: KCDUI_estimateChartSeriesCountReadOnly_(chart, numHeaders)
  };
}

function KCDUI_estimateChartSeriesCountReadOnly_(chart, numHeaders) {
  const headerRows = numHeaders > 0 ? numHeaders : 1;
  return chart.getRanges().reduce(function(total, range) {
    const values = range.getValues().slice(headerRows);
    if (!values.length || !values[0].length) return total;
    let numericSeries = 0;
    for (let columnIndex = 1; columnIndex < values[0].length; columnIndex++) {
      if (values.some(function(row) {
        return typeof row[columnIndex] === 'number' && isFinite(row[columnIndex]);
      })) numericSeries++;
    }
    return total + numericSeries;
  }, 0);
}

function KCDUI_classifyChartCauseReadOnly_(spec, helper, chart) {
  if (!helper || !helper.hasNumericData) return 'A_HELPER_EMPTY';
  if (!chart || chart.ranges.length !== 1 || chart.ranges[0] !== spec.range) {
    return 'B_RANGE_MISMATCH';
  }
  if (chart.hiddenDimensionStrategy !== String(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH)) {
    return 'C_HIDDEN_STRATEGY_NOT_APPLIED';
  }
  if (chart.chartType !== spec.type || chart.transposeRowsAndColumns === true ||
      (chart.numHeaders !== -1 && chart.numHeaders !== 1) ||
      chart.estimatedSeriesCount !== spec.series) {
    return 'D_CHART_CONFIGURATION';
  }
  return 'OK';
}

function KCDUI_resolveTemplateSpreadsheetFileReadOnly_() {
  const folderId = String(PropertiesService.getScriptProperties().getProperty(
    KCDUI_CONFIG_.TEMPLATE_FOLDER_ID_PROPERTY
  ) || '').trim();
  if (!folderId) throw KCDUI_error_('DASHBOARD_TEMPLATE_FOLDER_ID_NOT_CONFIGURED');

  const rootFolder = DriveApp.getFolderById(folderId);
  const matches = [];
  const files = rootFolder.getFiles();
  while (files.hasNext()) {
    const file = files.next();
    if (file.getMimeType() !== KCDUI_CONFIG_.SPREADSHEET_MIME_TYPE) continue;
    const spreadsheet = SpreadsheetApp.openById(file.getId());
    if (spreadsheet.getSheetByName(KCDUI_CONFIG_.DASHBOARD_SHEET_NAME)) {
      matches.push(file);
    }
  }
  if (matches.length === 0) {
    throw KCDUI_error_('DASHBOARD_TEMPLATE_SPREADSHEET_NOT_FOUND');
  }
  if (matches.length > 1) {
    throw KCDUI_error_('DASHBOARD_TEMPLATE_SPREADSHEET_DUPLICATE');
  }
  return matches[0];
}

function KCDUI_inspectDashboardSheetReadOnly_(spreadsheet, sheet) {
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();
  const usedRowCount = Math.max(lastRow, 1);
  const usedColumnCount = Math.max(lastColumn, 1);
  const usedRange = sheet.getRange(1, 1, usedRowCount, usedColumnCount);
  const displayValues = usedRange.getDisplayValues();
  const formulas = usedRange.getFormulas();
  let nonEmptyCellCount = 0;
  let formulaCellCount = 0;

  displayValues.forEach(function(row, rowIndex) {
    row.forEach(function(value, columnIndex) {
      const hasFormula = String(formulas[rowIndex][columnIndex] || '') !== '';
      if (String(value || '') !== '' || hasFormula) nonEmptyCellCount += 1;
      if (hasFormula) formulaCellCount += 1;
    });
  });

  const allSheetRange = sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns());
  const mergedRanges = allSheetRange.getMergedRanges().map(function(range) {
    return range.getA1Notation();
  });
  const rangeProtections = sheet.getProtections(
    SpreadsheetApp.ProtectionType.RANGE
  ).map(function(protection) {
    return {
      range: protection.getRange().getA1Notation(),
      warningOnly: protection.isWarningOnly()
    };
  });
  const sheetProtections = sheet.getProtections(
    SpreadsheetApp.ProtectionType.SHEET
  ).map(function(protection) {
    return { warningOnly: protection.isWarningOnly() };
  });
  const charts = sheet.getCharts().map(function(chart) {
    const anchor = chart.getContainerInfo();
    return {
      anchorRow: anchor.getAnchorRow(),
      anchorColumn: anchor.getAnchorColumn()
    };
  });
  const namedRanges = spreadsheet.getNamedRanges().filter(function(namedRange) {
    return namedRange.getRange().getSheet().getSheetId() === sheet.getSheetId();
  }).map(function(namedRange) {
    return {
      name: namedRange.getName(),
      range: namedRange.getRange().getA1Notation()
    };
  });

  return {
    sheetName: sheet.getName(),
    exactSheetNameMatched: sheet.getName() === KCDUI_CONFIG_.DASHBOARD_SHEET_NAME,
    sheetId: sheet.getSheetId(),
    maxRows: sheet.getMaxRows(),
    maxColumns: sheet.getMaxColumns(),
    lastRow: lastRow,
    lastColumn: lastColumn,
    usedRangeA1: usedRange.getA1Notation(),
    nonEmptyCellCount: nonEmptyCellCount,
    formulaCellCount: formulaCellCount,
    mergedRangeCount: mergedRanges.length,
    mergedRanges: mergedRanges,
    protectedRangeCount: rangeProtections.length,
    protectedRanges: rangeProtections,
    sheetProtectionCount: sheetProtections.length,
    sheetProtections: sheetProtections,
    chartCount: charts.length,
    charts: charts,
    namedRangeCount: namedRanges.length,
    namedRanges: namedRanges,
    gridlinesHidden: sheet.hasHiddenGridlines(),
    frozenRowCount: sheet.getFrozenRows(),
    frozenColumnCount: sheet.getFrozenColumns()
  };
}

function KCDUI_buildExistingContentRisk_(inspection) {
  const riskCodes = [];
  if (inspection.nonEmptyCellCount > 0) riskCodes.push('DASHBOARD_EXISTING_VALUES_FOUND');
  if (inspection.formulaCellCount > 0) riskCodes.push('DASHBOARD_EXISTING_FORMULAS_FOUND');
  if (inspection.mergedRangeCount > 0) riskCodes.push('DASHBOARD_EXISTING_MERGES_FOUND');
  if (inspection.protectedRangeCount > 0 || inspection.sheetProtectionCount > 0) {
    riskCodes.push('DASHBOARD_PROTECTION_FOUND');
  }
  if (inspection.chartCount > 0) riskCodes.push('DASHBOARD_EXISTING_CHARTS_FOUND');
  if (inspection.namedRangeCount > 0) riskCodes.push('DASHBOARD_NAMED_RANGES_FOUND');
  return { hasRisk: riskCodes.length > 0, riskCodes: riskCodes };
}

/** 現在のダッシュボードが16番管理下にあるかをREAD ONLYで診断する。 */
function KCDUI_dryRunDashboardRebuild() {
  const result = {
    status: 'COMPLETED', rebuildAllowed: false, ownershipVerified: false,
    ownershipType: 'UNKNOWN', uiVersion: '', spreadsheetId: '', sheetId: null,
    sheetName: '', currentUiRange: KCDUI_CONFIG_.UI_RANGE,
    currentHelperRange: KCDUI_CONFIG_.HELPER_RANGE, chartCount: 0,
    mergedRangeCount: 0, blockingErrors: [], warnings: [],
    googleSheetsWritten: false, driveModified: false, formsModified: false,
    notionCalled: false, openAiCalled: false, triggersModified: false,
    propertiesModified: false
  };
  try {
    const spreadsheetFile = KCDUI_resolveTemplateSpreadsheetFileReadOnly_();
    const spreadsheet = SpreadsheetApp.openById(spreadsheetFile.getId());
    const sheet = spreadsheet.getSheetByName(KCDUI_CONFIG_.DASHBOARD_SHEET_NAME);
    if (!sheet) throw KCDUI_error_('DASHBOARD_SHEET_NOT_FOUND');
    const inspection = KCDUI_inspectDashboardSheetReadOnly_(spreadsheet, sheet);
    let ownership = KCDUI_evaluateDashboardOwnershipReadOnly_(sheet, inspection);
    if (!ownership.verified) {
      const legacyV2Ownership = KCDUI_evaluateLegacyV2RebuildSourceReadOnly_(
        spreadsheet, sheet, inspection, ownership, spreadsheetFile.getId(), sheet.getSheetId()
      );
      if (legacyV2Ownership) ownership = legacyV2Ownership;
    }
    result.spreadsheetId = spreadsheet.getId();
    result.sheetId = sheet.getSheetId();
    result.sheetName = sheet.getName();
    result.chartCount = inspection.chartCount;
    result.mergedRangeCount = inspection.mergedRangeCount;
    result.ownershipVerified = ownership.verified;
    result.ownershipType = ownership.type;
    result.uiVersion = ownership.version;
    result.currentUiRange = ownership.uiRange || result.currentUiRange;
    result.currentHelperRange = ownership.helperRange || result.currentHelperRange;
    result.blockingErrors = ownership.blockingErrors;
    result.warnings = ownership.warnings;
    result.rebuildAllowed = ownership.verified === true &&
      ownership.blockingErrors.length === 0;
    if (!result.rebuildAllowed) result.status = 'BLOCKED';
  } catch (error) {
    result.status = 'ERROR';
    result.blockingErrors.push(KCDUI_errorCode_(error));
  }
  console.log(JSON.stringify(result));
  return result;
}

/** 16番管理下と確認できたダッシュボードだけを初期化して再構築する。 */
function KCDUI_rebuildClientDashboard() {
  const result = {
    status: 'PRECONDITION_CHECK', errorCode: '', ownershipType: 'UNKNOWN',
    previousUiVersion: '', currentUiVersion: '', spreadsheetId: '', sheetId: null,
    removedChartCount: 0, releasedMergeCount: 0, preservedDataCellCount: 0,
    googleSheetsWritten: false, driveModified: false, formsModified: false,
    notionCalled: false, openAiCalled: false, triggersModified: false,
    propertiesModified: false
  };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) {
    result.status = 'BLOCKED';
    result.errorCode = 'DASHBOARD_REBUILD_ALREADY_RUNNING';
    return result;
  }
  try {
    const validation = KCDUI_dryRunDashboardRebuild();
    if (validation.rebuildAllowed !== true ||
        !Array.isArray(validation.blockingErrors) ||
        validation.blockingErrors.length > 0) {
      result.status = 'BLOCKED';
      result.errorCode = 'DASHBOARD_REBUILD_PRECONDITIONS_NOT_MET';
      result.blockingErrors = validation.blockingErrors || [];
      return result;
    }
    const spreadsheet = SpreadsheetApp.openById(validation.spreadsheetId);
    const sheet = spreadsheet.getSheetByName(KCDUI_CONFIG_.DASHBOARD_SHEET_NAME);
    if (!sheet || sheet.getSheetId() !== validation.sheetId) {
      throw KCDUI_error_('DASHBOARD_REBUILD_TARGET_CHANGED');
    }
    const inspection = KCDUI_inspectDashboardSheetReadOnly_(spreadsheet, sheet);
    let ownership = KCDUI_evaluateDashboardOwnershipReadOnly_(sheet, inspection);
    if (!ownership.verified) {
      const legacyV2Ownership = KCDUI_evaluateLegacyV2RebuildSourceReadOnly_(
        spreadsheet, sheet, inspection, ownership, validation.spreadsheetId, validation.sheetId
      );
      if (legacyV2Ownership) ownership = legacyV2Ownership;
    }
    if (!ownership.verified || ownership.blockingErrors.length > 0) {
      throw KCDUI_error_('DASHBOARD_REBUILD_OWNERSHIP_CHANGED');
    }

    result.status = 'REBUILDING';
    result.ownershipType = ownership.type;
    result.previousUiVersion = ownership.version;
    result.spreadsheetId = spreadsheet.getId();
    result.sheetId = sheet.getSheetId();
    const dataSnapshot = KCDUI_captureDisplayData_(sheet, ownership.version);
    result.preservedDataCellCount = dataSnapshot.cells.length;
    result.googleSheetsWritten = true;
    const charts = sheet.getCharts();
    charts.forEach(function(chart) { sheet.removeChart(chart); });
    result.removedChartCount = charts.length;
    const mergedRanges = sheet.getRange(validation.currentUiRange).getMergedRanges();
    mergedRanges.forEach(function(range) { range.breakApart(); });
    result.releasedMergeCount = mergedRanges.length;
    KCDUI_resetManagedRanges_(sheet, validation.currentUiRange, validation.currentHelperRange);
    KCDUI_buildDashboardUiOnSheet_(sheet);
    KCDUI_restoreDisplayData_(sheet, dataSnapshot);
    KCDUI_verifyBuild_(sheet);
    const postInspection = KCDUI_inspectDashboardSheetReadOnly_(spreadsheet, sheet);
    const postOwnership = KCDUI_evaluateDashboardOwnershipReadOnly_(sheet, postInspection);
    if (!postOwnership.verified || postOwnership.type !== 'MANAGED' ||
        postOwnership.version !== 'VERSION_2' ||
        postOwnership.blockingErrors.length > 0) {
      throw KCDUI_error_('DASHBOARD_REBUILD_POST_VERIFY_FAILED');
    }
    result.currentUiVersion = postOwnership.version;
    result.status = 'SUCCESS';
    return result;
  } catch (error) {
    result.status = result.googleSheetsWritten ? 'PARTIAL_ERROR' : 'ERROR';
    result.errorCode = KCDUI_errorCode_(error);
    return result;
  } finally {
    if (lock.hasLock()) lock.releaseLock();
    console.log(JSON.stringify(result));
  }
}

function KCDUI_evaluateLegacyV2RebuildSourceReadOnly_(
  spreadsheet, sheet, inspection, strictOwnership, expectedSpreadsheetId, expectedSheetId
) {
  if (!spreadsheet || spreadsheet.getId() !== expectedSpreadsheetId ||
      !sheet || sheet.getSheetId() !== expectedSheetId ||
      sheet.getName() !== KCDUI_CONFIG_.DASHBOARD_SHEET_NAME) return null;

  const management = KCDUI_CONFIG_.MANAGEMENT;
  if (sheet.getRange(management.markerCell).getDisplayValue() !== management.markerValue ||
      sheet.getRange(management.versionCell).getDisplayValue() !== 'VERSION_2' ||
      sheet.getRange(management.uiRangeCell).getDisplayValue() !== 'A1:P62' ||
      sheet.getRange(management.helperRangeCell).getDisplayValue() !== 'Q1:Y8') return null;

  const strictErrors = (strictOwnership && strictOwnership.blockingErrors) || [];
  if (strictErrors.length !== 1 ||
      strictErrors[0] !== 'DASHBOARD_V2_CHART_SIGNATURE_MISMATCH') return null;

  const actualAnchors = (inspection.charts || []).map(function(chart) {
    return chart.anchorRow + ':' + chart.anchorColumn;
  }).sort();
  const legacyAnchors = ['14:12', '30:2', '31:9', '44:9'].sort();
  if (inspection.chartCount !== 4 || actualAnchors.join('|') !== legacyAnchors.join('|')) {
    return null;
  }

  return {
    verified: true, type: 'LEGACY_V2_MANAGED', version: 'VERSION_2',
    uiRange: 'A1:P62', helperRange: 'Q1:Y8', blockingErrors: [],
    warnings: ['LEGACY_V2_CHART_SIGNATURE']
  };
}

function KCDUI_evaluateDashboardOwnershipReadOnly_(sheet, inspection) {
  const management = KCDUI_CONFIG_.MANAGEMENT;
  const markers = {
    marker: String(sheet.getRange(management.markerCell).getDisplayValue() || ''),
    version: String(sheet.getRange(management.versionCell).getDisplayValue() || ''),
    uiRange: String(sheet.getRange(management.uiRangeCell).getDisplayValue() || ''),
    helperRange: String(sheet.getRange(management.helperRangeCell).getDisplayValue() || '')
  };
  const markerValues = [markers.marker, markers.version, markers.uiRange, markers.helperRange];
  const allMarkersEmpty = markerValues.every(function(value) { return value === ''; });
  const result = { verified: false, type: 'UNKNOWN', version: '',
    uiRange: '', helperRange: '', blockingErrors: [], warnings: [] };

  if (markers.marker === management.markerValue && markers.version === 'VERSION_2' &&
      markers.uiRange === 'A1:P62' && markers.helperRange === 'Q1:Y8') {
    const v2Structure = KCDUI_validateV2StructureReadOnly_(sheet, inspection);
    if (!v2Structure.valid) {
      result.blockingErrors = v2Structure.errors;
      return result;
    }
    result.verified = true;
    result.type = 'MANAGED';
    result.version = markers.version;
    result.uiRange = 'A1:P62';
    result.helperRange = 'Q1:Y8';
    return result;
  }
  if (markers.marker === management.markerValue && markers.version === 'VERSION_1' &&
      markers.uiRange === 'A1:P88' && markers.helperRange === 'Q1:Y8') {
    const v1ManagedStructure = KCDUI_validateV1StructureReadOnly_(sheet, inspection);
    if (!v1ManagedStructure.valid) {
      result.blockingErrors = v1ManagedStructure.errors;
      return result;
    }
    result.verified = true;
    result.type = 'MANAGED';
    result.version = 'VERSION_1';
    result.uiRange = 'A1:P88';
    result.helperRange = 'Q1:Y8';
    return result;
  }
  if (allMarkersEmpty) {
    const legacyStructure = KCDUI_validateV1StructureReadOnly_(sheet, inspection);
    if (!legacyStructure.valid) {
      result.blockingErrors = legacyStructure.errors;
      return result;
    }
    result.verified = true;
    result.type = 'LEGACY_V1_MANAGED';
    result.version = 'VERSION_1_LEGACY';
    result.uiRange = 'A1:P88';
    result.helperRange = 'Q1:Y8';
    result.warnings.push('LEGACY_V1_MARKER_MISSING');
    return result;
  }
  result.blockingErrors.push('DASHBOARD_MANAGEMENT_MARKER_MISMATCH');
  return result;
}

function KCDUI_validateV1StructureReadOnly_(sheet, inspection) {
  return KCDUI_validateDashboardStructureReadOnly_(sheet, inspection, {
    versionCode: 'V1', uiRange: 'A1:P88', minRows: 88,
    mergedRanges: KCDUI_V1_MERGED_RANGES_,
    chartAnchors: ['27:10', '46:2', '49:10', '63:9'],
    additionalValueCells: ['F63'], signatures: {
    B2: 'KUROKO\nClient Dashboard', B7: '👤  クライアント基本情報',
    B16: '🎯  目標', B23: '📍  現在地', J23: '🥣  糖質目標',
    B36: '✨  クイックステータス', B44: '⚖️  体重推移',
    J44: '🌿  自己評価', B61: '📊  1ヶ月の体重まとめ', I61: '🚶  歩数',
    B72: '🧭  各種データと評価', B81: '💬  サポート', I81: '📝  各種フォーム'
    }
  });
}

function KCDUI_validateV2StructureReadOnly_(sheet, inspection) {
  return KCDUI_validateDashboardStructureReadOnly_(sheet, inspection, {
    versionCode: 'V2', uiRange: 'A1:P62', minRows: 62,
    mergedRanges: KCDUI_V2_MERGED_RANGES_,
    chartAnchors: ['14:12', '30:2', '32:10', '44:9'],
    additionalValueCells: ['K12', 'K15'], signatures: {
      B1: 'KUROKO', B5: 'CLIENT PROFILE',
      B10: '🎯  目標', G10: '📍  現在地', L10: '🍚  糖質目標',
      B22: 'クイックステータス', B28: '📈  体重推移｜直近7日',
      J28: '⭐  自己評価', B40: '1ヵ月の体重まとめ', I40: '👟  歩数',
      B49: '🤖  最新AI分析', B57: '📋  各種データ・評価',
      F57: '🎥  サポート', I57: '各種フォーム', M57: '📝  メモ'
    }
  });
}

function KCDUI_validateDashboardStructureReadOnly_(sheet, inspection, spec) {
  const errors = [];
  if (sheet.getName() !== KCDUI_CONFIG_.DASHBOARD_SHEET_NAME) {
    errors.push('DASHBOARD_SHEET_NAME_MISMATCH');
  }
  Object.keys(spec.signatures).forEach(function(a1) {
    if (sheet.getRange(a1).getDisplayValue() !== spec.signatures[a1]) {
      errors.push('DASHBOARD_' + spec.versionCode + '_TEXT_SIGNATURE_MISMATCH_' + a1);
    }
  });
  const helperHeaders = sheet.getRange('Q1:Y1').getDisplayValues()[0];
  const expectedHeaders = ['体重日', '体重kg', '自己評価日', '自己評価',
    '歩数日', '歩数', '個人目標', '糖質', '量'];
  if (helperHeaders.join('|') !== expectedHeaders.join('|')) {
    errors.push('DASHBOARD_' + spec.versionCode + '_HELPER_SIGNATURE_MISMATCH');
  }
  const allowedUiValueCells = {};
  spec.mergedRanges.forEach(function(a1) {
    allowedUiValueCells[String(a1).split(':')[0]] = true;
  });
  (spec.additionalValueCells || []).forEach(function(a1) { allowedUiValueCells[a1] = true; });
  const uiRange = sheet.getRange(spec.uiRange);
  const uiValues = uiRange.getDisplayValues();
  const uiFormulas = uiRange.getFormulas();
  let unexpectedContentFound = false;
  uiValues.forEach(function(row, rowIndex) {
    row.forEach(function(value, columnIndex) {
      if (unexpectedContentFound) return;
      const hasContent = String(value || '') !== '' ||
        String(uiFormulas[rowIndex][columnIndex] || '') !== '';
      if (!hasContent) return;
      const a1 = sheet.getRange(rowIndex + 1, columnIndex + 1).getA1Notation();
      if (!allowedUiValueCells[a1]) unexpectedContentFound = true;
    });
  });
  if (unexpectedContentFound) {
    errors.push('DASHBOARD_' + spec.versionCode + '_UNEXPECTED_CONTENT');
  }
  const actualMerges = (inspection.mergedRanges || []).slice().sort();
  const expectedMerges = spec.mergedRanges.slice().sort();
  if (actualMerges.join('|') !== expectedMerges.join('|')) {
    errors.push('DASHBOARD_' + spec.versionCode + '_MERGE_SIGNATURE_MISMATCH');
  }
  const chartAnchors = (inspection.charts || []).map(function(chart) {
    return chart.anchorRow + ':' + chart.anchorColumn;
  }).sort();
  const expectedAnchors = spec.chartAnchors.slice().sort();
  if (inspection.chartCount !== 4 || chartAnchors.join('|') !== expectedAnchors.join('|')) {
    errors.push('DASHBOARD_' + spec.versionCode + '_CHART_SIGNATURE_MISMATCH');
  }
  if (inspection.protectedRangeCount !== 0 || inspection.sheetProtectionCount !== 0) {
    errors.push('DASHBOARD_' + spec.versionCode + '_UNEXPECTED_PROTECTION');
  }
  if (inspection.namedRangeCount !== 0) {
    errors.push('DASHBOARD_' + spec.versionCode + '_UNEXPECTED_NAMED_RANGE');
  }
  if (sheet.getMaxRows() < spec.minRows ||
      sheet.getMaxColumns() < KCDUI_CONFIG_.MIN_COLUMNS) {
    errors.push('DASHBOARD_' + spec.versionCode + '_SHEET_SIZE_INSUFFICIENT');
  }
  return { valid: errors.length === 0, errors: errors };
}

function KCDUI_captureDisplayData_(sheet, currentVersion) {
  const sourceCells = currentVersion === 'VERSION_2' ?
    KCDUI_CONFIG_.DATA_CELLS : KCDUI_V1_DATA_CELLS_;
  const cells = Object.keys(sourceCells).map(function(key) {
    const a1 = sourceCells[key];
    const range = sheet.getRange(a1);
    return { key: key, a1: a1, formula: range.getFormula(), value: range.getValue() };
  });
  const helperRanges = ['Q2:W8', 'X2:Y3'].map(function(a1) {
    const range = sheet.getRange(a1);
    return { a1: a1, formulas: range.getFormulas(), values: range.getValues() };
  });
  return { cells: cells, helperRanges: helperRanges };
}

function KCDUI_restoreDisplayData_(sheet, snapshot) {
  ((snapshot && snapshot.cells) || []).forEach(function(item) {
    const targetA1 = KCDUI_CONFIG_.DATA_CELLS[item.key];
    if (!targetA1) return;
    const range = sheet.getRange(targetA1);
    if (item.formula) range.setFormula(item.formula); else range.setValue(item.value);
    if (item.key === 'clientName' && !item.formula && String(item.value || '').trim()) {
      sheet.getRange(KCDUI_CONFIG_.DATA_CELLS.headerClientName)
        .setValue(String(item.value).trim() + ' 様  Client Dashboard');
    }
  });
  ((snapshot && snapshot.helperRanges) || []).forEach(function(item) {
    if (!KCDUI_hasValidHelperChartData_(item)) return;
    const restored = item.values.map(function(row, rowIndex) {
      return row.map(function(value, columnIndex) {
        return item.formulas[rowIndex][columnIndex] || value;
      });
    });
    sheet.getRange(item.a1).setValues(restored);
  });
}

function KCDUI_hasValidHelperChartData_(item) {
  if (!item || !Array.isArray(item.values)) return false;
  return item.values.some(function(row) {
    return Array.isArray(row) && row.some(function(value) {
      return typeof value === 'number' && isFinite(value);
    });
  });
}

function KCDUI_resetManagedRanges_(sheet, currentUiRange, currentHelperRange) {
  sheet.getRange(currentUiRange).clearContent().clearFormat();
  sheet.getRange(currentHelperRange).clearContent().clearFormat();
  sheet.showColumns(17, 9);
  sheet.setHiddenGridlines(false);
  sheet.setFrozenRows(0);
  sheet.setFrozenColumns(0);
}

/**
 * 空の「クライアントダッシュボード」へUI骨格を構築する。
 * 実データ連携は行わず、プレースホルダーとサンプルグラフだけを作成する。
 *
 * @return {Object} 構築結果
 */
function KCDUI_buildClientDashboard() {
  const result = {
    status: 'PRECONDITION_CHECK', errorCode: '', spreadsheetId: '', sheetId: null,
    uiRange: KCDUI_CONFIG_.UI_RANGE, helperRange: KCDUI_CONFIG_.HELPER_RANGE,
    chartCount: 0, googleSheetsWritten: false, driveModified: false,
    formsModified: false, notionCalled: false, openAiCalled: false,
    triggersModified: false, propertiesModified: false
  };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) {
    result.status = 'BLOCKED';
    result.errorCode = 'DASHBOARD_BUILD_ALREADY_RUNNING';
    return result;
  }
  try {
    const validation = KCDUI_dryRunDashboardSetup();
    KCDUI_assertBuildPreconditions_(validation);
    const spreadsheet = SpreadsheetApp.openById(validation.spreadsheet.spreadsheetId);
    const sheet = spreadsheet.getSheetByName(KCDUI_CONFIG_.DASHBOARD_SHEET_NAME);
    if (!sheet || sheet.getSheetId() !== validation.sheet.sheetId) {
      throw KCDUI_error_('DASHBOARD_TARGET_CHANGED');
    }
    if (sheet.getMaxRows() < KCDUI_CONFIG_.MIN_ROWS ||
        sheet.getMaxColumns() < KCDUI_CONFIG_.MIN_COLUMNS) {
      throw KCDUI_error_('DASHBOARD_SHEET_SIZE_INSUFFICIENT');
    }

    result.status = 'BUILDING';
    result.spreadsheetId = spreadsheet.getId();
    result.sheetId = sheet.getSheetId();
    result.googleSheetsWritten = true;
    KCDUI_buildDashboardUiOnSheet_(sheet);
    result.chartCount = sheet.getCharts().length;
    result.status = 'SUCCESS';
    return result;
  } catch (error) {
    result.status = result.googleSheetsWritten ? 'PARTIAL_ERROR' : 'ERROR';
    result.errorCode = KCDUI_errorCode_(error);
    return result;
  } finally {
    if (lock.hasLock()) lock.releaseLock();
    console.log(JSON.stringify(result));
  }
}

function KCDUI_assertBuildPreconditions_(validation) {
  if (!validation || validation.status !== 'COMPLETED' ||
      validation.targetResolved !== true) {
    throw KCDUI_error_('DASHBOARD_READ_ONLY_VALIDATION_FAILED');
  }
  if (!validation.sheet || validation.sheet.exactSheetNameMatched !== true ||
      validation.sheet.sheetName !== KCDUI_CONFIG_.DASHBOARD_SHEET_NAME) {
    throw KCDUI_error_('DASHBOARD_SHEET_NAME_MISMATCH');
  }
  if (!validation.existingContentRisk || validation.existingContentRisk.hasRisk !== false ||
      validation.sheet.nonEmptyCellCount !== 0 || validation.sheet.formulaCellCount !== 0 ||
      validation.sheet.mergedRangeCount !== 0 || validation.sheet.protectedRangeCount !== 0 ||
      validation.sheet.sheetProtectionCount !== 0 || validation.sheet.chartCount !== 0 ||
      validation.sheet.namedRangeCount !== 0) {
    throw KCDUI_error_('DASHBOARD_SHEET_NOT_EMPTY');
  }
}

function KCDUI_buildDashboardUiOnSheet_(sheet) {
  KCDUI_applyCanvas_(sheet);
  KCDUI_buildHeader_(sheet);
  KCDUI_buildClientInformation_(sheet);
  KCDUI_buildGoal_(sheet);
  KCDUI_buildCurrentPosition_(sheet);
  KCDUI_buildCarbohydrateGoal_(sheet);
  KCDUI_buildQuickStatus_(sheet);
  KCDUI_buildTrendCards_(sheet);
  KCDUI_buildMonthlyAndSteps_(sheet);
  KCDUI_buildAiAnalysis_(sheet);
  KCDUI_buildDataEvaluation_(sheet);
  KCDUI_buildSupportAndForms_(sheet);
  KCDUI_writeChartSampleData_(sheet);
  KCDUI_insertCharts_(sheet);
  KCDUI_writeManagementMarkers_(sheet);
  KCDUI_verifyBuild_(sheet);
}

function KCDUI_writeManagementMarkers_(sheet) {
  const management = KCDUI_CONFIG_.MANAGEMENT;
  sheet.getRange(management.markerCell).setValue(management.markerValue);
  sheet.getRange(management.versionCell).setValue(management.versionValue);
  sheet.getRange(management.uiRangeCell).setValue(management.uiRangeValue);
  sheet.getRange(management.helperRangeCell).setValue(management.helperRangeValue);
}

function KCDUI_applyCanvas_(sheet) {
  const colors = KCDUI_CONFIG_.COLORS;
  sheet.setHiddenGridlines(true);
  sheet.setFrozenRows(3);
  sheet.getRange(KCDUI_CONFIG_.UI_RANGE)
    .setBackground(colors.canvas).setFontFamily('Arial')
    .setFontColor(colors.ink).setVerticalAlignment('middle');
  const widths = [16, 76, 76, 76, 76, 76, 76, 22, 76, 76, 76, 76, 76, 76, 76, 16];
  widths.forEach(function(width, index) { sheet.setColumnWidth(index + 1, width); });
  for (let row = 1; row <= KCDUI_CONFIG_.MIN_ROWS; row += 1) sheet.setRowHeight(row, 25);
  [4, 9, 21, 27, 39, 48, 56].forEach(function(row) {
    sheet.setRowHeight(row, 9);
  });
  [1, 2, 3, 5, 10, 22, 28, 40, 49, 57].forEach(function(row) {
    sheet.setRowHeight(row, 30);
  });
}

function KCDUI_buildHeader_(sheet) {
  const colors = KCDUI_CONFIG_.COLORS;
  KCDUI_mergeAndStyle_(sheet, 'B1:C3', 'KUROKO', {
    background: colors.ink, color: colors.white, fontSize: 14, bold: true,
    horizontal: 'center'
  });
  KCDUI_mergeAndStyle_(sheet, 'D1:J2', '〇〇様  Client Dashboard', {
    background: colors.card, color: colors.ink, fontSize: 18,
    bold: true, horizontal: 'left'
  });
  KCDUI_mergeAndStyle_(sheet, 'D3:J3', 'からだと暮らしの現在地を、やさしく見える化', {
    background: colors.card, color: colors.muted, fontSize: 9,
    horizontal: 'left'
  });
  KCDUI_mergeAndStyle_(sheet, 'K1:L1', 'CLIENT ID', {
    background: colors.cardSoft, color: colors.muted, fontSize: 8,
    bold: true, horizontal: 'center'
  });
  KCDUI_mergeAndStyle_(sheet, 'M1:O1', 'K-0000', {
    background: colors.card, color: colors.ink, fontSize: 11,
    bold: true, horizontal: 'center'
  });
  KCDUI_mergeAndStyle_(sheet, 'K2:L2', '経過日', {
    background: colors.cardSoft, color: colors.muted, fontSize: 8,
    bold: true, horizontal: 'center'
  });
  KCDUI_mergeAndStyle_(sheet, 'M2:O2', '○日', {
    background: colors.card, color: colors.ink, fontSize: 11,
    bold: true, horizontal: 'center'
  });
  KCDUI_mergeAndStyle_(sheet, 'K3:O3', 'Small steps, lasting wellness.', {
    background: colors.accentSoft, color: colors.accent, fontSize: 8,
    horizontal: 'center', italic: true
  });
}

function KCDUI_buildClientInformation_(sheet) {
  KCDUI_sectionCard_(sheet, 'B5:O8', 'CLIENT PROFILE');
  const items = [
    ['B6:C6', 'B7:C8', 'クライアントID', 'K-0000'],
    ['D6:E6', 'D7:E8', '名前', '〇〇 〇〇'],
    ['F6:G6', 'F7:G8', 'LINE name', '—'],
    ['H6:I6', 'H7:I8', 'プラン名', '—'],
    ['J6:K6', 'J7:K8', '開始日', '—'],
    ['L6:M6', 'L7:M8', '終了予定日', '—'],
    ['N6:O6', 'N7:O8', '経過日', '○日']
  ];
  items.forEach(function(item) { KCDUI_metric_(sheet, item[0], item[1], item[2], item[3], 11); });
}

function KCDUI_buildGoal_(sheet) {
  KCDUI_sectionCard_(sheet, 'B10:F20', '🎯  目標');
  KCDUI_mergeAndStyle_(sheet, 'B12:F13', 'なりたい姿', {
    background: KCDUI_CONFIG_.COLORS.card, color: KCDUI_CONFIG_.COLORS.muted,
    fontSize: 9, bold: true, horizontal: 'left'
  });
  KCDUI_mergeAndStyle_(sheet, 'B14:F15', '好きな服を自信を持って着られる身体になる', {
    background: KCDUI_CONFIG_.COLORS.cardSoft, color: KCDUI_CONFIG_.COLORS.ink,
    fontSize: 11, bold: true, horizontal: 'left', wrap: true
  });
  KCDUI_mergeAndStyle_(sheet, 'B16:F16', '在りたい姿', {
    background: KCDUI_CONFIG_.COLORS.card, color: KCDUI_CONFIG_.COLORS.muted,
    fontSize: 9, bold: true, horizontal: 'left'
  });
  KCDUI_mergeAndStyle_(sheet, 'B17:F18', '健康的に、自分らしく整った毎日を過ごす', {
    background: KCDUI_CONFIG_.COLORS.cardSoft, color: KCDUI_CONFIG_.COLORS.ink,
    fontSize: 10, horizontal: 'left', wrap: true
  });
  KCDUI_mergeAndStyle_(sheet, 'B19:C19', '目標体重', {
    background: KCDUI_CONFIG_.COLORS.blush, color: KCDUI_CONFIG_.COLORS.muted,
    fontSize: 9, bold: true, horizontal: 'center'
  });
  KCDUI_mergeAndStyle_(sheet, 'D19:F20', '— kg', {
    background: KCDUI_CONFIG_.COLORS.blush, color: KCDUI_CONFIG_.COLORS.ink,
    fontSize: 20, bold: true, horizontal: 'center'
  });
}

function KCDUI_buildCurrentPosition_(sheet) {
  KCDUI_sectionCard_(sheet, 'G10:K20', '📍  現在地');
  [
    ['G12:H12', 'G13:H14', '年齢', '— 歳', 14],
    ['I12:J12', 'I13:J14', '身長', '— cm', 14],
    ['K12:K12', 'K13:K14', '現在体重', '— kg', 15],
    ['G15:H15', 'G16:H17', '現在BMI', '—', 16],
    ['I15:J15', 'I16:J17', 'BMI判定', '—', 11],
    ['K15:K15', 'K16:K17', '代謝', '—', 15],
    ['G18:K18', 'G19:K20', '代謝評価', '—', 11]
  ].forEach(function(item) { KCDUI_metric_(sheet, item[0], item[1], item[2], item[3], item[4]); });
}

function KCDUI_buildCarbohydrateGoal_(sheet) {
  KCDUI_sectionCard_(sheet, 'L10:O20', '🍚  糖質目標');
  KCDUI_mergeAndStyle_(sheet, 'L12:M12', '目標糖質', {
    background: KCDUI_CONFIG_.COLORS.cardSoft, color: KCDUI_CONFIG_.COLORS.muted,
    fontSize: 8, bold: true, horizontal: 'center'
  });
  KCDUI_mergeAndStyle_(sheet, 'N12:O12', '250g', {
    background: KCDUI_CONFIG_.COLORS.card, color: KCDUI_CONFIG_.COLORS.ink,
    fontSize: 13, bold: true, horizontal: 'center'
  });
  KCDUI_mergeAndStyle_(sheet, 'L13:M13', '期間', {
    background: KCDUI_CONFIG_.COLORS.cardSoft, color: KCDUI_CONFIG_.COLORS.muted,
    fontSize: 8, bold: true, horizontal: 'center'
  });
  KCDUI_mergeAndStyle_(sheet, 'N13:O13', '28日', {
    background: KCDUI_CONFIG_.COLORS.card, color: KCDUI_CONFIG_.COLORS.ink,
    fontSize: 11, bold: true, horizontal: 'center'
  });
  KCDUI_mergeAndStyle_(sheet, 'L18:O18', '現在 180g（サンプル）', {
    background: KCDUI_CONFIG_.COLORS.card, color: KCDUI_CONFIG_.COLORS.ink,
    fontSize: 11, bold: true, horizontal: 'center'
  });
  KCDUI_mergeAndStyle_(sheet, 'L19:O20', '最終目標糖質量  250g', {
    background: KCDUI_CONFIG_.COLORS.accentSoft, color: KCDUI_CONFIG_.COLORS.ink,
    fontSize: 11, bold: true, horizontal: 'center'
  });
}

function KCDUI_buildQuickStatus_(sheet) {
  KCDUI_sectionCard_(sheet, 'B22:O26', 'クイックステータス');
  KCDUI_statusBadge_(sheet, 'B24:D26', '⭐  自己評価\n↑ 向上しています', KCDUI_CONFIG_.COLORS.sage);
  KCDUI_statusBadge_(sheet, 'E24:G26', '👟  歩数\n目標に近づいています', KCDUI_CONFIG_.COLORS.blueGray);
  KCDUI_statusBadge_(sheet, 'H24:K26', '総合状態\n順調です！', KCDUI_CONFIG_.COLORS.accentSoft);
  KCDUI_statusBadge_(sheet, 'L24:O26', 'AIコメント\n全体的に良い傾向です', KCDUI_CONFIG_.COLORS.blush);
}

function KCDUI_buildTrendCards_(sheet) {
  KCDUI_sectionCard_(sheet, 'B28:I38', '📈  体重推移｜直近7日');
  KCDUI_mergeAndStyle_(sheet, 'B29:I29', '線の変化から、身体のリズムを確認', {
    background: KCDUI_CONFIG_.COLORS.card, color: KCDUI_CONFIG_.COLORS.muted,
    fontSize: 8, horizontal: 'left'
  });
  KCDUI_sectionCard_(sheet, 'J28:O38', '⭐  自己評価');
  KCDUI_metric_(sheet, 'J29:L29', 'J30:L31', '直近7日平均', '—', 15);
  KCDUI_metric_(sheet, 'M29:O29', 'M30:O31', '前月の平均', '—', 15);
}

function KCDUI_buildMonthlyAndSteps_(sheet) {
  KCDUI_sectionCard_(sheet, 'B40:H47', '1ヵ月の体重まとめ');
  [
    ['B42:C42', 'B43:C46', '平均', '52.4kg', 17],
    ['D42:E42', 'D43:E46', '最大', '53.8kg', 17],
    ['F42:H42', 'F43:H46', '最小', '50.9kg', 17]
  ].forEach(function(item) { KCDUI_metric_(sheet, item[0], item[1], item[2], item[3], item[4]); });
  KCDUI_sectionCard_(sheet, 'I40:O47', '👟  歩数');
  KCDUI_mergeAndStyle_(sheet, 'I41:O41', '個人目標ライン：8,000歩（サンプル）', {
    background: KCDUI_CONFIG_.COLORS.card, color: KCDUI_CONFIG_.COLORS.muted,
    fontSize: 8, horizontal: 'left'
  });
  KCDUI_metric_(sheet, 'I42:J42', 'I43:J44', '最新', '— 歩', 12);
  KCDUI_metric_(sheet, 'K42:L42', 'K43:L44', '直近7日平均', '— 歩', 12);
  KCDUI_metric_(sheet, 'M42:O42', 'M43:O44', '前月平均', '— 歩', 12);
}

function KCDUI_buildAiAnalysis_(sheet) {
  KCDUI_sectionCard_(sheet, 'B49:O55', '🤖  最新AI分析');
  KCDUI_metric_(sheet, 'B50:C50', 'B51:C52', '現在の状態', '順調です', 11);
  KCDUI_metric_(sheet, 'D50:F50', 'D51:F52', '主な変化', '良い傾向が続いています', 10);
  KCDUI_metric_(sheet, 'G50:I50', 'G51:I52', '注意すべきポイント', '—', 10);
  KCDUI_metric_(sheet, 'J50:L50', 'J51:L52', '次のサポート方針', '継続を支援します', 10);
  KCDUI_metric_(sheet, 'M50:N50', 'M51:N52', '分析日', '—', 10);
  KCDUI_mergeAndStyle_(sheet, 'O51:O52', 'GOOD', {
    background: KCDUI_CONFIG_.COLORS.sage, color: KCDUI_CONFIG_.COLORS.ink,
    fontSize: 9, bold: true, horizontal: 'center', wrap: true
  });
  KCDUI_mergeAndStyle_(sheet, 'B54:L55',
    'AIによる最新の分析サマリーを、短く読みやすく表示します。', {
      background: KCDUI_CONFIG_.COLORS.blueGray, color: KCDUI_CONFIG_.COLORS.ink,
      fontSize: 10, horizontal: 'left', wrap: true
    });
  KCDUI_button_(sheet, 'M54:O55', '過去の分析を一覧で見る  →');
}

function KCDUI_buildDataEvaluation_(sheet) {
  KCDUI_sectionCard_(sheet, 'B57:E62', '📋  各種データ・評価');
  KCDUI_button_(sheet, 'B59:E59', '初回ヒアリング  →');
  KCDUI_button_(sheet, 'B60:C61', '代謝スコア');
  KCDUI_button_(sheet, 'D60:E61', '部位測定');
  KCDUI_button_(sheet, 'B62:C62', '血液検査');
  KCDUI_button_(sheet, 'D62:E62', 'Daily Work');
}

function KCDUI_buildSupportAndForms_(sheet) {
  KCDUI_sectionCard_(sheet, 'F57:H62', '🎥  サポート');
  KCDUI_button_(sheet, 'F59:H60', '次回セッション\n—');
  KCDUI_button_(sheet, 'F61:H62', 'アーカイブ動画一覧  →');
  KCDUI_sectionCard_(sheet, 'I57:L62', '各種フォーム');
  KCDUI_button_(sheet, 'I59:J60', '毎日ワーク  ↗');
  KCDUI_button_(sheet, 'K59:L60', '代謝スコア  ↗');
  KCDUI_button_(sheet, 'I61:J62', '部位測定  ↗');
  KCDUI_button_(sheet, 'K61:L62', '姿勢写真  ↗');
  KCDUI_sectionCard_(sheet, 'M57:O62', '📝  メモ');
  KCDUI_mergeAndStyle_(sheet, 'M59:O62', 'サポートメモを表示', {
    background: KCDUI_CONFIG_.COLORS.cardSoft, color: KCDUI_CONFIG_.COLORS.muted,
    fontSize: 9, horizontal: 'left', wrap: true
  });
}

function KCDUI_sectionCard_(sheet, rangeA1, title) {
  const range = sheet.getRange(rangeA1);
  range.setBackground(KCDUI_CONFIG_.COLORS.card)
    .setBorder(true, true, true, true, false, false,
      KCDUI_CONFIG_.COLORS.line, SpreadsheetApp.BorderStyle.SOLID);
  const titleRange = sheet.getRange(range.getRow(), range.getColumn(), 1, range.getNumColumns());
  titleRange.merge().setValue(title).setFontSize(13).setFontWeight('bold')
    .setFontColor(KCDUI_CONFIG_.COLORS.ink).setHorizontalAlignment('left');
}

function KCDUI_metric_(sheet, labelRange, valueRange, label, value, fontSize) {
  KCDUI_mergeAndStyle_(sheet, labelRange, label, {
    background: KCDUI_CONFIG_.COLORS.cardSoft, color: KCDUI_CONFIG_.COLORS.muted,
    fontSize: 9, bold: true, horizontal: 'center', border: false
  });
  KCDUI_mergeAndStyle_(sheet, valueRange, value, {
    background: KCDUI_CONFIG_.COLORS.card, color: KCDUI_CONFIG_.COLORS.ink,
    fontSize: fontSize, bold: true, horizontal: 'center', wrap: true, border: false
  });
}

function KCDUI_button_(sheet, rangeA1, label) {
  KCDUI_mergeAndStyle_(sheet, rangeA1, label, {
    background: KCDUI_CONFIG_.COLORS.sage, color: KCDUI_CONFIG_.COLORS.ink,
    fontSize: 10, bold: true, horizontal: 'center', wrap: true
  });
}

function KCDUI_statusBadge_(sheet, rangeA1, label, background) {
  KCDUI_mergeAndStyle_(sheet, rangeA1, label, {
    background: background, color: KCDUI_CONFIG_.COLORS.ink,
    fontSize: 10, bold: true, horizontal: 'left', wrap: true
  });
}

function KCDUI_mergeAndStyle_(sheet, rangeA1, value, style) {
  const range = sheet.getRange(rangeA1);
  range.merge().setValue(value).setBackground(style.background)
    .setFontColor(style.color).setFontSize(style.fontSize)
    .setFontWeight(style.bold ? 'bold' : 'normal')
    .setFontStyle(style.italic ? 'italic' : 'normal')
    .setHorizontalAlignment(style.horizontal || 'center')
    .setVerticalAlignment('middle').setWrap(Boolean(style.wrap));
  if (style.border === false) {
    range.setBorder(false, false, false, false, false, false);
  } else {
    range.setBorder(true, true, true, true, false, false,
      KCDUI_CONFIG_.COLORS.line, SpreadsheetApp.BorderStyle.SOLID);
  }
}

function KCDUI_writeChartSampleData_(sheet) {
  const values = [
    ['体重日', '体重kg', '自己評価日', '自己評価', '歩数日', '歩数', '個人目標', '糖質', '量'],
    ['1日', 62.8, '1日', 0.72, '1日', 6200, 8000, '現在', 180],
    ['2日', 62.5, '2日', 0.76, '2日', 7100, 8000, '残り', 70],
    ['3日', 62.6, '3日', 0.74, '3日', 6800, 8000, '', ''],
    ['4日', 62.2, '4日', 0.80, '4日', 8200, 8000, '', ''],
    ['5日', 62.1, '5日', 0.78, '5日', 7600, 8000, '', ''],
    ['6日', 61.9, '6日', 0.84, '6日', 8900, 8000, '', ''],
    ['7日', 61.8, '7日', 0.86, '7日', 8400, 8000, '', '']
  ];
  sheet.getRange(KCDUI_CONFIG_.HELPER_RANGE).setValues(values);
  sheet.hideColumns(17, 9);
}

function KCDUI_insertCharts_(sheet) {
  const colors = KCDUI_CONFIG_.COLORS;
  const weightChart = sheet.newChart().asLineChart().addRange(sheet.getRange('Q1:R8'))
    .setNumHeaders(1)
    .setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH)
    .setPosition(30, 2, 4, 2).setOption('width', 610).setOption('height', 190)
    .setOption('legend', { position: 'none' }).setOption('backgroundColor', colors.card)
    .setOption('colors', [colors.accent]).setOption('pointSize', 6)
    .setOption('curveType', 'function').setOption('title', '')
    .setOption('chartArea', { left: 44, top: 12, width: '86%', height: '72%' })
    .setOption('vAxis', { title: 'kg', gridlines: { color: '#EEEAE6' } }).build();
  const selfChart = sheet.newChart().asLineChart().addRange(sheet.getRange('S1:T8'))
    .setNumHeaders(1)
    .setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH)
    .setPosition(32, 10, 4, 2).setOption('width', 440).setOption('height', 145)
    .setOption('legend', { position: 'none' }).setOption('backgroundColor', colors.card)
    .setOption('colors', ['#9BAF9B']).setOption('pointSize', 5)
    .setOption('title', '').setOption('chartArea', { left: 38, top: 8, width: '86%', height: '72%' })
    .setOption('vAxis', { minValue: 0, maxValue: 1, format: '0%',
      gridlines: { color: '#EEF1EE' } }).build();
  const stepsChart = sheet.newChart().asLineChart().addRange(sheet.getRange('U1:W8'))
    .setNumHeaders(1)
    .setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH)
    .setPosition(44, 9, 4, 2).setOption('width', 530).setOption('height', 105)
    .setOption('backgroundColor', colors.card).setOption('colors', ['#B99C83', '#9BAF9B'])
    .setOption('pointSize', 3).setOption('title', '').setOption('legend', { position: 'none' })
    .setOption('chartArea', { left: 45, top: 5, width: '86%', height: '72%' })
    .setOption('vAxis', { title: '歩', gridlines: { color: '#EEF1EE' } }).build();
  const carbohydrateChart = sheet.newChart().asPieChart().addRange(sheet.getRange('X1:Y3'))
    .setNumHeaders(1)
    .setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH)
    .setPosition(14, 12, 8, 2).setOption('width', 300).setOption('height', 125)
    .setOption('pieHole', 0.68).setOption('legend', { position: 'none' })
    .setOption('backgroundColor', colors.card).setOption('colors', [colors.accent, colors.cardSoft])
    .setOption('title', '').setOption('pieSliceText', 'none')
    .setOption('chartArea', { left: 25, top: 4, width: '82%', height: '88%' }).build();
  [weightChart, selfChart, stepsChart, carbohydrateChart].forEach(function(chart) {
    sheet.insertChart(chart);
  });
}

function KCDUI_verifyBuild_(sheet) {
  if (sheet.getName() !== KCDUI_CONFIG_.DASHBOARD_SHEET_NAME) {
    throw KCDUI_error_('DASHBOARD_BUILD_TARGET_MISMATCH');
  }
  if (sheet.getRange('B1').getDisplayValue() !== 'KUROKO' ||
      sheet.getRange('B5').getDisplayValue() !== 'CLIENT PROFILE' ||
      sheet.getRange('B49').getDisplayValue() !== '🤖  最新AI分析' ||
      sheet.getRange('M57').getDisplayValue() !== '📝  メモ' ||
      sheet.getRange(KCDUI_CONFIG_.MANAGEMENT.versionCell).getDisplayValue() !== 'VERSION_2') {
    throw KCDUI_error_('DASHBOARD_BUILD_CONTENT_VERIFY_FAILED');
  }
  if (sheet.getCharts().length !== 4) throw KCDUI_error_('DASHBOARD_CHART_VERIFY_FAILED');
}

function KCDUI_error_(code) {
  const error = new Error('KCDUI_READ_ONLY_DIAGNOSTIC_ERROR');
  error.code = code;
  return error;
}

function KCDUI_errorCode_(error) {
  return error && error.code ? String(error.code) : 'KCDUI_UNKNOWN_ERROR';
}
