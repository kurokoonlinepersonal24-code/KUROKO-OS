/**
 * K-0001 / K-0002 Google data inventory (KTDI)
 *
 * READ ONLY診断専用。Sheets / Drive / Forms / Script Propertiesを読み取るが、
 * 作成・更新・削除・移動・ログ出力・外部API呼び出しは行わない。
 */

const KTDI_CONFIG_ = Object.freeze({
  CLIENT_IDS: Object.freeze(['K-0001', 'K-0002']),
  MASTER_SPREADSHEET_ID_PROPERTY: 'DWV3_MASTER_SPREADSHEET_ID',
  INITIAL_INTERVIEW_RESPONSE_SPREADSHEET_ID_PROPERTY:
    'HEARING_FORM_RESPONSE_SPREADSHEET_ID',
  METABOLISM_FORM_ID_PROPERTY: 'MA2_METABOLISM_FORM_ID',
  METABOLISM_RESPONSE_SPREADSHEET_ID_PROPERTY:
    'MA2_METABOLISM_RESPONSE_SPREADSHEET_ID',
  BODY_MEASUREMENT_FORM_ID_PROPERTY: 'MA2_BODY_MEASUREMENT_FORM_ID',
  BODY_MEASUREMENT_RESPONSE_SPREADSHEET_ID_PROPERTY:
    'MA2_BODY_MEASUREMENT_RESPONSE_SPREADSHEET_ID',
  MASTER_SHEET_NAME: 'クライアントマスター',
  MASTER_CLIENT_ID_COLUMN: 4,
  MASTER_FOLDER_URL_COLUMN: 16,
  MASTER_DAILY_WORK_FORM_URL_COLUMN: 17,
  MASTER_SUPPORT_SHEET_URL_COLUMN: 18,
  DWV3_SETTINGS_SHEET_NAME: 'DWV3_設定管理',
  DAILY_WORK_RESPONSE_SHEET_NAMES: Object.freeze([
    'フォームの回答 1', 'Form Responses 1'
  ]),
  SHARED_LOG_SHEET_NAMES: Object.freeze([
    'DWV3_反映履歴',
    'DWV3_処理ログ',
    '月次アンケート_反映履歴',
    '月次アンケート_処理ログ',
    '代謝チェック_Notion同期履歴',
    '部位測定_Notion同期履歴',
    'DWS2N_DailyWorkSummary同期ログ',
    'AI分析_Worker実行履歴',
    '初回ヒアリング_Notion同期履歴'
  ]),
  KNOWN_RESPONSE_IDS: Object.freeze({
    'K-0001': Object.freeze({
      initialInterview: Object.freeze([
        '2_ABaOnueQqzLqD78Xcncs9AlCLl5FBXqZQSHFUwstE_s3vkpOgbIUXfDDH-A4yDrLvx4MGMI',
        '2_ABaOnudq8Mj6UyfSZwThwvutk-5651NhVk9WZeXnjN49oro41hicaXaCGeVw4mjQs4KV5Sc'
      ]),
      metabolism: Object.freeze([
        '2_ABaOnueapRU-wCEf9jToIz5PnfXD7AszYmHhaXHrgWoNGJmwGxi7k3iL7u5jihRGH8i87kE'
      ]),
      bodyMeasurement: Object.freeze([])
    }),
    'K-0002': Object.freeze({
      initialInterview: Object.freeze([
        '2_ABaOnufLp3KiE2oVGM6HZS9Dkjr_dzffXah_xCkZMOYpjifIXUFQC-FQSrnA0DIdN0l1nbs'
      ]),
      metabolism: Object.freeze([
        '2_ABaOnud2L39k2oG7Pxy2xAt9UN3jqqKfuazv_xW5yCdMHVgzpqf9nTtJXPtFL-IAQmRa4v8'
      ]),
      bodyMeasurement: Object.freeze([
        '2_ABaOnucAJ19qLgesZmWo7hW5QlO8TVA3S_rpRsO2-UcBU0ztoCQckU-Xv_onIXeIZOYXzYw',
        '2_ABaOnudW8PlgFdzKw7r14BV9_JiUq5I_rnXVqxt9RCaXr47m-8y35rA9z4wPL0X9eGZBcHk'
      ])
    })
  })
});

/** K-0001 / K-0002のGoogle資源を読み取り、識別子と件数だけを返す。 */
function KTDI_inventoryTestClientsReadOnly() {
  return KTDI_inventoryByClientIdsReadOnly_(KTDI_CONFIG_.CLIENT_IDS);
}

