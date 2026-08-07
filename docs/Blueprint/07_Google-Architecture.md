Chapter 07 - Google Architecture

Status: DraftVersion: 1.0Scope: KUROKO OS Phase2

1. Purpose

この章では、KUROKO OSにおけるGoogle基盤の正式な役割と構造を定義する。

対象:

Google Spreadsheet

Google Apps Script

Google Drive

Google Calendar

Google Forms

Google Cloud（必要時）

外部サービスとのGoogle側接続

Google基盤はKUROKO OSのバックエンドとして機能する。

基本構造:

External Service / User Input
        ↓
Google Apps Script
        ↓
Google Spreadsheet
        ↓
Google Apps Script
        ↓
Notion

ファイル:

External File
↓
Processing Layer
↓
Google Drive
↓
SpreadsheetへID / URL保存
↓
Notionへ表示

2. Core Responsibility

KUROKO OSでは以下の役割分担を採用する。

システム

役割

Google Spreadsheet

正式な構造化データ

Google Apps Script

自動処理・同期・連携

Google Drive

ファイル本体

Google Calendar

日時・予定

Google Forms

入力・回答収集

Google Cloud

GASで扱いにくい処理の補助

Notion

人が見る・操作するUI

GitHub

コードと設計書の管理

基本原則:

Database
↓
Automation
↓
Interface

KUROKO OSでは原則、

Spreadsheet
↓
GAS
↓
Notion

を採用する。

3. Current System Classification

この章では仕様を以下に分類する。

Current

すでにPhase1で本番稼働しているもの。

Approved Target

Phase2で実装することが決定しているもの。

Idea

将来構想。Codexは実装しない。

Out of Scope

今回のPhase2では対象外。

4. Google Spreadsheet Architecture

4.1 Role

Google Spreadsheetは、KUROKO OSにおける正式な構造化データの保存場所。

主な用途:

クライアント基本情報

ステータス

回答データ

セッション情報

サポート履歴

外部ID

同期状態

自動処理状態

エラー情報

集計値

NotionはSpreadsheetの代替DBではない。

5. Current Client Master

Status: Current

既存Phase1では「クライアントマスター」が主要な親データとして使用されている。

現在確認済みの主要列:

Column

Current Role

B

初期反映処理ステータス

C

入会処理ステータス

F

氏名

G

コース

K

開始日

M

メールアドレス

Q

毎日ワークフォームURL

R

サポート日報ID

既存GASは固定列に依存している。

そのためPhase2移行時も、

既存列を削除しない

勝手に列位置を変更しない

ヘッダー名だけで安全と判断しない

現行処理を確認せずに再設計しない

ことを必須とする。

6. Existing Phase1 Modules

Status: Current

現時点で完成・稼働している主要GASモジュール:

00 Common

共通処理。

責務:

共通定数

共通関数

安全な処理

共通ログ等

01 Enrollment Operation

入会オペレーション。

現在の主な動作:

Client Master
C = 実行
↓
個別クライアントフォルダ作成
↓
サポート日報作成
↓
毎日ワークフォーム作成
↓
必要情報保存
↓
C = 完了

Current。

Phase2でも既存処理を破壊しない。

02 Initial Reflection Operation

初回反映オペレーション。

Current。

クライアント情報をサポート日報へ反映する。

主な対象:

氏名

開始日

コース

メールアドレス

カレンダー

契約期間に応じたカレンダー期間:

3ヶ月: 90日

6ヶ月: 180日

03 Initial Interview Reflection

初回ヒアリング回答を、

Client Master

Support Diary内「初回ヒアリング」

へ反映する。

Current。

既存トリガー:

5時

12時

18時

既存本番処理を維持する。

04 Daily Work Integration

Current。

毎日ワーク回答をクライアント別日報へ反映。

現行仕様:

朝5時の設定処理

1分ポーリング

Day 1–30

Day 31–60

Day 61–90

回答識別キーによる重複防止

