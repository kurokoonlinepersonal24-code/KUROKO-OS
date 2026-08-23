/**
 * KUROKO OS 血液検査フォーム送信 自動連携（BTORAUTO62）。
 *
 * 同一FormResponseのClient ID・画像を固定してOpenAI OCRを行い、
 * 共通判定を経由して同じClient IDの日報へ転送する。
 * 42・59・60番の既存内部処理を再利用し、各手動Runnerは変更しない。
 */

const BTORAUTO62_CONFIG_ = Object.freeze({
  HANDLER_FUNCTION: 'BTORAUTO62_handleBloodTestFormSubmit',
  LOCK_WAIT_MS: 30000,
  ANALYSIS_SHEET_NAME: '血液検査分析',
  PHOTO_RANGE: 'I22:N59',
  PHOTO_ANCHOR_CELL: 'H22',
  PHOTO_ALT_TITLE: 'KUROKO_BLOOD_TEST_FORM_IMAGE',
  PHOTO_PENDING_ALT_TITLE: 'KUROKO_BLOOD_TEST_FORM_IMAGE_PENDING',
  MAX_DISPLAY_IMAGE_BYTES: 2000000,
  MAX_DISPLAY_IMAGE_DIMENSION: 800,
  DISPLAY_MIME_TYPES: Object.freeze([
    'image/jpeg', 'image/png', 'image/gif'
  ]),
  STATUS_ERROR: 'エラー',
  DONE_PROPERTY_PREFIX: 'BTORAUTO62_DONE_'
});

/**
 * 血液検査Form用インストール型送信トリガーの入口。
 * @param {GoogleAppsScript.Events.FormsOnFormSubmit} e Form送信イベント
 * @return {Object} 個人情報を含まない安全サマリー
 */
