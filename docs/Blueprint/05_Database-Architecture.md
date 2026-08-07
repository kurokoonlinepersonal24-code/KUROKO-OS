Chapter 05 - Database Architecture

Status: DraftVersion: 1.1Scope: KUROKO OS Phase2Purpose: Notion initial implementation specification

1. Purpose

この章では、KUROKO OS Phase2で使用する主要データベースの正式な構造を定義する。

対象DB:

Clients DB

Program DB

Session Master DB

Session Record DB

Support Log DB

この章は、Notion初期構築に必要な最小仕様をCodexが推測なく実装できる状態にすることを目的とする。

本章では、個別に Approved または Approved Target と記載された仕様のみを実装根拠として使用できる。

章全体の Status: Draft は、未確定事項が一部残っていることを意味する。

2. Core Database Principles

Status: Approved

KUROKO OSの主要DBは以下の原則に従う。

Google Spreadsheetを原則として正式な構造化データの保存先とする。

Notionは運営UIとして使用する。

同じ情報を複数箇所で独立管理しない。

人名を恒久的な主キーとして使用しない。

MasterとRecordを分離する。

Relationは必要最小限にする。

Rollupは初期実装では必要最小限にする。

システム専用項目は通常の運営画面では非表示にする。

自動入力を優先し、例外時のみ手動修正を許可する。

既存Phase1の本番処理を壊さない。

Draft仕様をCodexが推測して実装してはならない。

Client Portal公開設定は初期Notion構築の対象外とする。

3. Status Definitions

Status: Approved

Draft

設計中。実装根拠にしない。

Approved

確定仕様。実装可能。

Approved Target

実装する方向性が承認済み。

詳細に Detail Draft が付く場合は、未確定の詳細を推測して実装しない。

Implemented

実装済みで、Blueprintとの一致確認まで完了。

Deprecated

廃止済み。新規実装に使用しない。

4. Common ID Policy

Status: Approved Target

主要レコードは安定したIDを持つ。

Client ID

Program ID

Session Master ID

Session Record ID

Support Log ID

外部連携用ID:

Notion Page ID

Google Drive Folder ID

Google Drive File ID

Google Calendar Event ID

External Reservation ID

Zoom Meeting UUID

人名・表示名は人間向け。

IDはシステム処理向け。

5. Client ID

Status: Approved

正式名称: Client ID

形式:

K-0001
K-0002
K-0003

ルール:

Prefix: K

4桁ゼロ埋め

Google Apps Scriptが発行

KUROKO OS全体で一意

再利用禁止

発行後変更禁止

氏名変更・表記変更の影響を受けない

Client IDは以下の照合に使用する。

Google Spreadsheet

Notion

Google Drive

Session Record

Support Log

Google Forms

将来の外部連携

Notion初期構築時はClient IDプロパティを作成可能だが、Notion側で仮採番しない。

6. Database Overview

Status: Approved

DB

Role

Record Unit

Clients DB

クライアント親DB

1 Client = 1 Record

Program DB

契約プログラムマスター

1 Program = 1 Record

Session Master DB

セッションテンプレート

1 Session Template = 1 Record

Session Record DB

予約・実施セッション実績

1 Session = 1 Record

Support Log DB

全サポート履歴

1 Support Action = 1 Record

7. Approved Relation Structure

Status: Approved Target

初期Notion構築で使用するRelationは以下の5つ。

Clients DB ↔ Program DB

Clients DB ↔ Session Record DB

Clients DB ↔ Support Log DB

Session Record DB ↔ Session Master DB

Session Record DB ↔ Support Log DB

Program DB ↔ Session Master DB は初期実装では作成しない。

8. Relation Property Names

Status: Approved

DB

Property Name

Relation To

Clients DB

Program

Program DB

Program DB

Clients

Clients DB

Clients DB

Session Records

Session Record DB

Session Record DB

Client

Clients DB

Clients DB

Support Logs

Support Log DB

Support Log DB

Client

Clients DB

Session Record DB

Session Master

Session Master DB

Session Master DB

Session Records

Session Record DB

Session Record DB

Support Log

Support Log DB

Support Log DB

Session Record

Session Record DB

Relationは双方向で作成する。

9. Clients DB

Status: Approved Target

9.1 Role

Clients DBは、KUROKOに所属するクライアント1人につき1レコードを持つ親DB。

主な役割:

クライアント基本情報

契約情報

Programとの紐付け

Session Recordとの紐付け

Support Logとの紐付け