部分一致による回答項目判定

既存処理の詳細は現行コードおよび既存docsをCurrent referenceとする。

05 Monthly Questionnaire Reflection

Current。

対象例:

代謝チェック

部位測定

回答数を基準に、

初回

1回目

2回目

3回目

へ反映。

既存実装をPhase2設計だけを理由に変更しない。

7. Spreadsheet Data Dictionary

Status: Draft

Phase2では、既存「クライアントマスター」の全列を正式なデータ辞書として整理する。

各列は最低限以下を定義する。

項目

内容

Column

列記号

Physical Name

現在のヘッダー

Logical Name

Blueprint上の正式名称

Type

Text / Date / URL / Status等

Required

必須か

Owner

正式所有元

Read By

読み取る機能

Written By

更新する機能

Editable

手動編集可否

Sensitive

個人・健康情報区分

Deprecated

廃止予定か

全列辞書が完成するまで、既存列再編を行わない。

8. Client ID Introduction

Status: Approved Target

Phase2ではClient IDを導入する。

形式:

K-0001
K-0002
K-0003

生成:

Google Apps Script

ルール:

一意

再利用禁止

発行後変更禁止

新規クライアントは必ず採番

氏名は表示用途のみ

移行期間:

Client IDあり
↓
Client ID照合

Client IDなし旧データ
↓
氏名照合

旧データ移行完了後、氏名照合をDeprecatedとする。

9. Phase2 Spreadsheet Target

Status: Approved Target

Phase2では、既存Client Masterを中心に、以下の構造化データをGoogle側で管理する。

対象:

Clients

Program

Session Record

Support Log

各種外部ID

同期状態

処理状態

Session Masterについては、Spreadsheet / Notionどちらを正式所有元にするか未確定。

10. Google Apps Script Architecture

10.1 Role

GASはKUROKO OSの主要な自動処理・連携エンジン。

GASはデータそのものの正式保存場所ではない。

処理結果はSpreadsheet等へ記録する。

11. GAS Design Principles

全GASは以下を守る。

既存機能を壊さない

1人のエラーで全体停止しない

二重処理を防止する

処理は冪等に設計する

LockServiceを使用する

固定値は可能な限り定数化する

Script Propertiesへ機密値を保存する

APIキーをコードへ直書きしない

詳細ログを残す

部分失敗を区別する

再処理可能にする

関数名・モジュール名を明確にする

機能専用プレフィックスを使用する

AIが読んでも責務が理解できる構造にする

12. GAS Module Architecture

Status: Approved Target

Phase2では、機能単位でモジュールを分離する。

想定モジュール:

Core Module
Client Module
Notion Module
Session Module
Support Module
Drive Module
Calendar Module
Forms Module
External Integration Module
AI Module
Logging Module

既存の 00_共通.gs ～ 05_...gs を即座に再編しない。

まず新機能からモジュール化し、既存機能は安全確認後に段階的に整理する。

13. Processing Pattern

基本処理:

Trigger / Event
↓
Lock取得
↓
対象データ取得
↓
Validation
↓
未処理判定
↓
処理
↓
結果保存
↓
同期
↓
ログ
↓
Lock解放

14. Idempotency

Status: Approved Target

すべての自動処理は可能な限り冪等にする。

同じ処理が複数回実行されても、

二重フォルダ

二重Session

二重Support Log

二重フォーム

二重Notion Page

を作成しない。

主な重複防止キー:

Client ID

Session Record ID

Support Log ID

External Reservation ID

Form Response ID

Calendar Event ID

Zoom Meeting UUID

Notion Page ID

15. Processing Lock

Status: Current / Approved Target

並行処理による重複を防ぐためLockServiceを使用する。

必要に応じて、

Script Lock

User Lock

Document Lock

を選択する。

Phase2新規処理ではロック設計を必須とする。

16. Trigger Architecture

16.1 Current Triggers

Status: Current

既存GASには複数の時間ベーストリガーが存在する。

