/**
 * KUROKO OS | Blood test production OCR input runner (BTORINPUT60).
 *
 * Latest Form response image -> existing OpenAI full-image OCR ->
 * validated rawLabel/value pairs -> OCR貼り付け A/B.
 * C-column conversion formulas and all downstream sheets are read-only here.
 */

const BTORINPUT60_CONFIG_ = Object.freeze({
  OCR_SHEET_NAME: 'OCR貼り付け',
  OCR_START_ROW: 10,
  OCR_END_ROW: 200,
  MAX_PAIR_COUNT: 191,
  LOCK_WAIT_MS: 30000
});

/**
 * Refreshes the production judgment spreadsheet OCR input from the latest Form
 * image. This function intentionally does not call the production transfer.
 * @return {Object} safe execution summary
 */
function BTORPROD_refreshLatestBloodTestOcrInput() {
  const result = BTORINPUT60_createResult_();
  const lock = LockService.getScriptLock();
  let snapshot = null;
  let writeStarted = false;

  try {
    result.lockAcquired = lock.tryLock(BTORINPUT60_CONFIG_.LOCK_WAIT_MS);
    if (!result.lockAcquired) {
      throw BTORINPUT60_error_('BTORINPUT60_LOCK_UNAVAILABLE');
    }
    result.failureStage = 'SOURCE_HELPERS';
    BTORINPUT60_requireHelpers_();

    result.failureStage = 'SOURCE_RESOLVE';
    const source = BTORINPUT60_getLatestFormImage_();
    result.latestFormResolved = true;
    result.imageResolved = true;

    result.failureStage = 'OPENAI_REQUEST';
    // Freshness metadata stays in memory only. Both values and image bytes were
    // obtained from this exact FormResponse inside the same locked execution.
    const freshness = {
      responseId: source.responseId,
      clientId: source.clientId
    };
    if (!freshness.clientId) {
      throw BTORINPUT60_error_('BTORINPUT60_FRESHNESS_CONTEXT_INVALID');
    }

    const apiKey = BTOROCR_getApiKey_();
    const openAiRequest = BTOROCR_buildRequest_(source.mimeType, source.bytes);
    result.failureStage = 'OPENAI_RESPONSE';
    const openAiResult = BTOROCR_callOpenAi_(openAiRequest, apiKey);
    result.failureStage = 'OPENAI_PARSE';
    const parsed = BTOROCR_parseResponse_(openAiResult.response);
    result.failureStage = 'OPENAI_VALIDATE';
    const compatible = BTOROCR_validateAndNormalize_(parsed);
    const pairs = compatible.items.map(function(item) {
      return { rawLabel: item.rawLabel, value: item.value };
    });
    result.extractedPairCount = pairs.length;
    BTORINPUT60_validatePairs_(pairs);

    result.failureStage = 'OCR_SNAPSHOT';
    const spreadsheet = SpreadsheetApp.openById(
      BLDJDG_CONFIG_.DIAGNOSTIC_TARGET_SPREADSHEET_ID
    );
    const sheet = BTORINPUT60_requireUniqueSheet_(
      spreadsheet, BTORINPUT60_CONFIG_.OCR_SHEET_NAME
    );
    const rowCount = BTORINPUT60_CONFIG_.OCR_END_ROW -
      BTORINPUT60_CONFIG_.OCR_START_ROW + 1;
    const inputRange = sheet.getRange(
      BTORINPUT60_CONFIG_.OCR_START_ROW, 1, rowCount, 2
    );
    const formulaRange = sheet.getRange(
      BTORINPUT60_CONFIG_.OCR_START_ROW, 3, rowCount, 1
    );
    BTORINPUT60_preflightWriteRange_(inputRange, formulaRange);

    snapshot = {
      inputRange: inputRange,
      values: inputRange.getValues(),
      formulaRange: formulaRange,
      formulas: formulaRange.getFormulas()
    };
    const expected = BTORINPUT60_buildOutputMatrix_(pairs, rowCount);

    writeStarted = true;
    result.writeAttempted = true;
    result.failureStage = 'OCR_CLEAR';
    inputRange.clearContent();
    result.ocrInputCleared = true;
    result.failureStage = 'OCR_WRITE';
    inputRange.setValues(expected);
    result.failureStage = 'OCR_FLUSH';
    SpreadsheetApp.flush();

    result.failureStage = 'OCR_VERIFY';
    if (!BTORINPUT60_matrixEqual_(inputRange.getValues(), expected) ||
        !BTORINPUT60_matrixEqual_(
          formulaRange.getFormulas(), snapshot.formulas)) {
      throw BTORINPUT60_error_('BTORINPUT60_POST_WRITE_VERIFICATION_FAILED');
    }
    result.writtenPairCount = pairs.length;
    result.verificationPassed = true;
    result.rollbackStatus = 'NOT_REQUIRED';
    result.status = 'APPLIED';
    result.failureStage = 'COMPLETED';
  } catch (error) {
    result.blockingReasonCodes.push(BTORINPUT60_errorCode_(error));
    if (writeStarted && snapshot) {
      try {
        snapshot.inputRange.setValues(snapshot.values);
        SpreadsheetApp.flush();
        if (!BTORINPUT60_matrixEqual_(
          snapshot.inputRange.getValues(), snapshot.values) ||
            !BTORINPUT60_matrixEqual_(
              snapshot.formulaRange.getFormulas(), snapshot.formulas)) {
          throw BTORINPUT60_error_('BTORINPUT60_ROLLBACK_VERIFY_FAILED');
        }
        result.rollbackStatus = 'ROLLED_BACK';
      } catch (rollbackError) {
        result.rollbackStatus = 'ROLLBACK_FAILED';
        result.status = 'PARTIAL_ERROR';
        result.blockingReasonCodes.push('BTORINPUT60_ROLLBACK_FAILED');
      }
    }
    if (result.status !== 'PARTIAL_ERROR') result.status = 'BLOCKING';
  } finally {
    if (result.lockAcquired) lock.releaseLock();
    BTORINPUT60_logResult_(result);
  }
  return result;
}

