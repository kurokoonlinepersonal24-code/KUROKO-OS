/**
 * KUROKO OS 血液検査 AI考察（BTORAI63）。
 * 61番の既存インストール型編集トリガーから「分析完了」時だけ呼ばれる。
 */

const BTORAI63_CONFIG_ = Object.freeze({
  ANALYSIS_SHEET_NAME: '血液検査分析',
  ANALYSIS_STATUS_RANGE: 'F4:F5',
  ANALYSIS_STATUS_CELL: 'F4',
  ANALYSIS_COMPLETE: '分析完了',
  AI_STATUS_RANGE: 'N4:N5',
  AI_STATUS_CELL: 'N4',
  AI_STATUS_RUNNING: 'AI考察',
  AI_STATUS_DRAFT: '下書き',
  AI_STATUS_CONFIRMED: '確認済',
  AI_STATUS_ERROR: 'エラー',
  SEX_CELL: 'M2',
  ITEM_MASTER_SHEET: '項目マスター',
  VIEWPOINT_SHEET: '見方のポイント',
  VIEWPOINT_RANGE: 'B3:D11',
  LOCK_WAIT_MS: 30000,
  OUTPUTS: Object.freeze([
    Object.freeze({ key: 'liverBiliary', range: 'J9:N9', max: 70 }),
    Object.freeze({ key: 'proteinNutrition', range: 'J10:N10', max: 70 }),
    Object.freeze({ key: 'lipidEnergy', range: 'J11:N11', max: 70 }),
    Object.freeze({ key: 'glucoseControl', range: 'J12:N12', max: 70 }),
    Object.freeze({ key: 'inflammation', range: 'J13:N13', max: 70 }),
    Object.freeze({ key: 'ironAnemia', range: 'J14:N14', max: 70 }),
    Object.freeze({ key: 'thyroidMetabolism', range: 'J15:N15', max: 70 }),
    Object.freeze({ key: 'overallAssessment', range: 'J16:K18', max: 100 }),
    Object.freeze({ key: 'confirmationItems', range: 'M16:N18', max: 100 })
  ]),
  AREAS: Object.freeze([
    Object.freeze({ key: 'liverBiliary', label: '肝機能・肝胆道',
      codes: Object.freeze(['AST', 'ALT', 'GGT', 'ALP', 'CHE']) }),
    Object.freeze({ key: 'proteinNutrition', label: 'タンパク質・栄養状態',
      codes: Object.freeze(['TP', 'ALB', 'BUN', 'CK', 'CRE']) }),
    Object.freeze({ key: 'lipidEnergy', label: '脂質・エネルギー状態',
      codes: Object.freeze(['TCHO', 'HDL', 'LDL', 'TG', 'UA']) }),
    Object.freeze({ key: 'glucoseControl', label: '血糖コントロール',
      codes: Object.freeze(['GLU', 'HBA1C', 'GA']) }),
    Object.freeze({ key: 'inflammation', label: '炎症',
      codes: Object.freeze(['CRP', 'WBC', 'NEUT', 'FERRITIN']) }),
    Object.freeze({ key: 'ironAnemia', label: '鉄・貧血',
      codes: Object.freeze([
        'HGB', 'HCT', 'MCV', 'MCH', 'MCHC', 'FERRITIN', 'TIBC', 'TSAT'
      ]) }),
    Object.freeze({ key: 'thyroidMetabolism', label: '甲状腺・代謝',
      codes: Object.freeze(['TSH', 'FT3', 'FT4']) })
  ]),
  CONFIRMATION_CATEGORIES: Object.freeze([
    '血球', '赤血球・鉄', 'タンパク・肝腎', '脂質', '消化・炎症',
    'ミネラル', '血糖', '甲状腺', '女性ホルモン'
  ])
});