運営者用クライアントページの親ページ

9.2 Title Property

Status: Approved

正式名称:

クライアント名

Type:

Title

9.3 Minimum Properties for Initial Notion Build

Status: Approved

Property

Type

Required

Editable in Notion

Notes

クライアント名

Title

Yes

Yes

表示名

Client ID

Text

Yes

No

GAS採番予定

Program

Relation

No

Yes

Program DB

ステータス

Status

No

Yes

正式値は別途確定

契約日

Date

No

Yes

開始前タスク管理に使用

開始日

Date

No

Yes

サポート開始日

終了予定日

Date

No

Limited

将来自動計算

Session Records

Relation

No

No

Session Record DB

Support Logs

Relation

No

No

Support Log DB

クライアントサマリー

Text

No

Yes

運営専用

目標体重

Number

No

Yes

kg

なりたい姿

Text

No

Yes

定性目標

ありたい姿

Text

No

Yes

定性目標

初期Notion構築では、上記以外のClient派生指標を無理にClients DBへ持たせない。

9.4 Not Implemented Yet

Status: Draft

以下はデータ元・集計方式確定後に追加する。

現在BMI

自己評価

満足度平均

週間平均体重

月平均体重

月最高体重

月最低体重

代謝チェック点数

血液検査サマリー

睡眠時間

歩数

次回セッションRollup

経過日数Formula

9.5 Internal Client Page Role

Status: Approved Target

Clients DBの各レコードは運営者用クライアントページとして使用する。

表示優先順位:

Header

Today's Actions

Client Summary

Current Status

Session Record

Support Log

Health / Progress Data

Files / Archive

AI Support（将来）

初期実装ではTemplate詳細が未確定のため、完全版Templateはまだ作成しない。

9.6 System-only Candidate Fields

Status: Draft

通常ビューから非表示にする候補:

Notion Page ID

Spreadsheet Row Number

Google Drive Folder ID

Google Form ID

Last Sync At

Sync Status

Error Status

Retry Flag

Updated Source

Processing Lock

初期Notion構築では、必要なID保持項目のみ作成する。

10. Program DB

Status: Approved Target

10.1 Role

KUROKOで提供する契約プログラムのマスターDB。

1プログラムにつき1レコード。

10.2 Title Property

Status: Approved

正式名称:

Program名

Type:

Title

10.3 Minimum Properties for Initial Notion Build

Status: Approved

Property

Type

Required

Editable in Notion

Notes

Program名

Title

Yes

Yes

表示名

Clients

Relation

No

No

Clients DB

契約期間

Number

No

Yes

月数

標準価格

Number

No

Yes

円

ステータス

Status

No

Yes

正式値は別途確定

備考

Text

No

Yes

任意

Program IDは形式未確定のため、初期Notion構築では作成を保留してよい。

10.4 Current Known Programs

Status: Approved

現時点で登録対象となるProgram:

食事のみ3M

食＋運動3M

食＋運動6M（プレミア）

食事のみ3M モニター

食＋運動3M モニター

食＋運動6M（プレミア）モニター

実際の既存Program DBに同一レコードがある場合は重複作成しない。

10.5 Not Implemented Yet

Status: Draft

Program ID

Program Status正式値

Program ↔ Session Master

標準セッション回数

価格改定履歴

過去契約時点の価格スナップショット

11. Session Master DB

Status: Approved Target

11.1 Role

セッション種類のテンプレートを管理するマスターDB。

実際の予約・実施履歴はSession Record DBで管理する。

11.2 Title Property

Status: Approved

正式名称:

セッション名

Type:

Title

11.3 Minimum Properties for Initial Notion Build

Status: Approved

Property

Type

Required

Editable in Notion

Notes

セッション名

Title

Yes

Yes

表示名

面談種類

Select

No

Yes

正式値は下記

所要時間

Number

Yes

Yes

分

担当者

Text

No

Yes

初期はTextで保持

Session Records

Relation

No

No

Session Record DB

担当者は初期実装では Text とする。

スタッフ運用が複数人化した段階でPerson / Selectへの変更を再検討する。

11.4 Session Type Values

Status: Approved

面談種類Selectの初期値:

契約面談

初回面談

栄養面談

トレーニング

ショート面談

卒業面談

その他

11.5 Initial Records

Status: Approved

初期登録する6件:

セッション名

面談種類

所要時間

契約面談

契約面談

60

初回面談

初回面談

90

栄養面談

栄養面談

45

トレーニングセッション

トレーニング

40

ショート面談

