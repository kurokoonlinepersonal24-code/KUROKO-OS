/**
 * ==================================================
 * KUROKO OS｜入会オペレーション
 *
 * C列の「入会」にチェックが入ったとき、
 * テンプレートフォルダを中身ごとコピーし、
 * クライアント専用フォルダを作成します。
 * ==================================================
 */


/**
 * ==========================================
 * 初期設定
 * ==========================================
 */

/** クライアント親フォルダID保存用キー */
const ADMISSION_CLIENT_PARENT_FOLDER_ID_PROPERTY =
  'ADMISSION_CLIENT_PARENT_FOLDER_ID';

/** テンプレートフォルダID保存用キー */
const ADMISSION_TEMPLATE_FOLDER_ID_PROPERTY =
  'ADMISSION_TEMPLATE_FOLDER_ID';

/** 対象シート名 */
const CLIENT_MASTER_SHEET_NAME = 'クライアントマスター';

/** 列番号 */
const ADMISSION_CHECKBOX_COLUMN = 3; // C列：入会オペレーション
const CLIENT_NAME_COLUMN = 6;        // F列：クライアント名
const START_DATE_COLUMN = 11;        // K列：開始日

const CLIENT_FOLDER_URL_COLUMN = 16; // P列：個別フォルダURL
const DAILY_WORK_URL_COLUMN = 17;    // Q列：毎日ワークURL
const SUPPORT_SHEET_URL_COLUMN = 18; // R列：個別サポートシートURL

/** トースト通知のタイトル */
const TOAST_TITLE = 'KUROKO OS';

/**
 * テンプレート内で変更する元の名前
 */
const DAILY_WORK_TEMPLATE_NAME = '〇〇様：毎日ワーク';
const SUPPORT_REPORT_TEMPLATE_NAME = '〇〇様：サポート日報';


/**
 * ==========================================
 * メイン処理
 * ==========================================
 */

/**
 * インストール型の編集トリガーから実行する関数
 *
 * Apps Script画面の「実行」ボタンからではなく、
 * クライアントマスターのC列をチェックした際に自動実行されます。
 *
 * @param {GoogleAppsScript.Events.SheetsOnEdit} e 編集イベント
 */