/** 既存棚卸し結果を安全な項目だけに縮約し、Apps Script実行ログへ分割出力する。 */
function KTDI_logInventoryTestClientsSafe() {
  const safe = KTDI_toSafeLogResult_(KTDI_inventoryTestClientsReadOnly());
  console.log('KTDI_SUMMARY ' + JSON.stringify(safe.summary));
  safe.clients.forEach(function (client) {
    const clientWithoutFiles = Object.assign({}, client, {
      drive: Object.assign({}, client.drive, { files: [] })
    });
    console.log('KTDI_CLIENT_' + client.clientId + ' ' + JSON.stringify(clientWithoutFiles));
    const files = client.drive.files || [];
    const chunkSize = 50;
    for (let offset = 0; offset < files.length; offset += chunkSize) {
      const chunkNumber = Math.floor(offset / chunkSize) + 1;
      console.log(
        'KTDI_CLIENT_' + client.clientId + '_DRIVE_FILES_' + chunkNumber + ' ' +
        JSON.stringify(files.slice(offset, offset + chunkSize))
      );
    }
  });
  return safe;
}

/**
 * K-0001 / K-0002 の残存状態を、識別情報を含まない件数・真偽値だけでログ出力する。
 * 既存 inventory の結果を再利用し、追加確認も Drive / Sheets の READ ONLY 操作に限定する。
 */
function KTDI_logPrivacySafeInventorySummaryReadOnly() {
  const inventory = KTDI_inventoryTestClientsReadOnly();
  const clients = (inventory && inventory.clients || []).map(function (client, index) {
    return KTDI_buildPrivacySafeClientSummary_(client, index + 1);
  });
  const summary = { clients: clients };
  console.log('KTDI_PRIVACY_SAFE_SUMMARY ' + JSON.stringify(summary));
  return summary;
}

function KTDI_buildPrivacySafeClientSummary_(client, targetIndex) {
  const source = client || {};
  const master = source.master || {};
  const dailyWork = source.dailyWork || {};
  const settingsRows = dailyWork.settingsRows || [];
  const setting = settingsRows.length === 1 ? settingsRows[0] : {};
  const drive = source.drive || {};
  const form = dailyWork.form || {};
  const responses = dailyWork.responses || {};
  const knownResponses = source.knownResponseIds || {};
  const sharedLogs = source.sharedLogs || {};
  const folderId = master.folderId || setting.folderId || '';
  const formId = dailyWork.formId || master.dailyWorkFormId || setting.formId || '';
  const supportId = master.supportSheetId || setting.supportSheetId || '';
  const folderState = KTDI_readDriveResourceState_(folderId, true);
  const formState = KTDI_readDriveResourceState_(formId, false);
  const supportState = KTDI_readSupportSpreadsheetState_(supportId);
  const relatedSharedRowCount = Object.keys(sharedLogs).reduce(function (total, key) {
    return total + Number(sharedLogs[key] && sharedLogs[key].matchingRecordCount || 0);
  }, 0);
  const relatedFormResponseCount = ['initialInterview', 'metabolism', 'bodyMeasurement']
    .reduce(function (total, key) {
      const item = knownResponses[key] || {};
      return total + (item.foundResponseIds || []).length;
    }, Number(responses.responseCount || 0));

  return {
    targetIndex: Number(targetIndex),
    masterRowExists: Number(master.rowNumber || 0) >= 2,
    masterValuesRemain: Boolean(master.clientId || master.folderUrl ||
      master.dailyWorkFormUrl || master.supportSheetUrl),
    folderUrlPresent: Boolean(master.folderUrl),
    formUrlPresent: Boolean(master.dailyWorkFormUrl),
    supportDailyUrlPresent: Boolean(master.supportSheetUrl),
    folderReadable: folderState.readable,
    folderTrashed: folderState.trashed,
    supportDailyReadable: supportState.readable,
    supportDailyTrashed: supportState.trashed,
    formReadable: form.readable === true,
    formTrashed: formState.trashed,
    childFileCount: (drive.files || []).length,
    childFolderCount: Math.max((drive.folders || []).length - 1, 0),
    relatedSharedRowCount: relatedSharedRowCount,
    relatedFormResponseCount: relatedFormResponseCount
  };
}