例:

初回ヒアリング: 5時 / 12時 / 18時

Daily Work: 朝5時設定

Daily Work: 1分ポーリング

その他既存自動処理

正式なCurrent Trigger一覧は、

docs/00_トリガー一覧.md

を参照する。

Blueprint移行完了までは同文書をCurrent referenceとする。

16.2 Target Trigger Principle

Status: Approved Target

優先順位:

Event-driven
↓
Scheduled Polling
↓
Manual Execution

可能であればイベント駆動を優先する。

ただし、外部サービスの制約や安定性を考慮し、ポーリングの方が安全な場合はポーリングを採用する。

17. Google Drive Architecture

17.1 Role

Google Driveはファイル本体を保存する正式なファイルストレージ。

保存対象例:

クライアント個別ファイル

日報

PDF

写真

資料

Zoom録画

将来のレポート

Spreadsheet / Notionにはファイル本体ではなく、

File ID

Folder ID

URL

を保存する。

18. Current Client Folder

Status: Current

Phase1の入会処理でクライアント別フォルダを自動作成している。

既存フォルダ構成をPhase2のために即時変更しない。

Phase2で必要なフォルダは既存構造へ追加する方針を基本とする。

19. Target Client Folder Structure

Status: Approved Target / Draft Detail

将来候補:

K-0001_クライアント名
│
├── 既存ファイル
│
└── Session Archive
    ├── 2026-09-01_初回面談
    ├── 2026-09-15_栄養面談
    └── ...

実際のフォルダ名称は既存構造を確認してから確定する。

Client ID導入後は、フォルダをClient IDで識別可能にする。

20. Session Recording Archive

Status: Approved Target

Zoomクラウド録画をクライアント別Google Driveへ保存する構想を採用する。

想定:

Zoom Cloud Recording
↓
Transfer Processing
↓
Google Drive
↓
SpreadsheetへFile ID / URL保存
↓
Notion表示

録画はセッション実施証明としても利用する。

21. Large File Transfer

Status: Technical Validation Required

GASのみで大容量Zoom録画を直接転送する方式は採用確定しない。

動画サイズが数百MBになるため、実装時に以下を検証する。

候補:

Google Cloud Run

Google Cloud Functions等

その他Google側実行環境

代替転送方式

ローカルPC依存方式は第一選択としない。

パソコンが停止していても動作可能なクラウド方式を優先検証する。

22. Recording Retention

Status: Approved Target / Detail Draft

Google Driveの録画は原則1年間保存する構想。

基本:

保存
↓
約11か月
↓
削除予定
↓
12か月
↓
最終確認
↓
削除

初期実装では完全自動削除まで実装しない。

まず、

保存日

削除予定日

削除対象

削除保留

削除済み

を管理可能な構造を用意する。

23. Google Calendar Architecture

23.1 Role

Google Calendarは予定・日時を管理する。

CalendarはSession Recordの正式な業務記録ではない。

24. Current Calendar Usage

Status: Current

既存KUROKO OSでは、

サポート日報内カレンダー表示

祝日判定

開始日からのDay管理

等でCalendar関連処理が存在する。

既存動作を維持する。

25. Session Calendar Target

Status: Approved Target

Phase2ではSession RecordとGoogle Calendarを接続する。

想定情報:

開始日時

終了日時

クライアント

Session Type

Zoom URL

Google Calendar Event ID

役割分担:

Google Calendar
= 時間・予定

Session Record
= 業務・実績

26. Calendar Event ID

Status: Approved Target

Google Calendar Event IDをSpreadsheetへ保存する。

目的:

日程変更

キャンセル

更新

重複防止

Session Record照合

イベントタイトルだけで照合しない。

27. Google Forms Architecture

27.1 Role

Google Formsは構造化データを収集する入力UI。

回答後の正式データはSpreadsheetへ保存する。

28. Current Forms

Status: Current

現在利用している代表的フォーム:

初回ヒアリング