function BTORAI63_isAnalysisCompleteEdit_(e) {
  if (!e || !e.range || !e.source) return false;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== BTORAI63_CONFIG_.ANALYSIS_SHEET_NAME) return false;
  const target = sheet.getRange(BTORAI63_CONFIG_.ANALYSIS_STATUS_RANGE);
  const overlaps = e.range.getRow() <= target.getLastRow() &&
    e.range.getLastRow() >= target.getRow() &&
    e.range.getColumn() <= target.getLastColumn() &&
    e.range.getLastColumn() >= target.getColumn();
  if (!overlaps || String(e.value || '') !==
      BTORAI63_CONFIG_.ANALYSIS_COMPLETE) return false;
  if (String(sheet.getRange(BTORAI63_CONFIG_.ANALYSIS_STATUS_CELL)
    .getDisplayValue() || '') !== BTORAI63_CONFIG_.ANALYSIS_COMPLETE) {
    return false;
  }
  const aiStatus = String(sheet.getRange(BTORAI63_CONFIG_.AI_STATUS_CELL)
    .getDisplayValue() || '');
  return [
    BTORAI63_CONFIG_.AI_STATUS_RUNNING,
    BTORAI63_CONFIG_.AI_STATUS_DRAFT,
    BTORAI63_CONFIG_.AI_STATUS_CONFIRMED
  ].indexOf(aiStatus) === -1;
}

function BTORAI63_handleAnalysisCompletedEdit_(e) {
  const result = BTORAI63_createResult_();
  const lock = LockService.getScriptLock();
  let analysisSheet = null;
  try {
    result.triggerMatched = true;
    result.lockAcquired = lock.tryLock(BTORAI63_CONFIG_.LOCK_WAIT_MS);
    if (!result.lockAcquired) throw BTORAI63_error_('BTORAI63_LOCK_UNAVAILABLE');
    BTORAI63_requireHelpers_();

    result.failureStage = 'EVENT_SOURCE';
    if (!e || !e.source || !e.range) {
      throw BTORAI63_error_('BTORAI63_EVENT_INVALID');
    }
    const eventSpreadsheet = e.source;
    result.eventSourceResolved = true;
    analysisSheet = BTORPROD_requireUniqueSheet_(
      eventSpreadsheet, BTORAI63_CONFIG_.ANALYSIS_SHEET_NAME,
      'BTORAI63_ANALYSIS_SHEET_NOT_UNIQUE');

    result.failureStage = 'TARGET_VERIFY';
    const clientId = BTORREANALYSIS_readEventClientId_(eventSpreadsheet);
    const client = BTORPROD_resolveClient_(clientId);
    result.clientResolved = true;
    if (String(client.supportDailyId) !== String(eventSpreadsheet.getId())) {
      throw BTORAI63_error_('BTORAI63_EVENT_SOURCE_MISMATCH');
    }
    BTORPROD_verifySupportDailyIdentity_(eventSpreadsheet, clientId);
    BTORAI63_requireAnalysisStatus_(analysisSheet);
    const targets = BTORAI63_preflightTargets_(analysisSheet);
    result.targetVerified = true;

    result.failureStage = 'SOURCE_READ';
    const input = BTORAI63_buildAnalysisInput_(analysisSheet);
    result.sourceItemCount = input.sourceItemCount;
    result.measuredItemCount = input.measuredItemCount;
    result.fixedCodeMatchedCount = input.fixedCodeMatchedCount;

    result.failureStage = 'STATUS_AI';
    BTORAI63_setAiStatus_(analysisSheet, BTORAI63_CONFIG_.AI_STATUS_RUNNING);

    result.failureStage = 'OPENAI';
    const request = BTORAI63_buildRequest_(input);
    result.openAiAttempted = true;
    const apiResult = BTOROCR_callOpenAi_(
      request, BTOROCR_getApiKey_());
    result.openAiSucceeded = true;

    result.failureStage = 'OUTPUT_VALIDATE';
    const parsed = BTOROCR_parseResponse_(apiResult.response);
    const output = BTORAI63_validateOutput_(parsed, input);
    result.outputValidated = true;

    result.failureStage = 'WRITE';
    result.writeAttempted = true;
    BTORAI63_CONFIG_.OUTPUTS.forEach(function(contract) {
      targets[contract.key].setValue(output[contract.key]);
    });
    SpreadsheetApp.flush();
    result.writtenFieldCount = BTORAI63_CONFIG_.OUTPUTS.length;

    result.failureStage = 'VERIFY';
    result.verificationPassed = BTORAI63_CONFIG_.OUTPUTS.every(
      function(contract) {
        return String(targets[contract.key].getDisplayValue() || '') ===
          output[contract.key];
      });
    if (!result.verificationPassed) {
      throw BTORAI63_error_('BTORAI63_WRITE_VERIFY_FAILED');
    }

    result.failureStage = 'STATUS_DRAFT';
    BTORAI63_setAiStatus_(analysisSheet, BTORAI63_CONFIG_.AI_STATUS_DRAFT);
    result.statusUpdated = true;
    result.status = 'APPLIED';
    result.failureStage = 'COMPLETED';
  } catch (error) {
    BTORAI63_addReason_(result, BTORAI63_errorCode_(error));
    result.status = 'BLOCKING';
    if (analysisSheet) {
      try {
        BTORAI63_setAiStatus_(analysisSheet, BTORAI63_CONFIG_.AI_STATUS_ERROR);
        result.errorStatusUpdated = true;
      } catch (statusError) {
        result.errorStatusUpdated = false;
        BTORAI63_addReason_(result, 'BTORAI63_ERROR_STATUS_UPDATE_FAILED');
      }
    }
  } finally {
    if (result.lockAcquired) lock.releaseLock();
    BTORAI63_logSafe_(result);
  }
  return result;
}