function KTDI_readDriveResourceState_(resourceId, isFolder) {
  const state = { readable: false, trashed: false };
  if (!resourceId) return state;
  try {
    const resource = isFolder ? DriveApp.getFolderById(resourceId) :
      DriveApp.getFileById(resourceId);
    state.readable = true;
    state.trashed = resource.isTrashed() === true;
  } catch (ignored) {}
  return state;
}

function KTDI_readSupportSpreadsheetState_(spreadsheetId) {
  const state = KTDI_readDriveResourceState_(spreadsheetId, false);
  if (!spreadsheetId || !state.readable) return state;
  try {
    SpreadsheetApp.openById(spreadsheetId).getName();
  } catch (ignored) {
    state.readable = false;
  }
  return state;
}

/** URL・名称・回答本文・生エラーを除外した、安全ログ専用結果へ変換する。 */
function KTDI_toSafeLogResult_(inventory) {
  const source = inventory || {};
  const shared = source.sharedResources || {};
  const safe = {
    summary: {
      generatedAt: source.generatedAt || '',
      requestedClientIds: (source.requestedClientIds || []).slice(),
      sharedResourceIds: {
        masterSpreadsheetId: shared.masterSpreadsheetId || '',
        initialInterviewResponseSpreadsheetId:
          shared.initialInterviewResponseSpreadsheetId || '',
        metabolismFormId: shared.metabolismFormId || '',
        metabolismResponseSpreadsheetId:
          shared.metabolismResponseSpreadsheetId || '',
        bodyMeasurementFormId: shared.bodyMeasurementFormId || '',
        bodyMeasurementResponseSpreadsheetId:
          shared.bodyMeasurementResponseSpreadsheetId || ''
      },
      clientCount: (source.clients || []).length,
      errorCodes: (source.errors || []).map(function (error) {
        return String(error && error.errorCode || '');
      }).filter(Boolean),
      googleWritten: source.googleWritten === true,
      driveModified: source.driveModified === true,
      formsModified: source.formsModified === true,
      propertiesModified: source.propertiesModified === true,
      notionCalled: source.notionCalled === true,
      openAiCalled: source.openAiCalled === true
    },
    clients: []
  };

  safe.clients = (source.clients || []).map(function (client) {
    const master = client.master || {};
    const dailyWork = client.dailyWork || {};
    const form = dailyWork.form || {};
    const responses = dailyWork.responses || {};
    const drive = client.drive || {};
    const known = client.knownResponseIds || {};
    const sharedLogs = client.sharedLogs || {};
    const safeLogs = {};
    Object.keys(sharedLogs).forEach(function (sheetName) {
      const log = sharedLogs[sheetName] || {};
      safeLogs[sheetName] = {
        sheetExists: log.sheetExists === true,
        matchingRecordCount: Number(log.matchingRecordCount || 0),
        matchingRows: (log.matchingRows || []).map(function (row) {
          return {
            rowNumber: Number(row.rowNumber || 0),
            matchedIdentifiers: (row.matchedIdentifiers || []).map(String)
          };
        }),
        errorCode: String(log.errorCode || '')
      };
    });

    const safeKnownResponses = {};
    ['initialInterview', 'metabolism', 'bodyMeasurement'].forEach(function (key) {
      const item = known[key] || {};
      safeKnownResponses[key] = {
        formId: item.formId || '',
        responseSpreadsheetId: item.responseSpreadsheetId || '',
        expectedResponseIds: (item.expectedResponseIds || []).slice(),
        foundResponseIds: (item.foundResponseIds || []).slice(),
        missingResponseIds: (item.missingResponseIds || []).slice(),
        duplicateResponseIds: (item.duplicateResponseIds || []).slice(),
        allExpectedFound: Boolean(
          (item.expectedResponseIds || []).length === (item.foundResponseIds || []).length &&
          !(item.missingResponseIds || []).length &&
          !(item.duplicateResponseIds || []).length
        ),
        readable: item.readable === true,
        errorCode: String(item.errorCode || '')
      };
    });

    return {
      clientId: String(client.clientId || ''),
      master: {
        rowNumber: Number(master.rowNumber || 0),
        folderId: master.folderId || '',
        dailyWorkFormId: master.dailyWorkFormId || '',
        supportSheetId: master.supportSheetId || ''
      },
      dailyWork: {
        settingsRows: (dailyWork.settingsRows || []).map(function (row) {
          return {
            rowNumber: Number(row.rowNumber || 0),
            masterRowNumber: Number(row.masterRowNumber || 0),
            folderId: row.folderId || '',
            formId: row.formId || '',
            responseSpreadsheetId: row.responseSpreadsheetId || '',
            responseSheetId: row.responseSheetId || '',
            supportSheetId: row.supportSheetId || '',
            linksConsistent: row.linksConsistent === true
          };
        }),
        form: {
          readable: form.readable === true,
          id: form.id || '',
          destinationId: form.destinationId || '',
          errorCode: String(form.errorCode || '')
        },
        responses: {
          readable: responses.readable === true,
          spreadsheetId: responses.spreadsheetId || '',
          sheetId: responses.sheetId || '',
          responseCount: responses.responseCount === null ||
            responses.responseCount === undefined ? null : Number(responses.responseCount),
          responseRowNumbers: (responses.responseRowNumbers || []).map(Number),
          errorCode: String(responses.errorCode || '')
        },
        formDestinationMatches: Boolean(
          form.destinationId && dailyWork.responseSpreadsheetId &&
          form.destinationId === dailyWork.responseSpreadsheetId
        )
      },
      drive: {
        readable: drive.readable === true,
        folderId: drive.folderId || '',
        folderCount: (drive.folders || []).length,
        fileCount: (drive.files || []).length,
        folders: (drive.folders || []).map(function (folder) {
          return { id: folder.id || '' };
        }),
        files: (drive.files || []).map(function (file) {
          return {
            id: file.id || '',
            mimeType: file.mimeType || '',
            parentFolderId: file.parentFolderId || '',
            isShortcut: file.isShortcut === true,
            shortcutTargetId: file.shortcutTargetId || '',
            shortcutTargetMimeType: file.shortcutTargetMimeType || ''
          };
        }),
        errorCode: String(drive.errorCode || '')
      },
      knownResponses: safeKnownResponses,
      sharedLogs: safeLogs,
      errorCodes: (client.errors || []).map(function (error) {
        return String(error && error.errorCode || '');
      }).filter(Boolean)
    };
  });
  return safe;
}