毎日ワーク

代謝チェック

部位測定

Phase1の既存フォーム構造・回答シートをPhase2の都合で勝手に変更しない。

29. Client ID in Forms

Status: Approved Target

将来的にフォーム回答をClient IDで特定できる構造へ移行する。

理想:

Client-specific Form / Prefilled Information
↓
Client ID
↓
Response
↓
GAS
↓
Client特定

移行期間は旧氏名照合を併用可能とする。

30. Form Response Identification

Status: Current / Approved Target

回答の二重処理を防ぐため、回答固有キーを保存する。

候補:

Timestamp + Form Response ID

Native Response ID

Existing KUROKO-specific answer key

機能ごとに一意性を保証する。

31. Notion Synchronization

Status: Approved Target

Google側からNotionへ必要情報を同期する。

基本:

Spreadsheet
↓
GAS
↓
Notion API

Notionから修正する場合:

Notion
↓
GAS / Integration
↓
Spreadsheet
↓
正式更新

Notion側変更を直接他サービスへ連鎖させず、原則としてSpreadsheetへ一度反映する。

32. Notion Page ID

Status: Approved Target

各主要レコードについてNotion Page IDをGoogle側に保持する。

対象例:

Client

Session Record

Support Log

Program

Session Master

目的:

更新対象を確実に特定

重複ページ防止

名前変更の影響回避

33. Notion Sync Loop Prevention

Status: Required / Draft Detail

双方向同期時は無限ループを防止する。

必要情報候補:

Updated Source

Last Sync At

Last External Updated At

Sync Lock

Sync Hash

具体方式はNotion Architectureおよび実装設計で確定する。

34. External Reservation Architecture

Status: Approved Target / Technical Detail Draft

現時点では予約入口としてL Messageを想定する。

ただし、L Message固有仕様へKUROKO OS本体を依存させない。

内部では、

Reservation Source
External Reservation ID
Reservation Start
Reservation End
Client ID
Session Type

などの共通形式へ変換する。

将来UTAGE等へ変更しても、Session Recordの基本構造を変更しない。

35. L Message

Status: Current Channel / Phase2 Integration Draft

L Messageは現在の主要コミュニケーション・予約チャネル。

Phase2では、

予約

キャンセル

必要な識別情報

をKUROKO OSへ連携することを検討する。

正式API / Webhook利用方式は技術確認後に確定。

36. Zoom Architecture

36.1 Role

Zoomはオンラインセッション実施基盤。

KUROKO OSではZoomを正式データベースとして使用しない。

37. Zoom URL

Status: Current

同じZoom URLを複数のセッションで使用する運用がある。

そのため、Zoom URLだけでセッションを識別しない。

38. Zoom Meeting UUID

Status: Approved Target

開催回ごとの識別にZoom Meeting UUID等の実施単位IDを利用する構想。

用途:

Session Record照合

録画照合

重複防止

Driveアーカイブ

正式API仕様は実装前に確認する。

39. Zoom Completion Evidence

Status: Approved Target

予約終了後、

キャンセルなし
+
該当Zoom録画あり
=
Session 実施済み

録画なし:

要確認

録画忘れ:

人が確認
↓
手動で実施済み

録画なしだけを理由に無断欠席へ自動遷移しない。

40. Zoom Recording Matching

Status: Draft

照合候補:

Session Record ID

Client ID

予約日時

Zoom Meeting UUID

Recording Start Time

Google Calendar Event

External Reservation ID

表示名だけで照合しない。

複数候補がある場合は自動確定せず要確認とする。

41. Error Handling

Status: Approved Target

Google系自動処理は1件のエラーで全体停止させない。

基本:

try
↓
対象処理
↓
success

catch
↓
error log
↓
対象のみError / Retry
↓
次レコードへ

42. Retry Policy

Status: Draft

エラーを以下に分類する。

Retryable

例:

一時API障害

Timeout

Rate Limit

一時的なネットワーク障害

自動再試行。