function BTORAI63_buildAnalysisInput_(analysisSheet) {
  const common = BTORPROD_openJudgmentSpreadsheet_();
  const easy = BTORPROD_requireUniqueSheet_(
    common, BTORPROD_CONFIG_.SOURCE_SHEET_NAME,
    'BTORAI63_EASY_INPUT_SHEET_NOT_UNIQUE');
  const itemMaster = BTORPROD_requireUniqueSheet_(
    common, BTORAI63_CONFIG_.ITEM_MASTER_SHEET,
    'BTORAI63_ITEM_MASTER_SHEET_NOT_UNIQUE');
  const viewpoint = common.getSheetByName(BTORAI63_CONFIG_.VIEWPOINT_SHEET);
  if (!viewpoint) {
    throw BTORAI63_error_('BTORAI63_VIEWPOINT_SHEET_NOT_FOUND');
  }
  const source = BTORPROD_readSource_(easy);
  const destination = BTORPROD_readDestination_(analysisSheet, source);
  if (source.rows.length !== BTORPROD_CONFIG_.EXPECTED_ITEM_COUNT ||
      destination.matchedRows.length !== BTORPROD_CONFIG_.EXPECTED_ITEM_COUNT) {
    throw BTORAI63_error_('BTORAI63_ITEM_MAPPING_INVALID');
  }

  const analysisValues = analysisSheet.getRange(
    BTORPROD_CONFIG_.DESTINATION_SCAN_START_ROW, 2,
    BTORPROD_CONFIG_.DESTINATION_SCAN_END_ROW -
      BTORPROD_CONFIG_.DESTINATION_SCAN_START_ROW + 1, 6).getDisplayValues();
  const easyValues = easy.getRange(1, 1, easy.getLastRow(), 11)
    .getDisplayValues();
  const masterValues = itemMaster.getRange(
    1, 1, itemMaster.getLastRow(), Math.max(13, itemMaster.getLastColumn()))
    .getDisplayValues();
  const fixedCodes = BTORAI63_fixedCodes_();
  const codeRows = BTORAI63_uniqueCodeColumnRows_(easyValues, 10, 10,
    fixedCodes,
    'BTORAI63_EASY_CODE_MAPPING_INVALID');
  const masterCodeRows = BTORAI63_uniqueCodeRows_(masterValues, null,
    fixedCodes, 'BTORAI63_MASTER_CODE_MAPPING_INVALID');

  const recordsByCode = {};
  destination.matchedRows.forEach(function(match) {
    const sourceRow = match.source.sourceRow;
    const easyRow = easyValues[sourceRow - 1] || [];
    const code = BTORAI63_code_(easyRow[10]);
    if (!Object.prototype.hasOwnProperty.call(codeRows, code)) return;
    const destinationIndex = match.destination.destinationRow -
      BTORPROD_CONFIG_.DESTINATION_SCAN_START_ROW;
    const daily = analysisValues[destinationIndex] || [];
    const masterRow = masterValues[masterCodeRows[code]] || [];
    recordsByCode[code] = {
      code: code,
      itemName: BTORAI63_text_(daily[0]),
      value: BTORAI63_text_(daily[1]),
      unit: BTORAI63_text_(daily[2]),
      lower: BTORAI63_text_(daily[3]),
      upper: BTORAI63_text_(daily[4]),
      evaluation: BTORAI63_text_(daily[5]),
      highGuide: BTORAI63_text_(easyRow[7]),
      lowGuide: BTORAI63_text_(easyRow[8]),
      confirmationPoint: BTORAI63_text_(easyRow[9]),
      indicator: BTORAI63_text_(masterRow[9]),
      masterHigh: BTORAI63_text_(masterRow[10]),
      masterLow: BTORAI63_text_(masterRow[11]),
      supplement: BTORAI63_text_(masterRow[12])
    };
  });
  if (Object.keys(recordsByCode).length !== fixedCodes.length) {
    throw BTORAI63_error_('BTORAI63_FIXED_CODE_JOIN_INVALID');
  }

  const areas = BTORAI63_CONFIG_.AREAS.map(function(area) {
    const items = area.codes.map(function(code) {
      return recordsByCode[code];
    }).filter(function(record) {
      return record && (record.value !== '' || record.evaluation !== '');
    });
    return { key: area.key, label: area.label, items: items };
  });
  const categories = BTORAI63_buildCategoryReferences_(
    easyValues, masterValues);
  return {
    sourceItemCount: source.rows.length,
    measuredItemCount: Object.keys(recordsByCode).filter(function(code) {
      return recordsByCode[code].value !== '' ||
        recordsByCode[code].evaluation !== '';
    }).length,
    fixedCodeMatchedCount: Object.keys(recordsByCode).length,
    sex: BTORAI63_text_(analysisSheet.getRange(
      BTORAI63_CONFIG_.SEX_CELL).getDisplayValue()),
    viewpoints: viewpoint.getRange(BTORAI63_CONFIG_.VIEWPOINT_RANGE)
      .getDisplayValues(),
    areas: areas,
    categories: categories
  };
}