function KTDI_inventoryByClientIdsReadOnly_(clientIds) {
  const ids = KTDI_uniqueNonEmpty_(clientIds);
  const properties = PropertiesService.getScriptProperties();
  const resourceIds = KTDI_readApprovedResourceIds_(properties);
  const result = {
    generatedAt: new Date().toISOString(),
    requestedClientIds: ids.slice(),
    sharedResources: resourceIds,
    clients: [],
    errors: [],
    googleWritten: false,
    driveModified: false,
    formsModified: false,
    propertiesModified: false,
    notionCalled: false,
    openAiCalled: false
  };

  if (!resourceIds.masterSpreadsheetId) {
    result.errors.push(KTDI_errorResult_(
      'MASTER_SPREADSHEET_ID_MISSING',
      KTDI_CONFIG_.MASTER_SPREADSHEET_ID_PROPERTY
    ));
    return result;
  }

  let masterSpreadsheet;
  try {
    masterSpreadsheet = SpreadsheetApp.openById(resourceIds.masterSpreadsheetId);
  } catch (error) {
    result.errors.push(KTDI_safeCaughtError_('MASTER_SPREADSHEET_UNREADABLE', error));
    return result;
  }

  const masterResolution = KTDI_resolveMasterRows_(masterSpreadsheet, ids);
  const settingsSheet = masterSpreadsheet.getSheetByName(
    KTDI_CONFIG_.DWV3_SETTINGS_SHEET_NAME
  );

  ids.forEach(function (clientId) {
    const inventory = KTDI_emptyClientInventory_(clientId);
    const masterMatches = masterResolution[clientId] || [];
    if (masterMatches.length !== 1) {
      inventory.errors.push(KTDI_errorResult_(
        masterMatches.length ? 'MASTER_CLIENT_DUPLICATE' : 'MASTER_CLIENT_NOT_FOUND',
        'Client ID完全一致件数=' + masterMatches.length
      ));
      result.clients.push(inventory);
      return;
    }

    inventory.master = masterMatches[0];
    const settingsMatches = KTDI_resolveDwSettingsRows_(
      settingsSheet, inventory.master
    );
    inventory.dailyWork.settingsRows = settingsMatches.rows;
    inventory.errors = inventory.errors.concat(settingsMatches.errors);

    if (settingsMatches.rows.length === 1) {
      const setting = settingsMatches.rows[0];
      inventory.dailyWork.formId = setting.formId;
      inventory.dailyWork.responseSpreadsheetId = setting.responseSpreadsheetId;
      inventory.dailyWork.responseSheetId = setting.responseSheetId;
      inventory.dailyWork.responseSheetName = setting.responseSheetName;
      inventory.dailyWork.form = KTDI_inspectForm_(setting.formId);
      inventory.dailyWork.responses = KTDI_inspectDailyWorkResponses_(setting);
      KTDI_validateDailyWorkLinks_(inventory);
    }

    inventory.drive = KTDI_inventoryFolder_(inventory.master.folderId);
    inventory.knownResponseIds = KTDI_inspectKnownResponses_(
      clientId, resourceIds
    );
    inventory.sharedLogs = KTDI_scanSharedLogs_(
      masterSpreadsheet, inventory
    );
    result.clients.push(inventory);
  });

  return result;
}

