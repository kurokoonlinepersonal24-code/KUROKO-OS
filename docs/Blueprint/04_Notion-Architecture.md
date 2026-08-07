Chapter 04 - Notion Architecture

Status: DraftVersion: 1.0Scope: KUROKO OS Phase2

1. Purpose

この章では、KUROKO OSにおけるNotionの正式な役割・DB構造・ページ構成・権限・同期方針を定義する。

NotionはKUROKO OSの主要な運営UIである。

Notionの目的は、複雑なGoogle側の処理やデータ構造を人に意識させず、

今日何をするか

クライアントの現在地

過去の支援履歴

次に必要な対応

を短時間で把握できる状態を作ることである。

Notionは原則として正式な構造化データの所有元ではない。

正式データはGoogle Spreadsheetに保持し、Notionは表示・操作UIとして利用する。

2. Core Principle

Notionの基本役割:

Google Spreadsheet
        ↓
       GAS
        ↓
      Notion
        ↓
      Human

Notionから手動操作する場合:

Human
↓
Notion
↓
GAS / Integration
↓
Google Spreadsheet
↓
正式データ更新

Notionから直接各外部サービスへ処理を連鎖させることは原則避ける。

一度Google側の正式データへ反映してから、必要な後続処理を行う。

3. Notion Interface Layers

KUROKO OSでは、Notionを以下の3階層で構成する。

1. KUROKO運営トップページ
        ↓
2. 運営者用クライアントページ
        ↓
3. Client Portal

4. KUROKO Operational Dashboard

Status: Approved Target

4.1 Role

KUROKO運営者が最初に開くトップページ。

目的:

今日やることを把握する

セッション予定を把握する

要確認案件を把握する

各クライアントへすぐ移動する

運営上の異常を見つける

4.2 Information Priority

表示順は以下を基本とする。

1. 今日やること
2. 今日のセッション
3. 要確認
4. クライアント状況
5. 運営状況
6. AI / Knowledge情報

4.3 Today's Actions

表示候補:

LINE返信

セッションあり

要確認

運営タスク

食事添削は独立項目にせず、運営タスクに含める。

4.4 Today's Sessions

Session Record DBから本日分を表示する。

表示候補:

クライアント

時刻

セッション名

ステータス

4.5 Needs Review

以下を集約する。

例:

Session Record = 要確認

同期エラー

未処理

手動確認必要

その他例外処理

4.6 Client Overview

Clients DBの主要情報を一覧表示する。

例:

クライアント名

コース

ステータス

開始日

次回セッション

経過日数

4.7 Future Information Block

将来的に以下を表示可能とする。

AI最新栄養情報

最新論文

KUROKO Brain更新

運営アラート

初期実装では必須としない。

5. Primary Notion Databases

Phase2の主要DB:

Clients DB

Program DB

Session Master DB

Session Record DB

Support Log DB

初期Phase2では、この5DBを中心構造とする。

6. Clients DB

Status: Approved Target / Detail Draft

6.1 Role

クライアント1人につき1レコードを持つ親DB。

Clients DBの各レコードは、運営者用クライアントページとして機能する。

正式なプロパティ仕様はDatabase Architectureを参照する。

6.2 Relation

Clients DBは以下とRelationを持つ。

Program DB

Session Record DB

Support Log DB

6.3 Internal Client Page

各Clientページは以下の順番で構成する。

A. Header
B. Today's Actions
C. Client Summary
D. Current Status
E. Session Record
F. Support Log
G. Daily / Health Data
H. Files / Archive
I. AI Support（将来）

7. Internal Client Page - Header

Status: Approved Target

表示:

クライアント名

現在コース

開始日

経過日数

次回セッション日時

ステータス

初期表示では担当者を表示しない。

8. Internal Client Page - Today's Actions

Status: Approved Target

表示候補:

LINE返信

セッションあり

要確認

運営タスク

目的:

ページを開いた瞬間に、

「このクライアントに今日何をすべきか」

を把握できる状態にする。

9. Client Summary

Status: Approved Target

クライアントを支援するうえで重要な定性的情報を簡潔に表示する。

例:

生活背景

仕事・家庭状況

行動傾向

サポート上の注意点

効果的な声かけ

現在の大きな課題

Client Summaryは運営専用。

Client Portalへ直接公開しない。

10. Current Status

Status: Approved Target

Current Statusは、クライアントの現在地を短時間で把握するためのエリア。

10.1 Goals

表示:

目標体重

なりたい姿