function BTORAUTO62_handleBloodTestFormSubmit(e) {
  const result = BTORAUTO62_createResult_();
  const lock = LockService.getScriptLock();
  let commonSnapshot = null;
  let destinationSnapshot = null;
  let commonWriteStarted = false;
  let destinationWriteStarted = false;
  let destinationSheet = null;
  let pendingImage = null;
  let donePropertyKey = '';
  let donePropertyWritten = false;

  try {
    result.lockAcquired = lock.tryLock(BTORAUTO62_CONFIG_.LOCK_WAIT_MS);
    if (!result.lockAcquired) {
      throw BTORAUTO62_error_('BTORAUTO62_LOCK_UNAVAILABLE');
    }
    BTORAUTO62_requireHelpers_();

    result.failureStage = 'EVENT_SOURCE';
    const source = BTORAUTO62_buildEventSource_(e);
    result.eventSourceResolved = true;
    result.displayBlobResolved = Boolean(source.displayBlob);
    result.displayBlobSize = source.displayBlobSize;
    result.displayBlobMimeSupported = source.displayBlobMimeSupported;
    donePropertyKey = BTORAUTO62_donePropertyKey_(source.responseId);
    if (PropertiesService.getScriptProperties().getProperty(donePropertyKey)) {
      result.status = 'ALREADY_PROCESSED';
      result.duplicateSkipped = true;
      result.failureStage = 'COMPLETED';
      return result;
    }

    result.failureStage = 'TARGET_RESOLVE';
    const client = BTORPROD_resolveClient_(source.clientId);
    const supportSpreadsheet = SpreadsheetApp.openById(client.supportDailyId);
    BTORPROD_verifySupportDailyIdentity_(supportSpreadsheet, source.clientId);
    result.targetVerified = true;
    destinationSheet = BTORPROD_requireUniqueSheet_(
      supportSpreadsheet, BTORAUTO62_CONFIG_.ANALYSIS_SHEET_NAME,
      'BTORAUTO62_ANALYSIS_SHEET_NOT_UNIQUE');
    const photoPreflight = BTORAUTO62_preflightPhotoArea_(destinationSheet);
    result.photoAreaMerged = photoPreflight.merged;

    result.failureStage = 'OPENAI';
    const request = BTOROCR_buildRequest_(source.mimeType, source.bytes);
    const openAiResult = BTOROCR_callOpenAi_(request, BTOROCR_getApiKey_());
    const parsed = BTOROCR_parseResponse_(openAiResult.response);
    const compatible = BTOROCR_validateAndNormalize_(parsed);
    const pairs = compatible.items.map(function(item) {
      return { rawLabel: item.rawLabel, value: item.value };
    });
    BTORINPUT60_validatePairs_(pairs);
    result.extractedPairCount = pairs.length;

    result.failureStage = 'COMMON_INPUT';
    const commonSpreadsheet = BTORPROD_openJudgmentSpreadsheet_();
    const ocrSheet = BTORPROD_requireUniqueSheet_(
      commonSpreadsheet, BTORINPUT60_CONFIG_.OCR_SHEET_NAME,
      'BTORAUTO62_OCR_SHEET_NOT_UNIQUE');
    const rowCount = BTORINPUT60_CONFIG_.OCR_END_ROW -
      BTORINPUT60_CONFIG_.OCR_START_ROW + 1;
    const inputRange = ocrSheet.getRange(
      BTORINPUT60_CONFIG_.OCR_START_ROW, 1, rowCount, 2);
    const formulaRange = ocrSheet.getRange(
      BTORINPUT60_CONFIG_.OCR_START_ROW, 3, rowCount, 1);
    BTORINPUT60_preflightWriteRange_(inputRange, formulaRange);
    commonSnapshot = {
      inputRange: inputRange,
      values: inputRange.getValues(),
      formulaRange: formulaRange,
      formulas: formulaRange.getFormulas()
    };
    const expectedOcrValues = BTORINPUT60_buildOutputMatrix_(pairs, rowCount);
    commonWriteStarted = true;
    inputRange.clearContent();
    inputRange.setValues(expectedOcrValues);
    SpreadsheetApp.flush();
    if (!BTORINPUT60_matrixEqual_(inputRange.getValues(), expectedOcrValues) ||
        !BTORINPUT60_matrixEqual_(
          formulaRange.getFormulas(), commonSnapshot.formulas)) {
      throw BTORAUTO62_error_('BTORAUTO62_OCR_VERIFY_FAILED');
    }
    result.ocrInputUpdated = true;

    result.failureStage = 'DESTINATION_TRANSFER';
    const easyInputSheet = BTORPROD_requireUniqueSheet_(
      commonSpreadsheet, BTORPROD_CONFIG_.SOURCE_SHEET_NAME,
      'BTORAUTO62_SOURCE_SHEET_NOT_UNIQUE');
    const calculatedSource = BTORPROD_readSource_(easyInputSheet);
    const destination = BTORPROD_readDestination_(
      destinationSheet, calculatedSource);
    result.sourceItemCount = calculatedSource.rows.length;
    result.matchedItemCount = destination.matchedRows.length;
    BTORPROD_preflight_(calculatedSource, destination, destinationSheet);
    result.preflightPassed = true;
    destinationSnapshot = BTORPROD_snapshot_(destinationSheet, destination);
    destinationWriteStarted = true;
    BTORPROD_writeTransfer_(destinationSheet, calculatedSource, destination);
    SpreadsheetApp.flush();
    const verification = BTORPROD_verifyTransfer_(
      destinationSheet, calculatedSource, destination, destinationSnapshot);
    result.valueVerificationPassed = verification.valuesMatched &&
      verification.keysUnchanged && verification.nonTargetsUnchanged;
    result.colorVerificationPassed = verification.colorsMatched;
    if (!result.valueVerificationPassed || !result.colorVerificationPassed) {
      throw BTORAUTO62_error_('BTORAUTO62_TRANSFER_VERIFY_FAILED');
    }

    result.failureStage = 'PHOTO_INSERT';
    result.pixelResizeAttempted = true;
    const resizedDisplay = BTORAUTO62_fetchResizedDisplayJpeg_(
      source.imageFileId);
    result.resizedImageWidth = resizedDisplay.width;
    result.resizedImageHeight = resizedDisplay.height;
    result.resizedImageSize = resizedDisplay.size;
    result.pixelResizeSucceeded = true;
    source.displayBlob = resizedDisplay.blob;
    source.displayBlobSize = resizedDisplay.size;
    pendingImage = BTORAUTO62_insertPendingImage_(
      destinationSheet, source, photoPreflight, result);
    result.resizedImageInsertSucceeded = result.insertSucceeded;
    result.photoPlaced = true;

    SpreadsheetApp.flush();
    const pendingPersisted = BTORAUTO62_readPersistedImages_(
      supportSpreadsheet.getId(),
      BTORAUTO62_CONFIG_.PHOTO_PENDING_ALT_TITLE);
    if (pendingPersisted.images.length !== 1) {
      throw BTORAUTO62_error_('BTORAUTO62_PHOTO_PENDING_VERIFY_FAILED');
    }
    result.failureStage = 'PHOTO_REPLACE';

    // 既存自動画像は最大1件に制限済み。新画像の生成・数値転送・F4更新・
    // 処理済み記録がすべて成功した後にだけ、最後の副作用として置換する。
    result.failureStage = 'PHOTO_REPLACE';
    pendingImage.setAltTextTitle(BTORAUTO62_CONFIG_.PHOTO_ALT_TITLE);
    SpreadsheetApp.flush();
    const beforeReplacement = BTORAUTO62_readPersistedImages_(
      supportSpreadsheet.getId(), BTORAUTO62_CONFIG_.PHOTO_ALT_TITLE);
    if (beforeReplacement.images.length !==
        photoPreflight.existingImages.length + 1) {
      throw BTORAUTO62_error_('BTORAUTO62_PHOTO_FINALIZE_VERIFY_FAILED');
    }

    result.failureStage = 'STATUS_UPDATE';
    BTORREANALYSIS_setStatus_(
      destinationSheet, BTORPROD_CONFIG_.STATUS_VALUE);
    result.statusUpdated = true;

    PropertiesService.getScriptProperties().setProperty(
      donePropertyKey, String(Date.now()));
    donePropertyWritten = true;
    result.processedRecorded = true;

    photoPreflight.existingImages.forEach(function(image) {
      if (image !== pendingImage) image.remove();
    });
    SpreadsheetApp.flush();
    const persisted = BTORAUTO62_readPersistedImages_(
      supportSpreadsheet.getId(), BTORAUTO62_CONFIG_.PHOTO_ALT_TITLE);
    BTORAUTO62_applyPersistedImageSummary_(result, persisted.images);
    if (!result.persistedImageVerified) {
      throw BTORAUTO62_error_('BTORAUTO62_PHOTO_PERSISTENCE_VERIFY_FAILED');
    }
    result.photoReplaced = true;

    result.transferredItemCount = calculatedSource.rows.length;
    result.rollbackStatus = 'NOT_REQUIRED';
    result.status = 'APPLIED';
    result.failureStage = 'COMPLETED';
    return result;
  } catch (error) {
    if (result.failureStage === 'PHOTO_INSERT' &&
        !result.sanitizedErrorMessage) {
      result.sanitizedErrorType = BTORAUTO62_sanitizeErrorType_(error);
      result.sanitizedErrorMessage = BTORAUTO62_sanitizeInsertError_(error);
      result.sanitizedErrorDetail = BTORAUTO62_sanitizeErrorDetail_(error);
    }
    BTORAUTO62_addReason_(result, BTORAUTO62_errorCode_(error));
    let rollbackFailed = false;
    if (donePropertyWritten && donePropertyKey) {
      try {
        PropertiesService.getScriptProperties().deleteProperty(donePropertyKey);
        donePropertyWritten = false;
        result.processedRecorded = false;
      } catch (propertyRollbackError) {
        rollbackFailed = true;
        BTORAUTO62_addReason_(result, 'BTORAUTO62_PROPERTY_ROLLBACK_FAILED');
      }
    }
    if (pendingImage) {
      try { pendingImage.remove(); } catch (imageRollbackError) {
        rollbackFailed = true;
        BTORAUTO62_addReason_(result, 'BTORAUTO62_IMAGE_ROLLBACK_FAILED');
      }
    }
    if (destinationWriteStarted && destinationSnapshot) {
      try { BTORPROD_rollback_(destinationSnapshot); }
      catch (destinationRollbackError) {
        rollbackFailed = true;
        BTORAUTO62_addReason_(
          result, 'BTORAUTO62_DESTINATION_ROLLBACK_FAILED');
      }
    }
    if (commonWriteStarted && commonSnapshot) {
      try { BTORREANALYSIS_restoreCommonInput_(commonSnapshot); }
      catch (commonRollbackError) {
        rollbackFailed = true;
        BTORAUTO62_addReason_(result, 'BTORAUTO62_COMMON_ROLLBACK_FAILED');
      }
    }
    result.rollbackStatus = rollbackFailed ? 'FAILED' :
      (destinationWriteStarted || commonWriteStarted || pendingImage ?
        'ROLLED_BACK' : 'NOT_REQUIRED');
    result.status = rollbackFailed ? 'PARTIAL_ERROR' : 'BLOCKING';
    if (destinationSheet) {
      try {
        result.errorStatusUpdated =
          BTORAUTO62_setFinalErrorStatus_(destinationSheet);
        if (!result.errorStatusUpdated) {
          throw BTORAUTO62_error_('BTORAUTO62_ERROR_STATUS_VERIFY_FAILED');
        }
      } catch (statusError) {
        result.errorStatusUpdated = false;
        BTORAUTO62_addReason_(result, 'BTORAUTO62_ERROR_STATUS_FAILED');
      }
    }
    return result;
  } finally {
    if (result.lockAcquired) lock.releaseLock();
    BTORAUTO62_logSafe_(result);
  }
}