function KTDI_readApprovedResourceIds_(properties) {
  return {
    masterSpreadsheetId: KTDI_readProperty_(
      properties, KTDI_CONFIG_.MASTER_SPREADSHEET_ID_PROPERTY
    ),
    initialInterviewResponseSpreadsheetId: KTDI_readProperty_(
      properties,
      KTDI_CONFIG_.INITIAL_INTERVIEW_RESPONSE_SPREADSHEET_ID_PROPERTY
    ),
    metabolismFormId: KTDI_readProperty_(
      properties, KTDI_CONFIG_.METABOLISM_FORM_ID_PROPERTY
    ),
    metabolismResponseSpreadsheetId: KTDI_readProperty_(
      properties,
      KTDI_CONFIG_.METABOLISM_RESPONSE_SPREADSHEET_ID_PROPERTY
    ),
    bodyMeasurementFormId: KTDI_readProperty_(
      properties, KTDI_CONFIG_.BODY_MEASUREMENT_FORM_ID_PROPERTY
    ),
    bodyMeasurementResponseSpreadsheetId: KTDI_readProperty_(
      properties,
      KTDI_CONFIG_.BODY_MEASUREMENT_RESPONSE_SPREADSHEET_ID_PROPERTY
    )
  };
}

function KTDI_readProperty_(properties, key) {
  return String(properties.getProperty(key) || '').trim();
}

function KTDI_resolveMasterRows_(spreadsheet, clientIds) {
  const sheet = spreadsheet.getSheetByName(KTDI_CONFIG_.MASTER_SHEET_NAME);
  if (!sheet) throw new Error('MASTER_SHEET_NOT_FOUND');
  const result = {};
  clientIds.forEach(function (id) { result[id] = []; });
  if (sheet.getLastRow() < 2) return result;
  const width = Math.max(sheet.getLastColumn(), KTDI_CONFIG_.MASTER_SUPPORT_SHEET_URL_COLUMN);
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, width).getDisplayValues();
  values.forEach(function (row, index) {
    const clientId = String(row[KTDI_CONFIG_.MASTER_CLIENT_ID_COLUMN - 1] || '').trim();
    if (!Object.prototype.hasOwnProperty.call(result, clientId)) return;
    const folderUrl = String(row[KTDI_CONFIG_.MASTER_FOLDER_URL_COLUMN - 1] || '').trim();
    const formUrl = String(row[KTDI_CONFIG_.MASTER_DAILY_WORK_FORM_URL_COLUMN - 1] || '').trim();
    const supportUrl = String(row[KTDI_CONFIG_.MASTER_SUPPORT_SHEET_URL_COLUMN - 1] || '').trim();
    result[clientId].push({
      rowNumber: index + 2,
      clientId: clientId,
      folderUrl: folderUrl,
      folderId: KTDI_extractDriveId_(folderUrl),
      dailyWorkFormUrl: formUrl,
      dailyWorkFormId: KTDI_extractDriveId_(formUrl),
      supportSheetUrl: supportUrl,
      supportSheetId: KTDI_extractDriveId_(supportUrl)
    });
  });
  return result;
}