function BTORINPUT60_getLatestFormImage_() {
  const form = BTORFORM41_openTargetForm_();
  if (BTORINPUT60_text_(form.getTitle()) !==
      BTORINPUT60_text_(BTORFORM41_CONFIG_.EXPECTED_FORM_NAME)) {
    throw BTORINPUT60_error_('BTORINPUT60_FORM_NAME_MISMATCH');
  }
  const latest = BTORFORM41_latestResponse_(form.getResponses());
  if (!latest) throw BTORINPUT60_error_('BTORINPUT60_RESPONSE_NOT_FOUND');
  const answerMap = BTORFORM41_buildSafeAnswerMap_(latest);
  const clientAnswer = BTORFORM41_getAnswer_(
    answerMap, BTORFORM41_CONFIG_.QUESTION_TITLES.CLIENT_ID
  );
  const uploadAnswer = BTORFORM41_getAnswer_(
    answerMap, BTORFORM41_CONFIG_.QUESTION_TITLES.FILE_UPLOAD
  );
  const clientId = clientAnswer && BTORFORM41_hasValue_(clientAnswer.response) ?
    String(clientAnswer.response).trim() : '';
  if (!clientId) throw BTORINPUT60_error_('BTORINPUT60_CLIENT_ID_MISSING');
  if (!uploadAnswer || uploadAnswer.itemType !== 'FILE_UPLOAD' ||
      !Array.isArray(uploadAnswer.response)) {
    throw BTORINPUT60_error_('BTORINPUT60_FILE_UPLOAD_INVALID');
  }
  const fileIds = uploadAnswer.response.filter(function(value) {
    return String(value || '').trim() !== '';
  });
  if (fileIds.length !== 1) {
    throw BTORINPUT60_error_('BTORINPUT60_IMAGE_COUNT_NOT_ONE');
  }
  let file;
  let bytes;
  let mimeType;
  try {
    file = DriveApp.getFileById(String(fileIds[0]));
    mimeType = String(file.getMimeType() || '').toLowerCase();
    if (BTOROCR_CONFIG_.ALLOWED_MIME_TYPES.indexOf(mimeType) === -1) {
      throw BTORINPUT60_error_('BTORINPUT60_IMAGE_MIME_UNSUPPORTED');
    }
    bytes = file.getBlob().getBytes();
  } catch (error) {
    if (error && error.btorInput60Code) throw error;
    throw BTORINPUT60_error_('BTORINPUT60_IMAGE_READ_FAILED');
  }
  if (!Array.isArray(bytes) || !bytes.length ||
      bytes.length > BTOROCR_CONFIG_.MAX_IMAGE_BYTES) {
    throw BTORINPUT60_error_('BTORINPUT60_IMAGE_BYTES_INVALID');
  }
  let responseId = null;
  try { responseId = latest.getId() || null; } catch (ignored) {}
  return {
    bytes: bytes,
    mimeType: mimeType,
    clientId: clientId,
    responseId: responseId
  };
}

function BTORINPUT60_validatePairs_(pairs) {
  if (!pairs.length) throw BTORINPUT60_error_('BTORINPUT60_PAIR_NOT_FOUND');
  if (pairs.length > BTORINPUT60_CONFIG_.MAX_PAIR_COUNT) {
    throw BTORINPUT60_error_('BTORINPUT60_PAIR_COUNT_EXCEEDED');
  }
  const seen = {};
  pairs.forEach(function(pair) {
    const key = BTORINPUT60_text_(pair.rawLabel);
    if (!key || pair.value === null || pair.value === undefined ||
        !String(pair.value).trim()) {
      throw BTORINPUT60_error_('BTORINPUT60_PAIR_EMPTY');
    }
    if (seen[key]) throw BTORINPUT60_error_('BTORINPUT60_PAIR_DUPLICATE');
    seen[key] = true;
  });
}