/** インストール型Form送信トリガーを重複なく1件保証する。 */
function BTORAUTO62_installBloodTestFormSubmitTrigger() {
  const result = {
    status: 'CHECKING', existingTriggerCount: 0,
    triggerCreated: false, blockingReasonCodes: []
  };
  try {
    const form = BTORFORM41_openTargetForm_();
    const matches = ScriptApp.getProjectTriggers().filter(function(trigger) {
      return trigger.getHandlerFunction() === BTORAUTO62_CONFIG_.HANDLER_FUNCTION &&
        trigger.getEventType() === ScriptApp.EventType.ON_FORM_SUBMIT &&
        String(trigger.getTriggerSourceId() || '') === String(form.getId());
    });
    result.existingTriggerCount = matches.length;
    if (matches.length > 1) {
      throw BTORAUTO62_error_('BTORAUTO62_TRIGGER_DUPLICATE');
    }
    if (!matches.length) {
      ScriptApp.newTrigger(BTORAUTO62_CONFIG_.HANDLER_FUNCTION)
        .forForm(form).onFormSubmit().create();
      result.triggerCreated = true;
    }
    result.status = result.triggerCreated ? 'CREATED' : 'ALREADY_EXISTS';
  } catch (error) {
    result.status = 'BLOCKING';
    result.blockingReasonCodes.push(BTORAUTO62_errorCode_(error));
  }
  console.log('BTORAUTO62_TRIGGER_SUMMARY ' + JSON.stringify(result));
  return result;
}