ありたい姿

10.2 Psychological Status

表示:

自己評価

満足度平均

10.3 Weight

表示:

1日ごとの体重

体重推移

1週間平均体重

月平均体重

月ごとの最大体重

月ごとの最低体重

10.4 Body

表示:

現在BMI

10.5 Health

表示候補:

代謝チェック点数

血液検査

睡眠時間

歩数

睡眠時間・歩数はデータがあるクライアントのみ表示する。

11. Session Record Display

Status: Approved Target

各Internal Client Pageでは、該当クライアントのSession Recordのみ表示する。

表示順:

新しい順

主要表示項目:

予約日時

セッション名

ステータス

動画

セッションまとめ

詳細ページでは以下を表示する。

A. 基本情報

クライアント

セッション名

セッション種類

セッション回数

担当者

予約日時

ステータス

B. 実施・アーカイブ

要確認理由

アーカイブフォルダ

動画

C. セッション内容

セッションまとめ

人の補足メモ

D. 運営対応

運営側の対応

内容確認済み

E. 関連情報

Clients DB

Session Master DB

Support Log DB

12. Session Record Status

Status: Approved

Notion上の正式表示ステータス:

予約済み

実施済み

要確認

キャンセル

無断欠席

ステータス数を増やさないことを基本とする。

13. Session Master DB

Status: Approved Target

13.1 Role

セッションの標準テンプレートを管理する。

登録済み:

契約面談（60分）

初回面談（90分）

栄養面談（45分）

トレーニングセッション（40分）

ショート面談（15分）

卒業面談（60分）

13.2 Core Information

初期:

名前

面談種類

所要時間

担当者

将来:

面談マニュアル

使用資料

AI指示

チェックリスト

13.3 Relationship

Session Master DB

↓

Session Record DB

Master変更によって過去Recordが不自然に変化しないよう、実施時点情報はSession Recordへコピー保存する。

14. Program DB

Status: Approved Target / Detail Draft

14.1 Role

KUROKOのプログラム・コースマスター。

主な情報:

Program名

契約期間

価格

ステータス

対象Session Master

Clients DBとRelationを持つ。

15. Support Log DB

Status: Approved Target

15.1 Role

KUROKOで行ったすべてのサポート履歴を時系列管理する。

初期Support Type:

LINE

食事添削

電話

面談

トレーニング

その他

15.2 Display

Internal Client Pageでは、新しい順で表示する。

主要表示:

日時

種類

概要

Support Log DBそのものはClient Portalへ公開しない。

16. Notion Property Visibility

Notionのプロパティは3階層に分ける。

16.1 Daily Operational

運営者が普段見る。

例:

Client

Program

Status

Session Date

Summary

Next Session

Task

16.2 Administrative

必要な場合のみ見る。

例:

要確認理由

録画保存状態

同期状態

手動修正フラグ

16.3 System-only

通常ビューでは非表示。

例:

Client ID

Session Record ID

Support Log ID

Notion Page ID

Calendar Event ID

Drive Folder ID

Zoom UUID

Sync Status

Last Sync At

Processing Lock

Error Detail

17. Manual Edit Policy

Status: Approved Target

Notionは基本的に自動反映された情報を見るUI。

ただし、例外対応のため一部手動編集を許可する。

17.1 Manual Editable Candidates

Clients:

クライアント名

Program

ステータス

開始日

メール

クライアントサマリー

目標体重

なりたい姿

ありたい姿

Session Record:

ステータス

Client

Session Master

予約日時

要確認理由

動画URL

セッションまとめ

人の補足メモ

運営側の対応

内容確認済み

Support Log:

Support Type

日時

Summary

Internal Note

17.2 Never Manually Edit

System ID

External ID

Notion Page ID

Drive ID

Calendar Event ID

Zoom UUID

Sync metadata

Processing Lock

18. Client Portal

Status: Approved Target / Detail Draft

18.1 Role

Client Portalは、クライアント本人へ必要な情報だけを提供する公開ページ。

Internal Client Pageとは明確に分離する。

目的:

自分の現在地を見る

変化を見る

セッション動画を見る

教材を見る

必要なフォームへ移動する

19. Client Portal Display Candidate

初期候補:

Dashboard

現在体重

目標体重

次回セッション

進捗

Weight

体重記録

体重推移

週間平均

月平均

Health

現在BMI

代謝チェック点数

血液検査の一部

測定データの一部

Session Archive

セッション名

日付

動画

クライアント向けまとめ