function BTORINPUT60_preflightWriteRange_(inputRange, formulaRange) {
  if (!inputRange.canEdit()) {
    throw BTORINPUT60_error_('BTORINPUT60_OCR_INPUT_NOT_EDITABLE');
  }
  if (inputRange.getMergedRanges().length) {
    throw BTORINPUT60_error_('BTORINPUT60_OCR_INPUT_MERGED');
  }
  const formulas = inputRange.getFormulas();
  if (formulas.some(function(row) { return row.some(Boolean); })) {
    throw BTORINPUT60_error_('BTORINPUT60_OCR_INPUT_HAS_FORMULA');
  }
  const cFormulas = formulaRange.getFormulas();
  if (cFormulas.length !== BTORINPUT60_CONFIG_.MAX_PAIR_COUNT ||
      cFormulas.some(function(row) { return !String(row[0] || '').trim(); })) {
    throw BTORINPUT60_error_('BTORINPUT60_CONVERSION_FORMULA_INVALID');
  }
}

function BTORINPUT60_buildOutputMatrix_(pairs, rowCount) {
  const matrix = [];
  for (let index = 0; index < rowCount; index += 1) {
    matrix.push(index < pairs.length ?
      [pairs[index].rawLabel, pairs[index].value] : ['', '']);
  }
  return matrix;
}

function BTORINPUT60_requireUniqueSheet_(spreadsheet, name) {
  const matches = spreadsheet.getSheets().filter(function(sheet) {
    return sheet.getName() === name;
  });
  if (matches.length !== 1) {
    throw BTORINPUT60_error_('BTORINPUT60_OCR_SHEET_NOT_UNIQUE');
  }
  return matches[0];
}

function BTORINPUT60_requireHelpers_() {
  if (typeof BTORFORM41_openTargetForm_ !== 'function' ||
      typeof BTORFORM41_latestResponse_ !== 'function' ||
      typeof BTORFORM41_buildSafeAnswerMap_ !== 'function' ||
      typeof BTORFORM41_getAnswer_ !== 'function' ||
      typeof BTORFORM41_hasValue_ !== 'function' ||
      typeof BTOROCR_getApiKey_ !== 'function' ||
      typeof BTOROCR_buildRequest_ !== 'function' ||
      typeof BTOROCR_callOpenAi_ !== 'function' ||
      typeof BTOROCR_parseResponse_ !== 'function' ||
      typeof BTOROCR_validateAndNormalize_ !== 'function') {
    throw BTORINPUT60_error_('BTORINPUT60_REQUIRED_HELPER_MISSING');
  }
  if (typeof BTORFORM41_CONFIG_ === 'undefined' ||
      typeof BTOROCR_CONFIG_ === 'undefined' ||
      typeof BLDJDG_CONFIG_ === 'undefined') {
    throw BTORINPUT60_error_('BTORINPUT60_REQUIRED_CONFIG_MISSING');
  }
}

function BTORINPUT60_createResult_() {
  return {
    status: 'CHECKING',
    lockAcquired: false,
    latestFormResolved: false,
    imageResolved: false,
    extractedPairCount: 0,
    ocrInputCleared: false,
    writeAttempted: false,
    writtenPairCount: 0,
    verificationPassed: false,
    rollbackStatus: 'NOT_NEEDED',
    failureStage: null,
    blockingReasonCodes: []
  };
}

function BTORINPUT60_logResult_(result) {
  console.log('BTORINPUT60_SUMMARY ' + JSON.stringify({
    status: result.status,
    lockAcquired: result.lockAcquired,
    latestFormResolved: result.latestFormResolved,
    imageResolved: result.imageResolved,
    extractedPairCount: result.extractedPairCount,
    ocrInputCleared: result.ocrInputCleared,
    writeAttempted: result.writeAttempted,
    writtenPairCount: result.writtenPairCount,
    verificationPassed: result.verificationPassed,
    rollbackStatus: result.rollbackStatus,
    failureStage: result.failureStage,
    blockingReasonCodes: result.blockingReasonCodes
  }));
}

function BTORINPUT60_matrixEqual_(left, right) {
  return Array.isArray(left) && Array.isArray(right) &&
    left.length === right.length && left.every(function(row, rowIndex) {
      return Array.isArray(row) && Array.isArray(right[rowIndex]) &&
        row.length === right[rowIndex].length && row.every(function(value, index) {
          return String(value == null ? '' : value) ===
            String(right[rowIndex][index] == null ? '' : right[rowIndex][index]);
        });
    });
}

function BTORINPUT60_text_(value) {
  const text = String(value == null ? '' : value);
  return (typeof text.normalize === 'function' ? text.normalize('NFC') : text)
    .replace(/[\s\u3000]+/g, '').replace(/[（]/g, '(').replace(/[）]/g, ')');
}

function BTORINPUT60_error_(code) {
  const error = new Error(code);
  error.btorInput60Code = code;
  return error;
}

function BTORINPUT60_errorCode_(error) {
  return error && error.btorInput60Code ?
    error.btorInput60Code : 'BTORINPUT60_UNEXPECTED_ERROR';
}