function BTORAUTO62_inspectImageSignature_(blob) {
  const bytes = blob.getBytes().map(function(value) {
    return (Number(value) + 256) % 256;
  });
  const contentType = String(blob.getContentType() || '').toLowerCase();
  let format = 'UNKNOWN';
  let expectedContentType = '';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 &&
      bytes[2] === 0xff) {
    format = 'JPEG';
    expectedContentType = 'image/jpeg';
  } else if (bytes.length >= 4 && bytes[0] === 0x89 &&
      bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    format = 'PNG';
    expectedContentType = 'image/png';
  } else if (bytes.length >= 4 && bytes[0] === 0x47 &&
      bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    format = 'GIF';
    expectedContentType = 'image/gif';
  }
  return {
    format: format,
    matchesContentType: Boolean(expectedContentType) &&
      contentType === expectedContentType
  };
}

function BTORAUTO62_fetchResizedDisplayJpeg_(fileId) {
  const safeFileId = String(fileId || '').trim();
  if (!safeFileId) {
    throw BTORAUTO62_error_('BTORAUTO62_DISPLAY_IMAGE_FILE_ID_MISSING');
  }
  const response = UrlFetchApp.fetch(
    'https://drive.google.com/thumbnail?id=' +
      encodeURIComponent(safeFileId) + '&sz=w800-h800',
    {
      method: 'get',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      followRedirects: true,
      muteHttpExceptions: true
    });
  if (response.getResponseCode() !== 200) {
    throw BTORAUTO62_error_('BTORAUTO62_RESIZED_IMAGE_FETCH_FAILED');
  }
  const blob = response.getBlob().setName('blood-test-display-800.jpg');
  const bytes = blob.getBytes();
  const signature = BTORAUTO62_inspectImageSignature_(blob);
  if (signature.format !== 'JPEG' || !signature.matchesContentType) {
    throw BTORAUTO62_error_('BTORAUTO62_RESIZED_IMAGE_FORMAT_INVALID');
  }
  const dimensions = BTORAUTO62_readJpegDimensions_(bytes);
  if (!dimensions || dimensions.width <= 0 || dimensions.height <= 0 ||
      dimensions.width > BTORAUTO62_CONFIG_.MAX_DISPLAY_IMAGE_DIMENSION ||
      dimensions.height > BTORAUTO62_CONFIG_.MAX_DISPLAY_IMAGE_DIMENSION) {
    throw BTORAUTO62_error_('BTORAUTO62_RESIZED_IMAGE_DIMENSIONS_INVALID');
  }
  if (!bytes.length ||
      bytes.length > BTORAUTO62_CONFIG_.MAX_DISPLAY_IMAGE_BYTES) {
    throw BTORAUTO62_error_('BTORAUTO62_RESIZED_IMAGE_TOO_LARGE');
  }
  return {
    blob: blob, size: bytes.length,
    width: dimensions.width, height: dimensions.height
  };
}