ショート面談

15

卒業面談

卒業面談

60

既存Session Master DBに同一レコードがある場合は重複作成しない。

11.6 Future Properties

Status: Approved Direction / Out of Initial Scope

面談マニュアル

使用資料

AI指示

チェックリスト

推奨事前確認項目

セッション別AI要約ルール

Session Master ID

Session Master Status

初期Notion構築では作成しなくてよい。

12. Session Record DB

Status: Approved Target

12.1 Role

1回ごとの予約・実施セッションを管理する実績DB。

管理対象:

予約

実施

キャンセル

要確認

セッション内容

動画アーカイブ

運営対応

12.2 Record Unit

Status: Approved

1 Client × 1 Session = 1 Record

12.3 Title Property

Status: Approved

正式名称:

セッション記録名

Type:

Title

初期Notion実装では自動生成式を作らず、ページ作成時に人または将来GASが設定する。

12.4 Minimum Properties for Initial Notion Build

Status: Approved

Property

Type

Required

Editable in Notion

Notes

セッション記録名

Title

Yes

Yes

表示名

Client

Relation

Yes

Yes

Clients DB

Session Master

Relation

Yes

Yes

Session Master DB

セッション名

Text

No

Yes

Masterの実施時点コピー

セッション種類

Select

No

Yes

Masterの実施時点コピー

セッション回数

Number

No

Yes

将来自動化

担当者

Text

No

Yes

実施時点コピー

予約日時

Date

Yes

Yes

Notion Dateで開始/終了を保持可能

ステータス

Status

Yes

Yes

5値

要確認理由

Text

No

Yes

例外時

アーカイブフォルダ

URL

No

Yes

Drive

動画

URL

No

Yes

Drive等

セッションまとめ

Text

No

Yes

初期は手動

人の補足メモ

Text

No

Yes

運営専用

運営側の対応

Text

No

Yes

運営ToDo

内容確認済み

Checkbox

No

Yes

確認フラグ

Support Log

Relation

No

No

Support Log DB

12.5 Status Values

Status: Approved

正式値:

予約済み

実施済み

要確認

キャンセル

無断欠席

この5値を初期実装する。

12.6 Status Transition Principles

Status: Approved Target

基本:

予約発生
↓
予約済み

通常:

予約済み
↓
予約終了
↓
キャンセルなし
↓
Zoom録画あり
↓
実施済み

録画なし:

予約済み
↓
要確認

録画忘れ:

要確認
↓
人が確認
↓
実施済み

未実施:

要確認
↓
人が確認
↓
無断欠席

キャンセル:

予約済み
↓
キャンセル

この状態遷移ロジック自体は初期Notion構築では実装しない。

GAS / 外部連携フェーズで実装する。

12.7 Initial Notion Page Sections

Status: Approved Target

A. 基本情報

Client

Session Master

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

Client

Session Master

Support Log

Template詳細はNotion Architectureの承認後に作成する。

12.8 Not Included in Initial Implementation

Status: Out of Scope

Zoom実開始時刻

Zoom実終了時刻

入退室ログ

実施時間集計

文字起こし

AI要約自動生成

次回までの課題

AI自動評価

Drive録画自動削除

詳細な予約変更履歴

12.9 System-only Candidate Fields

Status: Draft

将来追加候補:

Session Record ID

External Reservation ID

Reservation Source

Google Calendar Event ID

Zoom Meeting UUID

Zoom Recording File ID

Notion Page ID

Drive Folder ID

Drive File ID

Recording Detection Status

Drive Save Status

Last Sync At

Error Status

Retry Flag

Processing Lock

初期Notion構築では、外部連携未実装のため作成不要。

13. Support Log DB

Status: Approved Target

13.1 Role

KUROKOで行うすべてのサポート履歴を時系列で管理する。

対象例:

LINE

食事添削

電話

面談

トレーニング

その他

13.2 Record Unit

Status: Approved

1 Support Action = 1 Record

13.3 Title Property

Status: Approved

正式名称:

サポート記録名

Type:

Title

13.4 Minimum Properties for Initial Notion Build

Status: Approved

Property

Type

Required

Editable in Notion

Notes

サポート記録名

Title

Yes

Yes

表示名

Client

Relation

Yes

Yes

Clients DB

日時

Date

Yes

Yes

実施日時

サポート種類

Select

Yes

Yes

正式値は下記

概要

Text

No

Yes

サポート内容

Internal Note

Text

No

Yes

運営専用

Session Record

Relation