Materials

教材

PDF

動画

フォームリンク

20. Client Portal Never Public

以下は絶対にClient Portalへ表示しない。

Internal Client Summary

Support Log内部情報

人の補足メモ

運営側の対応

要確認理由

エラー情報

同期情報

システムID

内部AI分析

他クライアント情報

内部運営タスク

21. Permission Principle

Status: Required

クライアントは自分の情報だけ閲覧可能とする。

他クライアントの情報へアクセスできる構造を禁止する。

22. Client Isolation Acceptance Criteria

Client Portal実装時は以下を満たすこと。

他Clientのページへ移動できない

Relation経由で他Client情報が見えない

Linked Databaseで他Clientレコードが表示されない

検索から他Client情報へアクセスできない

内部DBそのものへアクセスできない

内部プロパティが公開されない

公開URLの誤共有で他Clientデータが露出しない

CodexはClient Portal実装前に権限構造をレビューする。

23. Public Field Allowlist

Status: Draft

Client Portalは「非公開項目を除外する」のではなく、

「公開してよい項目だけを明示する」

Allowlist方式を採用する。

初期Allowlist候補:

クライアント名

目標体重

現在体重

体重推移

現在BMI

代謝チェック点数

血液検査公開項目

次回セッション

Session Archive

教材

クライアント向けまとめ

正式AllowlistはClient Architectureで確定する。

24. Notion Relations

Status: Approved Target

主要Relation:

Program DB
    ↓
Clients DB
    ↓
Session Record DB
    ↑
Session Master DB
    ↓
Support Log DB

実際のRelation:

Clients ↔ Program

Clients ↔ Session Record

Clients ↔ Support Log

Session Record ↔ Session Master

Session Record ↔ Support Log

25. Rollup Principle

Rollupは必要最小限。

使用候補:

Clients DB:

次回セッション

セッション数

Support Log数

Program情報

Program DB:

Clients数

Session Master DB:

Session Record数

Rollupだけを正式データの所有元として扱わない。

26. Formula Principle

Formulaは表示・派生値に使用する。

例:

経過日数

現在の契約経過

表示ラベル

正式な履歴データをFormulaのみで管理しない。

27. Views

Status: Draft

各DBは目的別にビューを持つ。

27.1 Clients DB Views

候補:

Active Clients

Paused

Graduated

Needs Review

All Clients

Client Status確定後に正式化する。

27.2 Session Record Views

初期:

今日

今週

予約済み

要確認

実施済み

キャンセル

全件

27.3 Support Log Views

候補:

最新

Client別

Support Type別

27.4 Session Master Views

候補:

Active

All

27.5 Program Views

候補:

Active

Deprecated

All

28. Templates

Status: Approved Target / Detail Draft

Notion DBには必要なテンプレートを作成する。

28.1 Clients Template

ページ構成:

Header
Today's Actions
Client Summary
Current Status
Session Records
Support Logs
Health Data
Files
AI Support

28.2 Session Record Template

Basic Information
Archive
Session Content
Operational Response
Related Information

28.3 Session Master Template

将来的に:

Basic Information
Manual
Materials
AI Instructions
Checklist

29. Sync Architecture

Status: Approved Target / Technical Detail Draft

NotionとSpreadsheet間はIDで同期する。

名前だけで更新対象を特定しない。

29.1 Google → Notion

Spreadsheet Record
↓
Notion Page ID確認
↓
存在
→ Update

不存在
→ Create
↓
Notion Page ID保存

29.2 Notion → Google

手動編集可能項目のみ対象。

Notion Change
↓
Validation
↓
Spreadsheet Update
↓
正式データ更新

30. Sync Conflict

Status: Draft

競合時は原則Spreadsheetを正式データとして扱う。

ただし、Notionが正式な入力UIとなる項目では、正常なNotion変更をSpreadsheetへ反映する。

必要な同期メタデータ:

Last Sync At

Updated Source

External Updated At

Sync Status

詳細は実装前に確定する。

31. Empty Value Rule

Status: Required / Draft Detail

同期時に、

空欄

が、

未入力

削除要求

データなし

のどれを意味するかを項目ごとに定義する。

Codexは空欄を一律に「削除」と判断しない。

32. Delete Rule

Status: Draft

Notionページ削除とSpreadsheet行削除を自動同期しないことを基本とする。

削除よりArchive / Deprecatedを優先する。

理由:

誤削除防止

履歴保持

Relation破壊防止