function BTORAUTO62_readJpegDimensions_(signedBytes) {
  const bytes = signedBytes.map(function(value) {
    return (Number(value) + 256) % 256;
  });
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return null;
  }
  let offset = 2;
  while (offset + 8 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.length) break;
    const marker = bytes[offset++];
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 ||
        (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 1 >= bytes.length) break;
    const length = (bytes[offset] << 8) + bytes[offset + 1];
    if (length < 2 || offset + length > bytes.length) break;
    const isStartOfFrame =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isStartOfFrame && length >= 7) {
      return {
        height: (bytes[offset + 3] << 8) + bytes[offset + 4],
        width: (bytes[offset + 5] << 8) + bytes[offset + 6]
      };
    }
    offset += length;
  }
  return null;
}

function BTORAUTO62_buildEventSource_(e) {
  if (!e || !e.response || !e.source) {
    throw BTORAUTO62_error_('BTORAUTO62_EVENT_INVALID');
  }
  if (BTORINPUT60_text_(e.source.getTitle()) !==
      BTORINPUT60_text_(BTORFORM41_CONFIG_.EXPECTED_FORM_NAME)) {
    throw BTORAUTO62_error_('BTORAUTO62_FORM_MISMATCH');
  }
  const response = e.response;
  const responseId = String(response.getId() || '').trim();
  if (!responseId) throw BTORAUTO62_error_('BTORAUTO62_RESPONSE_ID_MISSING');
  const answerMap = BTORFORM41_buildSafeAnswerMap_(response);
  const clientAnswer = BTORFORM41_getAnswer_(
    answerMap, BTORFORM41_CONFIG_.QUESTION_TITLES.CLIENT_ID);
  const uploadAnswer = BTORFORM41_getAnswer_(
    answerMap, BTORFORM41_CONFIG_.QUESTION_TITLES.FILE_UPLOAD);
  const clientId = clientAnswer && BTORFORM41_hasValue_(clientAnswer.response) ?
    String(clientAnswer.response).trim() : '';
  if (!clientId) throw BTORAUTO62_error_('BTORAUTO62_CLIENT_ID_MISSING');
  if (!uploadAnswer || uploadAnswer.itemType !== 'FILE_UPLOAD' ||
      !Array.isArray(uploadAnswer.response)) {
    throw BTORAUTO62_error_('BTORAUTO62_FILE_UPLOAD_INVALID');
  }
  const fileIds = uploadAnswer.response.filter(function(value) {
    return String(value || '').trim();
  });
  if (fileIds.length !== 1) {
    throw BTORAUTO62_error_('BTORAUTO62_IMAGE_COUNT_NOT_ONE');
  }
  let file;
  let bytes;
  let thumbnailBlob;
  try {
    file = DriveApp.getFileById(String(fileIds[0]));
    bytes = file.getBlob().getBytes();
    thumbnailBlob = file.getThumbnail();
  } catch (error) {
    throw BTORAUTO62_error_('BTORAUTO62_IMAGE_READ_FAILED');
  }
  const mimeType = String(file.getMimeType() || '').toLowerCase();
  if (BTOROCR_CONFIG_.ALLOWED_MIME_TYPES.indexOf(mimeType) === -1 ||
      !Array.isArray(bytes) || !bytes.length ||
      bytes.length > BTOROCR_CONFIG_.MAX_IMAGE_BYTES) {
    throw BTORAUTO62_error_('BTORAUTO62_IMAGE_INVALID');
  }
  // Sheets.insertImage(blob, ...) is limited to 2 MB. Keep the original bytes
  // for OpenAI OCR, but use Drive's lightweight thumbnail for display only.
  const display = BTORAUTO62_prepareDisplayBlob_(
    thumbnailBlob, bytes, mimeType);
  return {
    responseId: responseId, clientId: clientId,
    imageFileId: String(fileIds[0]),
    mimeType: mimeType, bytes: bytes, displayBlob: display.blob,
    displayBlobSize: display.size,
    displayBlobMimeSupported: display.mimeSupported
  };
}

function BTORAUTO62_prepareDisplayBlob_(thumbnailBlob, originalBytes,
  originalMimeType) {
  const candidates = [];
  if (thumbnailBlob) candidates.push(thumbnailBlob);
  if (originalBytes.length <= BTORAUTO62_CONFIG_.MAX_DISPLAY_IMAGE_BYTES) {
    candidates.push(Utilities.newBlob(
      originalBytes, originalMimeType, 'blood-test-display'));
  }
  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index];
    let candidateBytes;
    let contentType;
    try {
      candidateBytes = candidate.getBytes();
      contentType = String(candidate.getContentType() || '').toLowerCase();
    } catch (error) {
      continue;
    }
    if (contentType === 'image/jpg') contentType = 'image/jpeg';
    const mimeSupported =
      BTORAUTO62_CONFIG_.DISPLAY_MIME_TYPES.indexOf(contentType) !== -1;
    if (!candidateBytes.length ||
        candidateBytes.length > BTORAUTO62_CONFIG_.MAX_DISPLAY_IMAGE_BYTES ||
        !mimeSupported) {
      continue;
    }
    const extension = contentType === 'image/png' ? '.png' :
      (contentType === 'image/gif' ? '.gif' : '.jpg');
    return {
      blob: Utilities.newBlob(
        candidateBytes, contentType, 'blood-test-display' + extension),
      size: candidateBytes.length,
      mimeSupported: true
    };
  }
  throw BTORAUTO62_error_('BTORAUTO62_DISPLAY_IMAGE_INVALID');
}