function KTDI_resolveDwSettingsRows_(sheet, master) {
  const output = { rows: [], errors: [] };
  if (!sheet) {
    output.errors.push(KTDI_errorResult_('DWV3_SETTINGS_SHEET_NOT_FOUND', ''));
    return output;
  }
  if (sheet.getLastRow() < 2) return output;
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 14).getDisplayValues();
  values.forEach(function (row, index) {
    const masterRow = Number(row[1]);
    const folderId = String(row[3] || '').trim();
    const formId = String(row[4] || '').trim();
    const responseSpreadsheetId = String(row[5] || '').trim();
    const responseSheetId = String(row[6] || '').trim();
    const responseSheetName = String(row[7] || '').trim();
    const supportSheetId = String(row[8] || '').trim();
    const exactMasterRow = masterRow === master.rowNumber;
    const corroborates = [
      !master.folderId || !folderId || master.folderId === folderId,
      !master.dailyWorkFormId || !formId || master.dailyWorkFormId === formId,
      !master.supportSheetId || !supportSheetId || master.supportSheetId === supportSheetId
    ].every(Boolean);
    if (!exactMasterRow) return;
    output.rows.push({
      rowNumber: index + 2,
      masterRowNumber: masterRow,
      folderId: folderId,
      formId: formId,
      responseSpreadsheetId: responseSpreadsheetId,
      responseSheetId: responseSheetId,
      responseSheetName: responseSheetName,
      supportSheetId: supportSheetId,
      linksConsistent: corroborates
    });
  });
  if (output.rows.length > 1) {
    output.errors.push(KTDI_errorResult_(
      'DWV3_SETTINGS_DUPLICATE', '完全一致候補=' + output.rows.length
    ));
  } else if (output.rows.length === 1 && !output.rows[0].linksConsistent) {
    output.errors.push(KTDI_errorResult_('DWV3_SETTINGS_LINK_MISMATCH', ''));
  }
  return output;
}

function KTDI_inspectForm_(formId) {
  const output = { readable: false, id: formId || '', destinationId: '', errorCode: '' };
  if (!formId) {
    output.errorCode = 'FORM_ID_EMPTY';
    return output;
  }
  try {
    const form = FormApp.openById(formId);
    output.readable = true;
    output.id = form.getId();
    output.publishedUrl = form.getPublishedUrl();
    output.editUrl = form.getEditUrl();
    output.destinationId = String(form.getDestinationId() || '');
  } catch (error) {
    output.errorCode = 'FORM_UNREADABLE';
    output.errorMessage = KTDI_safeErrorMessage_(error);
  }
  return output;
}

function KTDI_inspectDailyWorkResponses_(setting) {
  const output = {
    readable: false,
    spreadsheetId: setting.responseSpreadsheetId || '',
    sheetId: setting.responseSheetId || '',
    sheetName: setting.responseSheetName || '',
    responseCount: null,
    responseRowNumbers: [],
    errorCode: ''
  };
  if (!output.spreadsheetId) {
    output.errorCode = 'DAILY_WORK_RESPONSE_SPREADSHEET_ID_EMPTY';
    return output;
  }
  try {
    const spreadsheet = SpreadsheetApp.openById(output.spreadsheetId);
    const sheet = KTDI_resolveResponseSheet_(spreadsheet, output);
    if (!sheet) {
      output.errorCode = 'DAILY_WORK_RESPONSE_SHEET_NOT_FOUND';
      return output;
    }
    output.readable = true;
    output.sheetId = String(sheet.getSheetId());
    output.sheetName = sheet.getName();
    if (sheet.getLastRow() < 2) {
      output.responseCount = 0;
      return output;
    }
    const timestamps = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
    timestamps.forEach(function (row, index) {
      if (String(row[0] || '').trim()) output.responseRowNumbers.push(index + 2);
    });
    output.responseCount = output.responseRowNumbers.length;
  } catch (error) {
    output.errorCode = 'DAILY_WORK_RESPONSE_SPREADSHEET_UNREADABLE';
    output.errorMessage = KTDI_safeErrorMessage_(error);
  }
  return output;
}

function KTDI_resolveResponseSheet_(spreadsheet, expected) {
  const expectedId = Number(expected.sheetId);
  const sheets = spreadsheet.getSheets();
  const byId = isFinite(expectedId) && expected.sheetId ? sheets.filter(function (sheet) {
    return sheet.getSheetId() === expectedId;
  }) : [];
  if (byId.length === 1) return byId[0];
  if (expected.sheetName) {
    const byName = spreadsheet.getSheetByName(expected.sheetName);
    if (byName) return byName;
  }
  const candidates = KTDI_CONFIG_.DAILY_WORK_RESPONSE_SHEET_NAMES.map(function (name) {
    return spreadsheet.getSheetByName(name);
  }).filter(Boolean);
  return candidates.length === 1 ? candidates[0] : null;
}