No

No

セッション由来時

Support Log IDは形式未確定のため初期Notion構築では保留する。

13.5 Support Type Values

Status: Approved

初期Select値:

LINE

食事添削

電話

面談

トレーニング

その他

必要以上に細分化しない。

13.6 Session Relationship

Status: Approved Target

Session Recordが実施済みになった場合、将来的にSupport Logを自動作成可能とする。

例:

Session Record
栄養面談
実施済み
↓
Support Log
面談
栄養面談を実施

初期Notion構築では自動作成処理は実装しない。

Relationのみ作成する。

13.7 Responsibility Boundary

Status: Approved

Information

Session Record

Support Log

予約日時

Yes

No

セッション種類

Yes

Yes

セッションStatus

Yes

No

Zoom / Calendar ID

Yes

No

詳細セッションメモ

Yes

No

サポート概要

Yes

Yes

日常LINE

No

Yes

食事添削

No

Yes

電話

No

Yes

全サポート時系列

No

Yes

13.8 Client Portal Rule

Status: Approved

Support Log DBそのものはClient Portalへ公開しない。

13.9 System-only Candidate Fields

Status: Draft

将来追加候補:

Support Log ID

Notion Page ID

Spreadsheet Row Number

Source Message ID

Last Sync At

Sync Status

Error Status

Retry Flag

Processing Lock

Data Source

Updated Source

初期Notion構築では不要。

14. Initial Notion Build Scope

Status: Approved

Notion初期構築で作成・再利用する対象:

Databases

Clients DB

Program DB

Session Master DB

Session Record DB

Support Log DB

Relations

Clients ↔ Program

Clients ↔ Session Record

Clients ↔ Support Log

Session Record ↔ Session Master

Session Record ↔ Support Log

Session Record Status

予約済み

実施済み

要確認

キャンセル

無断欠席

Session Master Initial Records

契約面談

初回面談

栄養面談

トレーニングセッション

ショート面談

卒業面談

15. Initial Notion Build - Explicitly Out of Scope

Status: Approved

初期構築では以下を実装しない。

Google Spreadsheet同期

GAS

L Message連携

Google Calendar連携

Zoom連携

AI連携

Client Portal公開

Program ↔ Session Master Relation

Rollup

高度なFormula

自動Status遷移

外部ID採番

Client ID採番

View詳細

DashboardのLinked View

完成版Template

Health Data DB

Daily Record DB

Blood Test DB

Metabolism DB

16. Reuse First Rule

Status: Approved

Notion実装前に既存構造を読み取り確認する。

各対象を必ず以下のどれかに分類する。

Reuse

Modify

Create

Hold

既存DBと同名のDBを無条件で新規作成しない。

既存Relation・Property・Templateを確認してから変更する。

17. Notion Implementation Order

Status: Approved

既存Notion構造を読み取り確認

5DBを Reuse / Modify / Create / Hold に分類

DBタイトルプロパティを確認

Approvedな最小Propertiesを追加

Approvedな5Relationを作成

Session Recordの5ステータスを設定

Session Masterの6初期レコードを確認・不足分のみ追加

Blueprintとの差分を報告

プロダクトオーナー承認後に次のView / Templateフェーズへ進む

18. Open Decisions

Status: Draft

以下は初期Notion構築後、次フェーズで確定する。

Clients

Client Status正式値

終了予定日の自動計算

次回セッションRollup

Current Statusの各集計方法

Today’s Actionsのデータ元

Client Summaryの最終保存先

Program

Program ID形式

Program Status正式値

Program ↔ Session Master

標準セッション構成

Session Master

Session Master ID形式

正式SSoT

将来の担当者型

Session Master Status

Session Record

Session Record ID形式

セッション回数自動計算

L Message予約連携

Calendar同期

Zoom録画照合

Drive録画保存

Support Log

Support Log ID形式

LINE自動取得

食事添削自動取得

Session実施後の自動生成

無断欠席ログの扱い

Synchronization

Notion → Spreadsheet変更検知

Webhook / Polling

Conflict Resolution

Empty Value Rule

Delete Rule

Loop Prevention

19. Approval Conditions

この章全体を Approved へ変更する条件:

既存Notion構造の棚卸し完了

初期Notion構築結果とBlueprintの差分確認

Client Status正式値確定

必要なView・Template仕様確定

Google Architectureとの整合確認

Codexレビュー完了

プロダクトオーナー承認

初期Notion構築については、本章内の Approved / Approved Target のみを使用して開始してよい。