function BTORAUTO62_preflightPhotoArea_(sheet) {
  const range = sheet.getRange(BTORAUTO62_CONFIG_.PHOTO_RANGE);
  const existingImages = sheet.getImages().filter(function(image) {
    return String(image.getAltTextTitle() || '') ===
      BTORAUTO62_CONFIG_.PHOTO_ALT_TITLE;
  });
  if (existingImages.length > 1) {
    throw BTORAUTO62_error_('BTORAUTO62_AUTO_IMAGE_DUPLICATE');
  }
  let width = 0;
  let height = 0;
  for (let column = range.getColumn();
      column <= range.getLastColumn(); column += 1) {
    width += sheet.getColumnWidth(column);
  }
  for (let row = range.getRow(); row <= range.getLastRow(); row += 1) {
    height += sheet.getRowHeight(row);
  }
  if (width <= 0 || height <= 0) {
    throw BTORAUTO62_error_('BTORAUTO62_PHOTO_AREA_INVALID');
  }
  return {
    range: range, width: width, height: height,
    merged: range.getMergedRanges().length > 0,
    targetStartXOffset: BTORAUTO62_targetStartXOffset_(sheet, range),
    existingImages: existingImages
  };
}

function BTORAUTO62_readPersistedImages_(spreadsheetId, altTitle) {
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const sheet = BTORPROD_requireUniqueSheet_(
    spreadsheet, BTORAUTO62_CONFIG_.ANALYSIS_SHEET_NAME,
    'BTORAUTO62_ANALYSIS_SHEET_NOT_UNIQUE');
  const images = sheet.getImages().filter(function(image) {
    return String(image.getAltTextTitle() || '') === String(altTitle || '');
  });
  return { spreadsheet: spreadsheet, sheet: sheet, images: images };
}

function BTORAUTO62_applyPersistedImageSummary_(result, images) {
  result.persistedImageCount = images.length;
  result.persistedImageVerified = false;
  if (images.length !== 1) return;
  const image = images[0];
  result.persistedImageAltTitle = String(image.getAltTextTitle() || '');
  result.persistedImageAnchor = String(
    image.getAnchorCell().getA1Notation() || '');
  result.persistedImageWidth = Number(image.getWidth()) || 0;
  result.persistedImageHeight = Number(image.getHeight()) || 0;
  result.persistedImageVerified =
    result.persistedImageAltTitle === BTORAUTO62_CONFIG_.PHOTO_ALT_TITLE &&
    result.persistedImageAnchor === BTORAUTO62_CONFIG_.PHOTO_ANCHOR_CELL &&
    result.persistedImageWidth > 0 && result.persistedImageHeight > 0;
}

function BTORAUTO62_targetStartXOffset_(sheet, targetRange) {
  const anchor = sheet.getRange(BTORAUTO62_CONFIG_.PHOTO_ANCHOR_CELL);
  if (anchor.getRow() !== targetRange.getRow() ||
      anchor.getColumn() >= targetRange.getColumn()) {
    throw BTORAUTO62_error_('BTORAUTO62_PHOTO_ANCHOR_POSITION_INVALID');
  }
  let offset = 0;
  for (let column = anchor.getColumn();
      column < targetRange.getColumn(); column += 1) {
    offset += sheet.getColumnWidth(column);
  }
  return offset;
}