function KTDI_validateDailyWorkLinks_(inventory) {
  const master = inventory.master;
  const setting = inventory.dailyWork.settingsRows[0];
  const form = inventory.dailyWork.form;
  if (master.dailyWorkFormId && setting.formId && master.dailyWorkFormId !== setting.formId) {
    inventory.errors.push(KTDI_errorResult_('MASTER_FORM_ID_MISMATCH', ''));
  }
  if (master.supportSheetId && setting.supportSheetId &&
      master.supportSheetId !== setting.supportSheetId) {
    inventory.errors.push(KTDI_errorResult_('MASTER_SUPPORT_SHEET_ID_MISMATCH', ''));
  }
  if (form.readable && form.destinationId && setting.responseSpreadsheetId &&
      form.destinationId !== setting.responseSpreadsheetId) {
    inventory.errors.push(KTDI_errorResult_('FORM_DESTINATION_MISMATCH', ''));
  }
}

function KTDI_inventoryFolder_(folderId) {
  const output = {
    readable: false,
    folderId: folderId || '',
    rootUrl: '',
    folders: [],
    files: [],
    errorCode: ''
  };
  if (!folderId) {
    output.errorCode = 'CLIENT_FOLDER_ID_EMPTY';
    return output;
  }
  try {
    const root = DriveApp.getFolderById(folderId);
    output.readable = true;
    output.rootUrl = root.getUrl();
    KTDI_collectFolderTree_(root, '', output);
  } catch (error) {
    output.errorCode = 'CLIENT_FOLDER_UNREADABLE';
    output.errorMessage = KTDI_safeErrorMessage_(error);
  }
  return output;
}

function KTDI_collectFolderTree_(folder, relativePath, output) {
  const currentPath = relativePath || '/';
  output.folders.push({
    id: folder.getId(),
    name: folder.getName(),
    url: folder.getUrl(),
    relativePath: currentPath
  });
  const files = folder.getFiles();
  while (files.hasNext()) {
    const file = files.next();
    const item = {
      id: file.getId(),
      name: file.getName(),
      mimeType: file.getMimeType(),
      url: file.getUrl(),
      parentFolderId: folder.getId(),
      relativePath: currentPath,
      isShortcut: file.getMimeType() === 'application/vnd.google-apps.shortcut'
    };
    if (item.isShortcut) {
      try {
        item.shortcutTargetId = file.getTargetId();
        item.shortcutTargetMimeType = file.getTargetMimeType();
      } catch (ignored) {
        item.shortcutTargetId = '';
        item.shortcutTargetMimeType = '';
      }
    }
    output.files.push(item);
  }
  const folders = folder.getFolders();
  while (folders.hasNext()) {
    const child = folders.next();
    const childPath = currentPath === '/' ? '/' + child.getName() :
      currentPath + '/' + child.getName();
    KTDI_collectFolderTree_(child, childPath, output);
  }
}

function KTDI_inspectKnownResponses_(clientId, resourceIds) {
  const known = KTDI_CONFIG_.KNOWN_RESPONSE_IDS[clientId];
  return {
    initialInterview: KTDI_matchFormResponsesByIds_(
      '', resourceIds.initialInterviewResponseSpreadsheetId,
      known.initialInterview
    ),
    metabolism: KTDI_matchFormResponsesByIds_(
      resourceIds.metabolismFormId,
      resourceIds.metabolismResponseSpreadsheetId,
      known.metabolism
    ),
    bodyMeasurement: KTDI_matchFormResponsesByIds_(
      resourceIds.bodyMeasurementFormId,
      resourceIds.bodyMeasurementResponseSpreadsheetId,
      known.bodyMeasurement
    )
  };
}