function BTORAI63_uniqueCodeRows_(values, expectedStartRow, fixedCodes,
  errorCode) {
  const wanted = {};
  fixedCodes.forEach(function(code) { wanted[code] = []; });
  values.forEach(function(row, index) {
    if (expectedStartRow !== null && index + 1 < expectedStartRow) return;
    const found = {};
    row.slice(0, expectedStartRow === null ? 9 : 11)
      .forEach(function(value) {
        const code = BTORAI63_code_(value);
        if (Object.prototype.hasOwnProperty.call(wanted, code)) {
          found[code] = true;
        }
      });
    Object.keys(found).forEach(function(code) { wanted[code].push(index); });
  });
  const result = {};
  fixedCodes.forEach(function(code) {
    const rows = wanted[code].filter(function(row, position, all) {
      return all.indexOf(row) === position;
    });
    if (rows.length !== 1) throw BTORAI63_error_(errorCode);
    result[code] = rows[0];
  });
  return result;
}

function BTORAI63_uniqueCodeColumnRows_(values, expectedStartRow,
  codeColumnIndex, fixedCodes, errorCode) {
  const wanted = {};
  fixedCodes.forEach(function(code) { wanted[code] = []; });
  values.forEach(function(row, index) {
    if (index + 1 < expectedStartRow) return;
    const code = BTORAI63_code_(row[codeColumnIndex]);
    if (Object.prototype.hasOwnProperty.call(wanted, code)) {
      wanted[code].push(index);
    }
  });
  const result = {};
  fixedCodes.forEach(function(code) {
    if (wanted[code].length !== 1) throw BTORAI63_error_(errorCode);
    result[code] = wanted[code][0];
  });
  return result;
}

function BTORAI63_buildCategoryReferences_(easyValues, masterValues) {
  return BTORAI63_CONFIG_.CONFIRMATION_CATEGORIES.map(function(category) {
    const easyRows = BTORAI63_rowsWithExactValue_(easyValues, 0, category);
    const masterRows = BTORAI63_rowsWithExactValue_(masterValues, 0, category);
    if (!easyRows.length || !masterRows.length) {
      throw BTORAI63_error_('BTORAI63_CATEGORY_REFERENCE_INVALID');
    }
    return {
      category: category,
      easyConfirmations: easyRows.map(function(rowIndex) {
        return BTORAI63_text_(easyValues[rowIndex][9]);
      }).filter(function(value) { return value !== ''; }),
      masterSupplements: masterRows.map(function(rowIndex) {
        return BTORAI63_text_(masterValues[rowIndex][12]);
      }).filter(function(value) { return value !== ''; })
    };
  });
}

function BTORAI63_rowsWithExactValue_(values, columnIndex, expected) {
  const normalized = BTORAI63_text_(expected);
  const rows = [];
  values.forEach(function(row, index) {
    if (BTORAI63_text_(row[columnIndex]) === normalized) rows.push(index);
  });
  return rows;
}