function BTORAUTO62_insertPendingImage_(sheet, source, photoArea, result) {
  const anchor = sheet.getRange(BTORAUTO62_CONFIG_.PHOTO_ANCHOR_CELL);
  const anchorMerges = anchor.getMergedRanges();
  if (anchorMerges.length) {
    throw BTORAUTO62_error_('BTORAUTO62_PHOTO_ANCHOR_MERGED');
  }
  let image;
  try {
    const insertBytes = source.displayBlob.getBytes();
    const insertContentType = String(
      source.displayBlob.getContentType() || '').toLowerCase();
    result.insertBlobSize = insertBytes.length;
    result.insertBlobContentType = insertContentType;
    result.insertBlobSameAsResolved =
      result.insertBlobSize === source.displayBlobSize &&
      BTORAUTO62_CONFIG_.DISPLAY_MIME_TYPES.indexOf(insertContentType) !== -1;
    result.insertAttempted = true;
    result.photoInsertStage = 'INSERT_IMAGE';
    image = sheet.insertImage(
      source.displayBlob, anchor.getColumn(), anchor.getRow());
    result.insertSucceeded = true;
  } catch (error) {
    result.sanitizedErrorType =
      BTORAUTO62_sanitizeErrorType_(error);
    result.sanitizedErrorMessage =
      BTORAUTO62_sanitizeInsertError_(error);
    result.sanitizedErrorDetail =
      BTORAUTO62_sanitizeErrorDetail_(error);
    throw BTORAUTO62_error_('BTORAUTO62_DISPLAY_IMAGE_INSERT_FAILED');
  }
  result.photoInsertStage = 'ALT_TEXT';
  image.setAltTextTitle(BTORAUTO62_CONFIG_.PHOTO_PENDING_ALT_TITLE);
  const inherentWidth = Number(image.getInherentWidth()) || 0;
  const inherentHeight = Number(image.getInherentHeight()) || 0;
  if (inherentWidth <= 0 || inherentHeight <= 0) {
    image.remove();
    throw BTORAUTO62_error_('BTORAUTO62_IMAGE_DIMENSIONS_INVALID');
  }
  const scale = Math.min(
    photoArea.width / inherentWidth, photoArea.height / inherentHeight);
  const width = Math.max(1, Math.floor(inherentWidth * scale));
  const height = Math.max(1, Math.floor(inherentHeight * scale));
  result.photoInsertStage = 'RESIZE_AND_OFFSET';
  image.setWidth(width).setHeight(height)
    .setAnchorCellXOffset(photoArea.targetStartXOffset +
      Math.max(0, Math.floor((photoArea.width - width) / 2)))
    .setAnchorCellYOffset(
      Math.max(0, Math.floor((photoArea.height - height) / 2)));
  result.photoInsertStage = 'VERIFY_IMAGE';
  if (image.getWidth() !== width || image.getHeight() !== height ||
      image.getAltTextTitle() !== BTORAUTO62_CONFIG_.PHOTO_PENDING_ALT_TITLE) {
    image.remove();
    throw BTORAUTO62_error_('BTORAUTO62_IMAGE_VERIFY_FAILED');
  }
  return image;
}

function BTORAUTO62_setFinalErrorStatus_(sheet) {
  const statusCell = sheet.getRange(BTORPROD_CONFIG_.STATUS_CELL);
  if (!statusCell.canEdit() || BTORPROD_text_(statusCell.getFormula())) {
    throw BTORAUTO62_error_('BTORAUTO62_ERROR_STATUS_NOT_WRITABLE');
  }
  statusCell.setValue(BTORAUTO62_CONFIG_.STATUS_ERROR);
  SpreadsheetApp.flush();
  return String(statusCell.getDisplayValue() || '') ===
    BTORAUTO62_CONFIG_.STATUS_ERROR;
}

function BTORAUTO62_sanitizeErrorType_(error) {
  const name = String(error && error.name || 'Error');
  return /^(Error|Exception|TypeError)$/.test(name) ? name : 'Error';
}

function BTORAUTO62_sanitizeInsertError_(error) {
  const message = String(error && error.message || '').toLowerCase();
  if (/2\s*mb|too large|blob.{0,20}(large|limit)|maximum.{0,20}blob/.test(
    message)) {
    return 'BLOB_SIZE_REJECTED';
  }
  if (/format|unsupported|invalid image|decode|content.?type|mime/.test(message)) {
    return 'IMAGE_FORMAT_REJECTED';
  }
  if (/merge|merged/.test(message)) return 'MERGED_ANCHOR_REJECTED';
  if (/anchor|cell|range|row|column/.test(message)) {
    return 'ANCHOR_REJECTED';
  }
  if (/permission|access denied|authorization|not authorized/.test(message)) {
    return 'PERMISSION_REJECTED';
  }
  return 'OTHER_INSERT_ERROR';
}

function BTORAUTO62_sanitizeErrorDetail_(error) {
  let message = String(error && error.message || '');
  message = message
    .replace(/https?:\/\/\S+/gi, '[URL]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL]')
    .replace(/\b(?=[A-Za-z0-9_-]{30,}\b)(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[-_])[A-Za-z0-9_-]+\b/g,
      '[IDENTIFIER]')
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
  return message.slice(0, 240) || 'NO_MESSAGE';
}

function BTORAUTO62_donePropertyKey_(responseId) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, responseId, Utilities.Charset.UTF_8);
  const hex = digest.map(function(value) {
    return ('0' + ((value + 256) % 256).toString(16)).slice(-2);
  }).join('');
  return BTORAUTO62_CONFIG_.DONE_PROPERTY_PREFIX + hex;
}