function KTDI_matchFormResponsesByIds_(formId, responseSpreadsheetId, responseIds) {
  const output = {
    formId: formId || '',
    responseSpreadsheetId: responseSpreadsheetId || '',
    expectedResponseIds: responseIds.slice(),
    foundResponseIds: [],
    missingResponseIds: [],
    duplicateResponseIds: [],
    readable: false,
    errorCode: ''
  };
  if (!responseIds.length) {
    output.readable = true;
    return output;
  }
  try {
    let resolvedFormId = formId;
    if (!resolvedFormId && responseSpreadsheetId) {
      const responseSpreadsheet = SpreadsheetApp.openById(responseSpreadsheetId);
      resolvedFormId = KTDI_extractDriveId_(responseSpreadsheet.getFormUrl());
    }
    if (!resolvedFormId) {
      output.errorCode = 'FORM_ID_UNRESOLVED';
      output.missingResponseIds = responseIds.slice();
      return output;
    }
    const form = FormApp.openById(resolvedFormId);
    output.formId = form.getId();
    output.readable = true;
    const counts = {};
    form.getResponses().forEach(function (response) {
      const id = String(response.getId() || '');
      if (responseIds.indexOf(id) < 0) return;
      counts[id] = (counts[id] || 0) + 1;
    });
    responseIds.forEach(function (id) {
      if (!counts[id]) output.missingResponseIds.push(id);
      else {
        output.foundResponseIds.push(id);
        if (counts[id] > 1) output.duplicateResponseIds.push(id);
      }
    });
  } catch (error) {
    output.errorCode = 'FORM_RESPONSES_UNREADABLE';
    output.errorMessage = KTDI_safeErrorMessage_(error);
    output.missingResponseIds = responseIds.slice();
  }
  return output;
}

function KTDI_scanSharedLogs_(masterSpreadsheet, inventory) {
  const tokens = KTDI_uniqueNonEmpty_([
    inventory.clientId,
    inventory.master.supportSheetId,
    inventory.dailyWork.responseSpreadsheetId
  ].concat(KTDI_flattenKnownResponseIds_(inventory.clientId)));
  const result = {};
  KTDI_CONFIG_.SHARED_LOG_SHEET_NAMES.forEach(function (sheetName) {
    const sheet = masterSpreadsheet.getSheetByName(sheetName);
    result[sheetName] = KTDI_findRowsContainingTokens_(sheet, tokens);
  });
  return result;
}

function KTDI_findRowsContainingTokens_(sheet, tokens) {
  const output = {
    sheetExists: Boolean(sheet),
    matchingRecordCount: 0,
    matchingRows: [],
    errorCode: ''
  };
  if (!sheet || sheet.getLastRow() < 2 || sheet.getLastColumn() < 1) return output;
  try {
    const values = sheet.getRange(
      2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()
    ).getDisplayValues();
    values.forEach(function (row, index) {
      const found = tokens.filter(function (token) {
        return row.some(function (cell) { return String(cell || '').trim() === token; });
      });
      if (!found.length) return;
      output.matchingRows.push({ rowNumber: index + 2, matchedIdentifiers: found });
    });
    output.matchingRecordCount = output.matchingRows.length;
  } catch (error) {
    output.errorCode = 'LOG_SHEET_UNREADABLE';
    output.errorMessage = KTDI_safeErrorMessage_(error);
  }
  return output;
}

function KTDI_flattenKnownResponseIds_(clientId) {
  const known = KTDI_CONFIG_.KNOWN_RESPONSE_IDS[clientId];
  return known.initialInterview.concat(known.metabolism, known.bodyMeasurement);
}

function KTDI_emptyClientInventory_(clientId) {
  return {
    clientId: clientId,
    master: null,
    dailyWork: {
      settingsRows: [], formId: '', responseSpreadsheetId: '',
      responseSheetId: '', responseSheetName: '', form: null, responses: null
    },
    drive: null,
    knownResponseIds: null,
    sharedLogs: null,
    errors: []
  };
}

function KTDI_extractDriveId_(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  const patterns = [
    /\/d\/([a-zA-Z0-9_-]+)/,
    /\/folders\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/
  ];
  for (let index = 0; index < patterns.length; index += 1) {
    const match = text.match(patterns[index]);
    if (match) return match[1];
  }
  return /^[a-zA-Z0-9_-]{20,}$/.test(text) ? text : '';
}

function KTDI_uniqueNonEmpty_(values) {
  const seen = {};
  return (values || []).map(function (value) {
    return String(value || '').trim();
  }).filter(function (value) {
    if (!value || seen[value]) return false;
    seen[value] = true;
    return true;
  });
}

function KTDI_errorResult_(code, message) {
  return { errorCode: code, errorMessage: String(message || '') };
}

function KTDI_safeCaughtError_(code, error) {
  return KTDI_errorResult_(code, KTDI_safeErrorMessage_(error));
}

function KTDI_safeErrorMessage_(error) {
  const message = String(error && error.message || error || '');
  return message.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]').slice(0, 500);
}
