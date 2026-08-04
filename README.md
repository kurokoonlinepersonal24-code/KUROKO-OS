# KUROKO-OS

KUROKO-OSは、クライアントの入会準備、初期情報の反映、毎日のワーク回答、月次アンケートの集計を自動化するGoogle Apps Scriptプロジェクトです。

中心となるデータはGoogleスプレッドシートの「クライアントマスター」です。Google Drive、Googleフォーム、Googleスプレッドシート、Googleカレンダー、Apps Scriptのインストール型トリガーを利用します。

> [!IMPORTANT]
> このリポジトリはNode.jsプロジェクトではありません。`package.json`やNode.jsのビルド処理はなく、`npm install`も不要です。ローカルとApps Scriptの同期にのみ`clasp`を使用します。

## 概要

KUROKO-OSは、クライアントマスターを起点に以下の業務を処理します。

1. テンプレートからクライアント専用のDriveフォルダ、毎日ワークフォーム、サポート日報を作成する。
2. 基本情報とカレンダー表示をサポート日報へ反映する。
3. 初回ヒアリングの回答をクライアントマスターとサポート日報へ反映する。
4. 毎日ワークの新規回答を1日目から90日目までの日報へ反映する。
5. 代謝チェックと部位測定の回答を月次比較欄へ反映する。

処理対象や進捗は、クライアントマスターの固定列、各機能の管理シート、処理履歴、ログによって管理されます。

## システム構成図

```mermaid
flowchart TD
    Master[クライアントマスター]
    Templates[Drive テンプレート]
    ClientFolder[クライアント専用フォルダ]
    DailyForm[毎日ワークフォーム]
    DailyResponses[毎日ワーク回答シート]
    HearingResponses[初回ヒアリング回答シート]
    MonthlyForms[代謝・部位測定フォーム]
    SupportReport[サポート日報]
    Triggers[Apps Scriptトリガー]

    Master -->|入会処理| Templates
    Templates --> ClientFolder
    ClientFolder --> DailyForm
    ClientFolder --> SupportReport
    Master -->|基本情報・カレンダー| SupportReport
    HearingResponses -->|初回ヒアリング反映| Master
    HearingResponses -->|初回ヒアリング反映| SupportReport
    DailyForm --> DailyResponses
    DailyResponses -->|毎日ワーク反映| SupportReport
    MonthlyForms -->|月次アンケート反映| SupportReport
    Triggers --> Master
    Triggers --> DailyResponses
    Triggers --> HearingResponses
    Triggers --> MonthlyForms
```

## ファイル構成

```text
KUROKO-OS/
├── .clasp.example.json
├── .clasp.json          # ローカル専用・Git対象外
├── .gitignore
├── AGENTS.md
├── README.md
├── appsscript.json
├── 00_共通.js
├── 01_入会オペレーション.js
├── 02_初回反映オペレーション.js
├── 03_初回ヒアリング反映オペレーション.js
├── 04_毎日ワーク回答連携.js
└── 05_月時アンケート反映オペレーション.js
```

## 各ファイルの役割

### `appsscript.json`

Apps Scriptのマニフェストです。V8ランタイム、タイムゾーン、例外ログなどを設定します。

### `.clasp.json`

ローカルディレクトリとApps Scriptプロジェクトを関連付ける`clasp`設定です。Apps ScriptのスクリプトIDや同期対象の拡張子を保持します。ローカル専用でGit管理対象外のため、Gitへ追加しないでください。

### `.clasp.example.json`

新しいPCや共同作業環境で`.clasp.json`を作成するためのサンプルです。実際のApps ScriptのスクリプトIDは含みません。

### `.gitignore`

認証ファイル、環境変数、ログ、一時ファイル、OS固有ファイル、エディタ設定などが誤ってGitへ追加されることを防ぎます。

### `AGENTS.md`

コード変更時の安全原則、Apps Script固有のルール、データ保護、確認手順、Git・clasp運用を定めた開発ルールです。

### `00_共通.js`

全機能で利用する共通設定を保持します。現在は、各シートの1行目を見出し行として扱う`HEADER_ROW`を定義しています。

### `01_入会オペレーション.js`

クライアントマスターの入会処理を起点に、テンプレートフォルダを複製します。クライアント専用フォルダ、毎日ワークフォーム、サポート日報を作成し、それぞれのURLをマスターへ記録します。

主な実行関数：

- `handleClientMasterEdit(e)`：インストール型編集トリガーから実行
- `authorizeDriveAccess()`：初回のDrive権限承認に使用

### `02_初回反映オペレーション.js`

クライアント名、コース名、開始日、メールアドレスをサポート日報へ反映します。日報の既存カレンダーに土日祝日の色分けと当日の強調表示も設定します。

主な実行関数：

- `handleInitialReflectionEdit(e)`：インストール型編集トリガーから実行
- `refreshAllClientCalendarsDaily()`：全クライアントのカレンダー表示を更新
- `setupDailyCalendarRefreshTrigger()`：毎日実行するトリガーを設定