function BTORAUTO62_requireHelpers_() {
  if (typeof BTORFORM41_buildSafeAnswerMap_ !== 'function' ||
      typeof BTORFORM41_getAnswer_ !== 'function' ||
      typeof BTORFORM41_hasValue_ !== 'function' ||
      typeof BTORFORM41_latestResponse_ !== 'function' ||
      typeof BTORFORM41_openTargetForm_ !== 'function' ||
      typeof BTOROCR_getApiKey_ !== 'function' ||
      typeof BTOROCR_buildRequest_ !== 'function' ||
      typeof BTOROCR_callOpenAi_ !== 'function' ||
      typeof BTOROCR_parseResponse_ !== 'function' ||
      typeof BTOROCR_validateAndNormalize_ !== 'function' ||
      typeof BTORINPUT60_validatePairs_ !== 'function' ||
      typeof BTORINPUT60_preflightWriteRange_ !== 'function' ||
      typeof BTORINPUT60_buildOutputMatrix_ !== 'function' ||
      typeof BTORINPUT60_matrixEqual_ !== 'function' ||
      typeof BTORPROD_resolveClient_ !== 'function' ||
      typeof BTORPROD_verifySupportDailyIdentity_ !== 'function' ||
      typeof BTORPROD_openJudgmentSpreadsheet_ !== 'function' ||
      typeof BTORPROD_requireUniqueSheet_ !== 'function' ||
      typeof BTORPROD_readSource_ !== 'function' ||
      typeof BTORPROD_readDestination_ !== 'function' ||
      typeof BTORPROD_preflight_ !== 'function' ||
      typeof BTORPROD_snapshot_ !== 'function' ||
      typeof BTORPROD_writeTransfer_ !== 'function' ||
      typeof BTORPROD_verifyTransfer_ !== 'function' ||
      typeof BTORPROD_rollback_ !== 'function' ||
      typeof BTORREANALYSIS_restoreCommonInput_ !== 'function' ||
      typeof BTORREANALYSIS_setStatus_ !== 'function') {
    throw BTORAUTO62_error_('BTORAUTO62_HELPER_UNAVAILABLE');
  }
}

function BTORAUTO62_createResult_() {
  return {
    status: 'CHECKING', lockAcquired: false, eventSourceResolved: false,
    duplicateSkipped: false, targetVerified: false, extractedPairCount: 0,
    ocrInputUpdated: false, sourceItemCount: 0, matchedItemCount: 0,
    preflightPassed: false, transferredItemCount: 0,
    valueVerificationPassed: false, colorVerificationPassed: false,
    displayBlobResolved: false, displayBlobSize: 0,
    displayBlobMimeSupported: false,
    insertBlobSize: 0, insertBlobContentType: '',
    insertBlobSameAsResolved: false,
    insertAttempted: false, insertSucceeded: false,
    photoInsertStage: '', sanitizedErrorType: '',
    sanitizedErrorMessage: '', sanitizedErrorDetail: '',
    photoAreaMerged: false, photoPlaced: false, photoReplaced: false,
    pixelResizeAttempted: false, pixelResizeSucceeded: false,
    resizedImageWidth: 0, resizedImageHeight: 0,
    resizedImageSize: 0, resizedImageInsertSucceeded: false,
    persistedImageCount: 0, persistedImageVerified: false,
    persistedImageAltTitle: '', persistedImageAnchor: '',
    persistedImageWidth: 0, persistedImageHeight: 0,
    statusUpdated: false, errorStatusUpdated: false,
    processedRecorded: false, rollbackStatus: 'NOT_REQUIRED',
    failureStage: '', blockingReasonCodes: []
  };
}

function BTORAUTO62_error_(code) {
  const error = new Error(code);
  error.btorAuto62Code = code;
  return error;
}

function BTORAUTO62_errorCode_(error) {
  const code = String(error &&
    (error.btorAuto62Code || error.btorProdCode || error.btorInput60Code ||
      error.btorReanalysisCode || error.message) || '');
  return /^(BTORAUTO62|BTORPROD|BTORINPUT60|BTORREANALYSIS)_[A-Z0-9_]+$/
    .test(code) ? code : 'BTORAUTO62_UNEXPECTED_ERROR';
}

function BTORAUTO62_addReason_(result, code) {
  if (result.blockingReasonCodes.indexOf(code) === -1) {
    result.blockingReasonCodes.push(code);
  }
}

function BTORAUTO62_logSafe_(result) {
  console.log('BTORAUTO62_SUMMARY ' + JSON.stringify(result));
}