正式削除ルールは実装前に確定する。

33. Notion Sync Error

Status: Approved Target

同期失敗時:

元データを消さない

Sync Status = Error

Error内容記録

再試行可能にする

必要なら要確認へ通知

部分成功をSuccessとして扱わない。

34. Notion Loop Prevention

Status: Required

双方向同期による無限ループを防止する。

候補:

Updated Source

Last Sync At

Sync Hash

Processing Lock

API更新時の識別情報

正式方式はCodex技術レビュー後に確定する。

35. New Client Registration

Status: Approved Target

将来的にNotionを新規会員登録UIとして使用する。

想定:

Notion
↓
新規会員情報入力
↓
登録実行
↓
GAS
↓
Spreadsheetへ正式登録
↓
Client ID発行
↓
既存入会処理
↓
Drive / Forms / Support Diary等作成
↓
Notion更新

入力途中で自動実行しない。

登録実行の明示的なトリガーを持たせる。

36. Registration Status

Status: Draft

候補:

入力中

登録実行

処理中

完了

エラー

これはClients DBのクライアントStatusとは別の「登録処理Status」。

実装時に必要性を再確認する。

37. Manual Override

Status: Approved Target

自動処理より人の確定判断を優先すべき例外が存在する。

例:

Session Record:

録画なし
↓
要確認
↓
実際は実施済み
↓
人が実施済みに修正

その後の自動同期で元へ戻さない。

Manual Overrideを識別できる仕組みを設計する。

38. Notion and AI

Status: Future / Approved Direction

初期はAI専用プロパティを大量に作らない。

AIは必要なときに、

Client

Session Record

Support Log

Daily Data

Health Data

KUROKO Brain

を横断して参照する。

初期運用では、AIへの総合評価依頼を人が手動で実行する。

将来:

AI総合評価

次回提案

リスク検知

セッション前準備

等を追加可能。

39. Current vs Target Notion

Current

既存Notionの一部ページ・ワークスペースが存在する。

Phase2実装では、既存運用を確認しながら新構造へ移行する。

Approved Target

NotionをKUROKO OSの日常運営UIとする。

最終的に運営者は、原則としてNotionを中心に日常業務を行う。

Spreadsheetは裏側の正式データ・処理基盤として維持する。

40. Codex Implementation Rules

CodexはNotion実装時に以下を守る。

Approved仕様だけ実装する

Draftを勝手に確定しない

既存Notion構造を実装前に確認する

DBを重複作成しない

同名DBだけで既存DBと判断しない

Database ID / Data Source ID / Page IDを保存する

Relation先を確認してから作成する

Client Portal権限を最優先確認する

内部情報をClient Portalへ公開しない

実装後にBlueprintとの差分を報告する

手作業前提の設計に戻さない

APIで可能な作業は自動化を優先する

41. Acceptance Criteria

Notion Phase2初期実装は最低限以下を満たす。

Clients DBが存在する

Program DBが存在する

Session Master DBが存在する

Session Record DBが存在する

Support Log DBが存在する

必要なRelationが設定されている

Internal Client Pageが機能する

Session RecordをClient単位で確認できる

Support LogをClient単位で確認できる

Client PortalとInternal情報が分離されている

System-only項目が通常ビューから隠されている

Spreadsheetとの同期用IDを保持できる

既存Phase1処理を壊していない

42. Open Decisions

Clients

Client Status正式値

Today’s Actionsのデータ元

Client Summaryの正式保存先

Program

Program正式Properties

Program ID形式

Session MasterとのRelation

Session Master

正式SSoT

Session Master ID形式

担当者型

Session Record

Session Record ID形式

セッション回数計算

録画照合詳細

Calendar同期詳細

Support Log

Support Log ID形式

LINE自動取得方式

無断欠席ログ有無

Client Portal

Clientごとの正式公開方式

ゲスト権限設計

公開Allowlist最終版

退会・卒業時のアクセス停止方法

Session動画の公開期間

Sync

Notion変更検知方式

Webhook / Polling

Conflict Resolution

Delete Rule

Empty Value Rule

Loop Prevention

43. Approval Conditions

この章をApprovedに変更する条件:

Database Architectureとの整合確認

Google Architectureとの整合確認

Client Portal権限方式確定

Client Status確定

Notion同期方式確定

主要Properties確定

Relation確定

Codexレビュー完了

プロダクトオーナー承認

条件達成後:

Draft
↓
Approved
↓
Codex Implementation
↓
Verification
↓
Implemented