### `03_初回ヒアリング反映オペレーション.js`

初回ヒアリングのフォーム回答を氏名で照合し、クライアントマスター、サポート日報の「記録ダッシュボード」、および「初回ヒアリング」シートへ反映します。

主な実行関数：

- `HEARING_runInitialHearingReflection()`：対象クライアントの回答を反映
- `HEARING_checkLayoutOnly()`：書き込み前に日報レイアウトを確認
- `HEARING_setupTimeTriggers()`：定時実行トリガーを設定
- `HEARING_deleteTimeTriggers()`：機能専用トリガーを削除

### `04_毎日ワーク回答連携.js`

クライアントごとのフォーム回答用スプレッドシートを準備し、新規回答を定期的に確認します。回答をサポート日報の「1〜30日」「31〜60日」「61〜90日」へ順番に反映します。

設定、反映履歴、処理ログは`DWV3_`で始まる専用管理シートへ保存します。

主な実行関数：

- `DWV3_initialize()`：管理シートなどを初期化
- `DWV3_setupTriggers()`：毎朝の設定処理と1分ごとの確認処理を設定
- `DWV3_checkTriggers()`：専用トリガーの状態を確認
- `DWV3_runSetupNow()`：設定処理を手動実行
- `DWV3_pollNow()`：新規回答の確認を手動実行
- `DWV3_testDryRun()`：書き込みを行わず回答と日報項目の照合を確認

### `05_月時アンケート反映オペレーション.js`

代謝チェックと部位測定フォームの回答を受け取り、開始日からの経過日数によって初回から3回目までを判定します。回答はサポート日報の「記録の比較」へ反映します。

ファイル名は「月時」ですが、コード内では月次アンケート連携として実装されています。

主な実行関数：

- `MA2_setup()`：管理シートとフォーム送信トリガーを設定
- `MA2_handleMetabolismSubmit(e)`：代謝チェックの送信時処理
- `MA2_handleBodyMeasurementSubmit(e)`：部位測定の送信時処理
- `MA2_importAllPastResponses()`：両フォームの過去回答を取り込み

## セットアップ

### 1. 前提環境を準備する

- Googleアカウント
- 対象のGoogle Drive、フォーム、スプレッドシートへの適切な権限
- Apps Scriptプロジェクト
- ローカル同期を行う場合のみ、Node.jsと`clasp` CLI

Node.jsはアプリケーションの実行には使いません。`clasp` CLIを動かすための実行環境としてのみ使用します。

### 2. Google側の資材を確認する

以下が現行コードの想定と一致していることを確認します。

- クライアントマスターのシート名と列配置
- テンプレート用Driveフォルダ
- 初回ヒアリング回答スプレッドシート
- 代謝チェックと部位測定のGoogleフォーム
- 各クライアントのサポート日報のシート名、セル、結合状態、数式

Google資源IDを変更する場合は、関連機能への影響を確認してから設定を更新してください。

### 3. Apps Scriptへコードを配置する

既存のApps Scriptプロジェクトを使用する場合は、`.clasp.example.json`を`.clasp.json`として複製し、`scriptId`へ自分が使用するApps ScriptのスクリプトIDを設定します。`.clasp.json`はローカル専用であり、Gitへ追加しないでください。

Windows PowerShellでの複製例：

```powershell
Copy-Item .clasp.example.json .clasp.json
```

設定後は`clasp status`で接続先が正しいことを確認してから、`clasp pull`または`clasp push`を実行します。

コードを反映する前に、Apps Script側とローカル側のどちらが最新版かを確認してください。`clasp pull`と`clasp push`はいずれも既存コードを上書きする可能性があります。

### 4. 権限を承認する

Apps Scriptエディタから、必要な初期化関数を1つずつ実行し、Spreadsheet、Drive、Form、Calendar、外部スプレッドシートへのアクセスを承認します。

最初に`authorizeDriveAccess()`を実行すると、入会処理で必要なDriveアクセスを確認できます。

### 5. 初期化とトリガーを設定する

運用する機能に応じて、以下を個別に実行します。

1. `setupDailyCalendarRefreshTrigger()`：カレンダーの日次更新
2. `HEARING_checkLayoutOnly()`：初回ヒアリングのレイアウト確認
3. `HEARING_setupTimeTriggers()`：初回ヒアリングの定時反映
4. `DWV3_initialize()`：毎日ワーク連携の初期化
5. `DWV3_setupTriggers()`：毎日ワーク連携の定期実行
6. `MA2_setup()`：月次アンケートの初期化と送信時トリガー

既存トリガーとの重複、実行関数、実行頻度をApps Scriptの「トリガー」画面で確認してください。

### 6. 安全に動作確認する

本番データを書き換える前に、以下を確認します。