function BTORAI63_fixedCodes_() {
  const seen = {};
  BTORAI63_CONFIG_.AREAS.forEach(function(area) {
    area.codes.forEach(function(code) { seen[code] = true; });
  });
  return Object.keys(seen);
}

function BTORAI63_buildRequest_(input) {
  return {
    model: BTOROCR_CONFIG_.MODEL,
    store: false,
    max_output_tokens: BTOROCR_CONFIG_.MAX_OUTPUT_TOKENS,
    input: [{
      role: 'user',
      content: [{ type: 'input_text', text: BTORAI63_prompt_(input) }]
    }],
    text: {
      format: {
        type: 'json_schema', name: 'blood_test_ai_analysis_v1',
        strict: true, schema: BTORAI63_outputSchema_()
      }
    }
  };
}

function BTORAI63_prompt_(input) {
  return [
    'あなたは健康支援スタッフ向けの血液検査考察補助です。',
    '診断・治療判断・断定はせず、今回結果に直接関係する内容だけを書いてください。',
    '7領域は各1文、スタッフ向け、原則50文字以内・最大70文字です。',
    '検査数値は本文へ書かず、必要なら検査項目名を使用してください。',
    '測定済み項目が0件の領域は「—」にしてください。',
    'overallAssessmentは全体傾向と優先確認事項を簡潔に最大100文字でまとめ、全領域が「—」なら「—」にしてください。',
    'confirmationItemsは今回結果から本人へ確認すべき質問だけを最大100文字でまとめ、不要なら「—」にしてください。',
    '女性の場合のみ、必要に応じて月経周期・月経不順・出血に関する確認を含めてください。男性には含めないでください。',
    '性別が空欄または想定外なら性別を前提とする質問を避けてください。',
    'Markdown、コードフェンス、不要な見出しは使わないでください。',
    '参照データ:',
    JSON.stringify(input)
  ].join('\n');
}

function BTORAI63_outputSchema_() {
  const properties = {};
  const required = [];
  BTORAI63_CONFIG_.OUTPUTS.forEach(function(contract) {
    properties[contract.key] = {
      type: 'string', minLength: 1, maxLength: contract.max
    };
    required.push(contract.key);
  });
  return {
    type: 'object', additionalProperties: false,
    properties: properties, required: required
  };
}