function handleClientMasterEdit(e) {
  // 編集イベントが取得できない場合は終了
  if (!e || !e.range || !e.source) {
    console.log(
      '編集イベントが取得できませんでした。' +
      'この関数はインストール型の編集トリガーから実行してください。'
    );
    return;
  }

  const editedRange = e.range;
  const sheet = editedRange.getSheet();
  const spreadsheet = e.source;

  // 対象シート以外では何もしない
  if (sheet.getName() !== CLIENT_MASTER_SHEET_NAME) {
    return;
  }

  // 編集範囲の最初と最後の列を取得
  const firstEditedColumn = editedRange.getColumn();
  const lastEditedColumn =
    firstEditedColumn + editedRange.getNumColumns() - 1;

  // 編集範囲にC列が含まれていない場合は何もしない
  if (
    ADMISSION_CHECKBOX_COLUMN < firstEditedColumn ||
    ADMISSION_CHECKBOX_COLUMN > lastEditedColumn
  ) {
    return;
  }

  // 編集された行の範囲を取得
  const firstEditedRow = Math.max(
    editedRange.getRow(),
    HEADER_ROW + 1
  );

  const lastEditedRow =
    editedRange.getRow() + editedRange.getNumRows() - 1;

  // 見出し行のみの編集なら終了
  if (firstEditedRow > lastEditedRow) {
    return;
  }

  // 同時実行による二重作成を防止
  const lock = LockService.getScriptLock();

  try {
    // 最大30秒間、ほかの処理が終わるのを待つ
    lock.waitLock(30000);

    // 複数行を一括編集した場合にも対応
    for (let row = firstEditedRow; row <= lastEditedRow; row++) {
      processAdmissionOperation_(spreadsheet, sheet, row);
    }

  } catch (error) {
    console.error(
      '入会オペレーション全体でエラーが発生しました：' +
      (error.stack || error)
    );

    spreadsheet.toast(
      'フォルダ作成中にエラーが発生しました',
      TOAST_TITLE,
      5
    );

  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}


/**
 * 指定された1行分の入会オペレーションを実行する
 *
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} spreadsheet
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {number} row 対象行
 */
function processAdmissionOperation_(spreadsheet, sheet, row) {
  const statusCell = sheet.getRange(
    row,
    ADMISSION_CHECKBOX_COLUMN
  );

  // C列が「実行」のときだけ動作
  if (
    String(statusCell.getDisplayValue()).trim() !== "実行"
  ) {
    return;
  }

  let createdClientFolder = null;

  try {
    // F列：クライアント名
    const clientName = String(
      sheet
        .getRange(row, CLIENT_NAME_COLUMN)
        .getDisplayValue()
    ).trim();

    // K列：開始日
    const startDate = sheet
      .getRange(row, START_DATE_COLUMN)
      .getValue();

    // 名前が未入力の場合
    if (!clientName) {
      throw new Error(
        `${row}行目：名前を入力してから実行してください。`
      );
    }

    // 開始日が未入力の場合
    if (isBlankValue_(startDate)) {
      throw new Error(
        `${row}行目：開始日を入力してから実行してください。`
      );
    }

    // 必要なフォルダを作成処理前に一度だけ取得・検証
    const requiredFolders =
      ADMISSION_getRequiredFolders_();

    // 作成するクライアントフォルダ名
    const clientFolderName = `★${clientName}様`;

    // コピー先フォルダ
    const clientParentFolder =
      requiredFolders.clientParentFolder;

    // テンプレートフォルダ
    const templateFolder =
      requiredFolders.templateFolder;

    // 同名フォルダがないか確認
    const existingFolders =
      clientParentFolder.getFoldersByName(
        clientFolderName
      );

    if (existingFolders.hasNext()) {
      throw new Error(
        `${clientFolderName}はすでに存在しています。`
      );
    }

    // クライアントフォルダを作成
    createdClientFolder =
      clientParentFolder.createFolder(
        clientFolderName
      );

    // テンプレートフォルダの中身をコピー
    copyFolderContentsRecursively_(
      templateFolder,
      createdClientFolder
    );

    // ファイル名・サブフォルダ名を変更
    renameTemplateItemsRecursively_(
      createdClientFolder,
      clientName
    );

    // ファイル名・サブフォルダ名を変更
renameTemplateItemsRecursively_(
  createdClientFolder,
  clientName
);

// P列：個別フォルダURL
sheet
  .getRange(row, CLIENT_FOLDER_URL_COLUMN)
  .setValue(createdClientFolder.getUrl());

// 作成した個別フォルダ直下のファイルを確認
const createdFiles = createdClientFolder.getFiles();

while (createdFiles.hasNext()) {
  const file = createdFiles.next();
  const fileName = file.getName();
  const mimeType = file.getMimeType();

  console.log(
    `ファイル名：${fileName}｜種類：${mimeType}`
  );

  // Q列：Googleフォーム＝毎日ワーク
  if (mimeType === MimeType.GOOGLE_FORMS) {
    sheet
      .getRange(row, DAILY_WORK_URL_COLUMN)
      .setValue(file.getUrl());
  }

  // R列：Googleスプレッドシート＝サポート日報
  if (mimeType === MimeType.GOOGLE_SHEETS) {
    sheet
      .getRange(row, SUPPORT_SHEET_URL_COLUMN)
      .setValue(file.getUrl());
  }
}


// すべて成功した場合のみ「完了」
statusCell.setValue("完了");

    // すべて成功した場合のみ「完了」
    statusCell.setValue("完了");
    SpreadsheetApp.flush();

    spreadsheet.toast(
      `${clientFolderName}を作成しました`,
      TOAST_TITLE,
      5
    );

    console.log(
      [
        '入会オペレーション完了',
        `対象行：${row}`,
        `クライアント名：${clientName}`,
        `作成フォルダ：${clientFolderName}`,
        'フォルダ作成結果：成功'
      ].join('｜')
    );

  } catch (error) {
    // コピー途中のフォルダがあればゴミ箱へ移動
    if (createdClientFolder) {
      try {
        createdClientFolder.setTrashed(true);
      } catch (trashError) {
        console.error(
          '作成途中のフォルダをゴミ箱へ移動できませんでした：' +
          (trashError.stack || trashError)
        );
      }
    }

    // エラー時は必ず「エラー」
    statusCell.setValue("エラー");
    SpreadsheetApp.flush();

    console.error(
      [
        'フォルダ作成エラー',
        `対象行：${row}`,
        `エラー内容：${error.stack || error}`
      ].join('｜')
    );

    spreadsheet.toast(
      error.message ||
        'フォルダ作成中にエラーが発生しました',
      TOAST_TITLE,
      8
    );

    return;
  }
}


/**
 * ==========================================
 * フォルダコピー処理
 * ==========================================
 */

/**
 * コピー元フォルダの中身を、コピー先へすべてコピーする
 *
 * ファイルだけでなく、サブフォルダの中身も再帰的にコピーします。
 *
 * @param {GoogleAppsScript.Drive.Folder} sourceFolder コピー元
 * @param {GoogleAppsScript.Drive.Folder} destinationFolder コピー先
 */
function copyFolderContentsRecursively_(
  sourceFolder,
  destinationFolder
) {
  // コピー元フォルダ直下のファイルをコピー
  const files = sourceFolder.getFiles();

  while (files.hasNext()) {
    const sourceFile = files.next();

    // 元ファイルと同じ名前でコピー
    sourceFile.makeCopy(
      sourceFile.getName(),
      destinationFolder
    );
  }

  // コピー元フォルダ直下のサブフォルダをコピー
  const subFolders = sourceFolder.getFolders();

  while (subFolders.hasNext()) {
    const sourceSubFolder = subFolders.next();

    // コピー先に同名のサブフォルダを作成
    const destinationSubFolder =
      destinationFolder.createFolder(
        sourceSubFolder.getName()
      );

    // サブフォルダの中身も再帰的にコピー
    copyFolderContentsRecursively_(
      sourceSubFolder,
      destinationSubFolder
    );
  }
}


/**
 * ==========================================
 * 名前変更処理
 * ==========================================
 */

/**
 * コピーしたフォルダ内を確認し、
 * テンプレート名をクライアント名へ変更する
 *
 * フォルダ直下だけでなく、
 * サブフォルダ内にある対象ファイルにも対応します。
 *
 * @param {GoogleAppsScript.Drive.Folder} folder 対象フォルダ
 * @param {string} clientName クライアント名
 */
function renameTemplateItemsRecursively_(folder, clientName) {
  const replacementName = `${clientName}様`;

  // フォルダ内のすべてのファイル名を変更
  const files = folder.getFiles();

  while (files.hasNext()) {
    const file = files.next();
    const currentName = file.getName();

    if (currentName.includes('〇〇様')) {
      const newName = currentName.replace(
        /〇〇様/g,
        replacementName
      );

      file.setName(newName);
      console.log(`ファイル名変更：${currentName} → ${newName}`);
    }
  }

  // サブフォルダ名を変更し、その中身も再帰的に処理
  const subFolders = folder.getFolders();

  while (subFolders.hasNext()) {
    const subFolder = subFolders.next();
    const currentFolderName = subFolder.getName();

    if (currentFolderName.includes('〇〇様')) {
      const newFolderName = currentFolderName.replace(
        /〇〇様/g,
        replacementName
      );

      subFolder.setName(newFolderName);
      console.log(
        `サブフォルダ名変更：${currentFolderName} → ${newFolderName}`
      );
    }

    // サブフォルダの中も同じように処理
    renameTemplateItemsRecursively_(
      subFolder,
      clientName
    );
  }
}


/**
 * ==========================================
 * 入力・設定確認
 * ==========================================
 */

/**
 * 値が空欄か確認する
 *
 * @param {*} value 確認する値
 * @return {boolean} 空欄ならtrue
 */
function isBlankValue_(value) {
  return (
    value === '' ||
    value === null ||
    typeof value === 'undefined'
  );
}


/**
 * クライアント親フォルダIDをScript Propertiesから取得する
 *
 * @return {string} 前後空白を除去したフォルダID
 */
function ADMISSION_getClientParentFolderId_() {
  const propertyKey =
    ADMISSION_CLIENT_PARENT_FOLDER_ID_PROPERTY;

  const folderId = String(
    PropertiesService
      .getScriptProperties()
      .getProperty(propertyKey) || ''
  ).trim();

  if (!folderId) {
    throw new Error(
      '必須設定『' + propertyKey +
        '』が未設定です。Script Propertiesを確認してください。'
    );
  }

  return folderId;
}


/**
 * テンプレートフォルダIDをScript Propertiesから取得する
 *
 * @return {string} 前後空白を除去したフォルダID
 */
function ADMISSION_getTemplateFolderId_() {
  const propertyKey =
    ADMISSION_TEMPLATE_FOLDER_ID_PROPERTY;

  const folderId = String(
    PropertiesService
      .getScriptProperties()
      .getProperty(propertyKey) || ''
  ).trim();

  if (!folderId) {
    throw new Error(
      '必須設定『' + propertyKey +
        '』が未設定です。Script Propertiesを確認してください。'
    );
  }

  return folderId;
}


/**
 * フォルダIDが正しく設定されているか確認する
 *
 * @return {{clientParentFolderId: string, templateFolderId: string}}
 */
function validateFolderIds_() {
  const clientParentFolderId =
    ADMISSION_getClientParentFolderId_();

  const templateFolderId =
    ADMISSION_getTemplateFolderId_();

  // コピー元とコピー先が同じフォルダではないか確認
  if (clientParentFolderId === templateFolderId) {
    throw new Error(
      'コピー元とコピー先に同じフォルダが設定されています。'
    );
  }

  return {
    clientParentFolderId: clientParentFolderId,
    templateFolderId: templateFolderId
  };
}


/**
 * 入会処理に必要な2つのDriveフォルダを取得する
 *
 * @return {{
 *   clientParentFolder: GoogleAppsScript.Drive.Folder,
 *   templateFolder: GoogleAppsScript.Drive.Folder
 * }}
 */
function ADMISSION_getRequiredFolders_() {
  const folderIds = validateFolderIds_();

  try {
    const clientParentFolder =
      DriveApp.getFolderById(
        folderIds.clientParentFolderId
      );

    const templateFolder =
      DriveApp.getFolderById(
        folderIds.templateFolderId
      );

    return {
      clientParentFolder: clientParentFolder,
      templateFolder: templateFolder
    };
  } catch (error) {
    throw new Error(
      '入会処理に必要なDriveフォルダへ接続できません。' +
        'Script Propertiesとアクセス権を確認してください。'
    );
  }
}


/**
 * 2つのフォルダ設定が登録されているかだけを確認する
 *
 * @return {boolean} 設定済みならtrue
 */
function ADMISSION_checkFolderProperties() {
  validateFolderIds_();

  console.log(
    '入会処理に必要なDriveフォルダ設定は登録済みです。'
  );

  return true;
}


/**
 * 2つのDriveフォルダへ読み取り専用で接続確認する
 *
 * @return {boolean} 接続できたらtrue
 */
function ADMISSION_checkFolderConnections() {
  ADMISSION_getRequiredFolders_();

  console.log(
    '入会処理に必要なDriveフォルダへの接続確認に成功しました。'
  );

  return true;
}


/**
 * ==========================================
 * 初回権限確認用
 * ==========================================
 */

/**
 * 初回のみApps Script画面から実行し、
 * Google Driveへのアクセスを許可するための関数
 */
function authorizeDriveAccess() {
  ADMISSION_getRequiredFolders_();

  console.log(
    '入会処理に必要なDriveアクセスを確認しました。'
  );
}