1. 対象のテストクライアントとマスター行を確認する。
2. `HEARING_checkLayoutOnly()`でヒアリングシートの配置を確認する。
3. `DWV3_testDryRun()`で毎日ワークの質問照合を確認する。
4. Apps Scriptの実行ログと各機能の処理ログシートを確認する。
5. 書き込み先に数式や保護対象セルがないことを確認する。

## claspで同期する手順

### claspを準備する

```powershell
npm install -g @google/clasp
clasp login
```

`clasp login`で生成される認証情報はリポジトリへ追加しないでください。`.clasprc.json`は`.gitignore`の対象です。

### 新しいPCで接続設定を作成する

`.clasp.example.json`をローカル専用の`.clasp.json`として複製します。

```powershell
Copy-Item .clasp.example.json .clasp.json
```

複製した`.clasp.json`の`scriptId`へ、自分が接続するApps ScriptのスクリプトIDを設定します。実IDを設定した`.clasp.json`はGitへ追加しないでください。

### 既存のローカル作業フォルダを確認する

```powershell
clasp status
```

`.clasp.json`の同期先が正しいことを確認します。接続先を確認できるまでは、`clasp pull`や`clasp push`を実行しないでください。

### Apps Script側から取得する

```powershell
clasp pull
```

`clasp pull`はローカルファイルを更新する可能性があります。実行前に`git status`と差分を確認し、未コミット変更がある場合は実行しないでください。

### ローカルからApps Scriptへ反映する

```powershell
clasp push
```

`clasp push`はApps Script上のコードへ反映されます。実行前に対象ファイル、差分、同期先の`scriptId`を確認し、明示的な承認を得てください。

### Apps Scriptエディタを開く

```powershell
clasp open
```

反映後はApps Scriptの実行ログ、トリガー、対象スプレッドシートを確認します。

## 運用ルール

- 作業開始時に`git status`を確認し、既存の変更を把握する。
- 修正前に対象ファイル、変更内容、影響範囲、リスクを整理する。
- ユーザーの承認前にファイルを変更しない。
- 固定列、シート名、セル位置、ステータス値を無断で変更しない。
- 本番データを使った破壊的テストを行わない。
- 可能な場合はドライラン、読み取り専用確認、テスト関数を優先する。
- `clasp pull`、`clasp push`、Gitコミット、Gitプッシュは事前確認後に実行する。
- 詳細な開発・運用ルールは`AGENTS.md`に従う。

## 注意事項

### Google Apps Scriptのグローバル名前空間

同一Apps Scriptプロジェクト内のJavaScriptファイルは、グローバル名前空間を共有します。新しい関数、定数、変数には機能専用のプレフィックスを付けてください。

- 初回ヒアリング：`HEARING_`
- 毎日ワーク：`DWV3_`
- 月次アンケート：`MA2_`
- 初回反映：`REFLECTION_`または`Reflection`

### 固定レイアウトへの依存

クライアントマスターとサポート日報は、固定された列、シート名、セル位置、結合セル、数式に依存します。レイアウトを変更する場合は、関連するすべての処理を先に確認してください。

### 個人情報と健康情報

クライアント名、メールアドレス、住所、緊急連絡先、健康情報、フォーム回答を取り扱います。ログへの出力は必要最小限とし、Google Driveとスプレッドシートの共有範囲を定期的に確認してください。

### Google資源ID

Apps Script、フォーム、スプレッドシート、DriveフォルダのIDは認証情報ではありませんが、対象資源を識別できる情報です。リポジトリの公開範囲とGoogle側のアクセス権を適切に管理してください。

### 実行時間とAPI制限

Apps Scriptには実行時間、トリガー数、Spreadsheet・Drive・Formサービスなどの利用上限があります。セル単位の読み書きを増やさず、配列による一括処理を優先してください。

## ライセンス

現時点ではライセンスが指定されていません。利用、複製、変更、再配布の条件については、プロジェクト管理者へ確認してください。

## 今後追加予定

以下は今後の改善候補です。実施時期や仕様は未確定です。

- Google資源IDのScript Propertiesへの集約
- 自動テストまたはローカルで検証可能なテスト構成
- 本番書き込みを行わないドライラン機能の拡充
- ログとエラー監視の標準化
- セットアップ時の設定検証機能
- 運用手順と障害対応手順の追加
- 質問項目や日報レイアウト変更時の影響確認ツール

## 開発ポリシー

- 既存機能を壊さないことを最優先とする。
- 1機能1ファイルを基本とし、責務を明確にする。
- 機能専用プレフィックスを使い、Google Apps Scriptのグローバル名前衝突を避ける。
- 二重実行の可能性がある処理では`LockService`を使用する。
- 処理の開始、成功、スキップ、警告、エラーを追跡できるログを残す。
- 処理の意図や運用上の注意点が伝わるコメントを十分に残す。
- 利便性よりもデータ保護と運用上の安全性を優先する。