function BTORAI63_validateOutput_(output, input) {
  if (!output || typeof output !== 'object' || Array.isArray(output)) {
    throw BTORAI63_error_('BTORAI63_OUTPUT_INVALID');
  }
  const expected = BTORAI63_CONFIG_.OUTPUTS.map(function(item) {
    return item.key;
  }).sort();
  const actual = Object.keys(output).sort();
  if (JSON.stringify(expected) !== JSON.stringify(actual)) {
    throw BTORAI63_error_('BTORAI63_OUTPUT_FIELDS_INVALID');
  }
  const normalized = {};
  BTORAI63_CONFIG_.OUTPUTS.forEach(function(contract) {
    if (typeof output[contract.key] !== 'string') {
      throw BTORAI63_error_('BTORAI63_OUTPUT_FIELD_TYPE_INVALID');
    }
    const value = output[contract.key].trim();
    if (!value || value.length > contract.max || /```|\r|\n/.test(value) ||
        /^\s*#{1,6}\s/.test(value)) {
      throw BTORAI63_error_('BTORAI63_OUTPUT_FIELD_CONTENT_INVALID');
    }
    normalized[contract.key] = value;
  });
  input.areas.forEach(function(area) {
    if (!area.items.length && normalized[area.key] !== '—') {
      throw BTORAI63_error_('BTORAI63_EMPTY_AREA_NOT_DASH');
    }
  });
  const measuredAreaCount = input.areas.filter(function(area) {
    return area.items.length > 0;
  }).length;
  if (!measuredAreaCount && normalized.overallAssessment !== '—') {
    throw BTORAI63_error_('BTORAI63_EMPTY_OVERALL_NOT_DASH');
  }
  return normalized;
}

function BTORAI63_preflightTargets_(sheet) {
  BTORAI63_requireMergedRange_(sheet, BTORAI63_CONFIG_.AI_STATUS_RANGE);
  const targets = {};
  BTORAI63_CONFIG_.OUTPUTS.forEach(function(contract) {
    targets[contract.key] = BTORAI63_requireMergedRange_(
      sheet, contract.range);
  });
  return targets;
}

function BTORAI63_requireMergedRange_(sheet, a1) {
  const range = sheet.getRange(a1);
  const merged = range.getMergedRanges();
  if (merged.length !== 1 || merged[0].getA1Notation() !== a1) {
    throw BTORAI63_error_('BTORAI63_MERGED_RANGE_CONTRACT_INVALID');
  }
  const cell = range.getCell(1, 1);
  if (!cell.canEdit() || BTORAI63_text_(cell.getFormula())) {
    throw BTORAI63_error_('BTORAI63_OUTPUT_CELL_NOT_WRITABLE');
  }
  return cell;
}

function BTORAI63_requireAnalysisStatus_(sheet) {
  BTORREANALYSIS_requireStatusAnchor_(sheet);
  if (String(sheet.getRange(BTORAI63_CONFIG_.ANALYSIS_STATUS_CELL)
    .getDisplayValue() || '') !== BTORAI63_CONFIG_.ANALYSIS_COMPLETE) {
    throw BTORAI63_error_('BTORAI63_ANALYSIS_STATUS_MISMATCH');
  }
}

function BTORAI63_setAiStatus_(sheet, value) {
  const cell = BTORAI63_requireMergedRange_(
    sheet, BTORAI63_CONFIG_.AI_STATUS_RANGE);
  cell.setValue(value);
  SpreadsheetApp.flush();
  if (String(cell.getDisplayValue() || '') !== value) {
    throw BTORAI63_error_('BTORAI63_AI_STATUS_VERIFY_FAILED');
  }
}

function BTORAI63_code_(value) {
  return BTORAI63_text_(value).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function BTORAI63_text_(value) {
  return String(value == null ? '' : value).normalize('NFC').trim();
}

function BTORAI63_requireHelpers_() {
  if (typeof BTORREANALYSIS_readEventClientId_ !== 'function' ||
      typeof BTORREANALYSIS_requireStatusAnchor_ !== 'function' ||
      typeof BTORPROD_resolveClient_ !== 'function' ||
      typeof BTORPROD_verifySupportDailyIdentity_ !== 'function' ||
      typeof BTORPROD_requireUniqueSheet_ !== 'function' ||
      typeof BTORPROD_openJudgmentSpreadsheet_ !== 'function' ||
      typeof BTORPROD_readSource_ !== 'function' ||
      typeof BTORPROD_readDestination_ !== 'function' ||
      typeof BTOROCR_getApiKey_ !== 'function' ||
      typeof BTOROCR_callOpenAi_ !== 'function' ||
      typeof BTOROCR_parseResponse_ !== 'function' ||
      typeof BTORPROD_CONFIG_ === 'undefined' ||
      typeof BTOROCR_CONFIG_ === 'undefined') {
    throw BTORAI63_error_('BTORAI63_HELPER_UNAVAILABLE');
  }
}

function BTORAI63_createResult_() {
  return {
    status: 'CHECKING', lockAcquired: false, eventSourceResolved: false,
    clientResolved: false, targetVerified: false, triggerMatched: false,
    sourceItemCount: 0, measuredItemCount: 0, fixedCodeMatchedCount: 0,
    openAiAttempted: false, openAiSucceeded: false,
    outputValidated: false, writeAttempted: false, writtenFieldCount: 0,
    verificationPassed: false, statusUpdated: false,
    errorStatusUpdated: false, failureStage: '', blockingReasonCodes: []
  };
}

function BTORAI63_error_(code) {
  const error = new Error(code);
  error.btorAi63Code = code;
  return error;
}

function BTORAI63_errorCode_(error) {
  const code = String(error &&
    (error.btorAi63Code || error.code || error.message) || '');
  if (/^BTORAI63_[A-Z0-9_]+$/.test(code)) return code;
  if (/^BTORPROD_[A-Z0-9_]+$/.test(code)) return code;
  if (/^BTOROCR_[A-Z0-9_]+$/.test(code)) return code;
  return 'BTORAI63_UNEXPECTED_ERROR';
}

function BTORAI63_addReason_(result, code) {
  if (result.blockingReasonCodes.indexOf(code) === -1) {
    result.blockingReasonCodes.push(code);
  }
}

function BTORAI63_logSafe_(result) {
  console.log('BTORAI63_SUMMARY ' + JSON.stringify(result));
}