Manual Review

例:

Client不明

複数候補

必須ID欠落

データ矛盾

人が確認。

Fatal

例:

認証設定不備

必須設定欠落

システム全体に影響する構成エラー

処理停止＋管理者確認。

43. Logging

最低限記録する。

Field

Purpose

Timestamp

発生日時

Module

モジュール

Function

関数

Client ID

対象Client

Record ID

対象Record

Result

Success / Error等

Error Code

エラー分類

Retry

再試行状態

ログへ不要な個人情報・健康情報本文を保存しない。

44. Script Properties

Status: Current / Required

以下はScript Properties等の安全な設定領域へ保持する。

API Token

Secret

Database ID

Configuration ID

Environment-specific values

コード直書きを禁止する。

GitHubへ秘密情報をPushしない。

45. Environment Strategy

Status: Draft

将来的には、

Production

Test / Development

を分けることを推奨。

Phase2初期でどこまで環境分離するかは実装計画時に決定する。

本番データを使った危険なテストを避ける。

46. GitHub and GAS

Status: Current / Approved Target

GitHubはコードの正式管理場所。

既存:

clasp同期

GitHub repository

GAS source

docs

Blueprint

Phase2でも継続する。

理想フロー:

Blueprint Approved
↓
Codex Implementation
↓
Local / VS Code
↓
Git diff review
↓
Test
↓
Git commit
↓
clasp / deployment

47. Codex Implementation Rules

CodexはGoogle Architectureに関して以下を守る。

Approved仕様のみ実装する

Currentコードを最初に読む

既存処理を推測で削除しない

変更前に影響範囲を確認する

固定列依存を把握する

Script Propertiesを維持する

既存トリガーを勝手に削除しない

新しいTrigger重複を防ぐ

必ず差分を提示する

可能ならテストを追加する

Blueprintとコードの差分を報告する

48. Current Documents

Blueprint移行中は以下の既存文書をCurrent referenceとして利用する。

docs/00_システム構成.md

docs/00_データフロー.md

docs/00_トリガー一覧.md

README.md

AGENTS.md

BlueprintがApprovedになった仕様についてはBlueprintを優先する。

既存文書は勝手に削除しない。

49. Migration Strategy

Phase1 → Phase2は段階移行とする。

Current Phase1
↓
Blueprint Approved
↓
新規Phase2機能追加
↓
既存システムと並行運用
↓
Test Clients
↓
検証
↓
全Clientへ展開
↓
旧処理Deprecated

一括置換しない。

50. Open Decisions

Google Architectureの未確定事項:

Spreadsheet

クライアントマスター全列データ辞書

Client IDを追加する列

Session Record保存シート構造

Support Log保存シート構造

Program保存構造

Session Masterの正式所有元

GAS

Phase2の正式ファイル構成

新旧GASモジュール移行方針

再試行回数

ログ保存場所

Production / Test分離

Drive

Session Archive正式フォルダ構成

Zoom録画転送方式

録画削除処理

保存容量監視方式

Calendar

Session作成元

L MessageとCalendarの責任分担

日程変更同期方式

キャンセル同期方式

Forms

Client IDを回答へ渡す正式方法

既存フォーム移行方法

Notion

Notion → Google変更検知方式

Webhook / Polling

競合解決

削除同期

Loop Prevention

L Message

予約API / Webhook仕様

Client特定方法

キャンセル取得方法

Zoom

録画取得API

録画照合アルゴリズム

録画完成待機時間

複数録画処理

51. Approval Conditions

この章を Approved に変更する条件:

Current GAS構造確認完了

Client Master全列辞書完成

Client ID追加位置確定

Notion同期方式確定

Session Record保存構造確定

Support Log保存構造確定

Calendar同期方式確定

L Message接続方式確認

Zoom技術検証方針確定

Codexレビュー完了

プロダクトオーナー承認

条件達成後:

Draft
↓
Approved
↓
Implementation
↓
Implemented