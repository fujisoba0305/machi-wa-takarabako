代表写真の条件付き表示は [ユーザー写真・店舗許諾写真の報告](REPRESENTATIVE-PHOTOS-ja.md) を参照。本番用の同意保存・DB接続は未実装です。

店舗リンク画像の試験状況は [OGPリンクプレビュー報告](LINK-PREVIEW-REPORT-ja.md) を参照（実店舗画像は許諾確認待ち）。

最新の600件統合結果は [Muse600件 統合報告](MUSE600-REPORT-ja.md) を参照。

最新の補完結果は [店舗補完・再開手順](ENRICHMENT-REPORT-ja.md) を参照。

最新のスイーツ結果は [スイーツ取り込み報告](SWEETS-REPORT-ja.md) を参照。

# 運営収集スポット登録：使い方

最新基準と結果は [住所代表地点による公開基準](ADDRESS-POLICY-v2-ja.md) を参照。従来の4件のみ掲載という報告は変更前の履歴。

## 状態
- 基準ソース：529afcf68cf0edd4ece7ebb801e056da0307da6c。元の開発フォルダは変更せず、別フォルダに実装。
- 本番Supabaseは構造のみ読み取り。SQL12は提案で、本番適用・本番データ登録なし。
- 運営データ機能は初期OFF。既存のユーザー投稿・50％分岐・EXP・AI/Cron設定を変更しない。
- 分割版6ファイル・120件を登録済み。119件に座標候補があり、住所代表地点を含め118件をローカル公開。100件版は未発見のため実ファイル間の差異比較は保留。

## 利用方法（Node.js 24以降）
このappフォルダで実行する。

```powershell
npm run catalog -- serve --port 5200
```

PCの http://127.0.0.1:5200 を開く。確認コードは `.local/operator-catalog/admin-token.txt` をPC内で開いて入力する。値はチャットへ送らない。PC内だけで待ち受け、管理APIは認証必須・送信元検証・HttpOnly cookieを使用。ネットワークへ公開するための管理画面ではない。

1. 同じデータセット名で統合版と分割版を複数選択してプレビュー。
2. 新規・重複・内容差異・不正の件数を確認。新規だけローカル登録。
3. 住所検索またはオフライン公開座標データとの照合を実行。
4. 取得元住所との照合・出典確認を自動実行。入口の特定は不要。
5. 条件を満たしたデータを自動でガチャ対象にする。編集後は一括再判定。個別の手動承認は原則不要。
6. 閉店・休業は営業状態を更新し公開停止。エクスポートは収集原本も含む。

CLI例：
```powershell
npm run catalog -- preview --namespace shopping-streets --file C:\data\combined100.json --file C:\data\part1.json --report .local\operator-catalog\preview.json
npm run catalog -- register --batch <プレビューに表示されたID>
npm run catalog -- geocode --limit 120
npm run catalog -- geocode --retry-failed --limit 120
npm run catalog -- match-offline --file C:\data\points.geojson --source-url https://example.org/dataset --license 利用条件 --attribution 出典
npm run catalog -- export --out .local\operator-catalog\export.json
```

`register`はSQLiteへの登録であり、Git操作や本番接続ではない。再送は重複登録しない。同一ID・名称＋住所の差異は保留し既存内容を上書きしない。近接する別施設を自動統合しない。原本JSONはvariantsに保存する。

## 共通形式
配列、spots/records/items/data配列、PointのGeoJSONを受け付ける。日本語の主要項目にも対応。実際の収集ファイルに固有の項目は実ファイル入手後に対応表を確認する。

```json
[{"id":"collection-001","name":"施設名","mainCategory":"その他","subCategory":"商店街","tags":["食べ歩き","昭和レトロ"],"prefecture":"都道府県","municipality":"市区町村","address":"住所","nearestStation":"最寄り駅","features":["特徴"],"specialties":["名物"],"budgetMin":0,"budgetMax":2000,"hoursText":"営業時間","closedDaysText":"定休日","officialUrl":"https://example.org/","sourceUrls":["https://example.org/source"],"lastCheckedDate":"2026-12-17","seasonMonths":[],"eventStart":null,"eventEnd":null,"businessStatus":"unknown","parentAreaId":null}]
```

座標はcoordinateに緯度経度、provider、precision、sourceUrl、license、attribution、retrievedAt、accessibleを記録。入口確認済みでもインポート直後は必ずpending/draft。JSON内の公開・検証済みフラグは信用しない。曜日別営業時間weeklyHoursは0=日曜〜6=土曜、各日の開始・終了分の配列。明示的な予算・時間条件で情報不明の収集スポットは除外する。季節・イベント期間・営業状態・検証期限も検索で判定する。

## 座標取得と利用条件
- [国土地理院コンテンツ利用規約](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html)：原則PDL1.0。出典・加工表示と第三者権利の個別確認が必要。
- [地理院地図の利用](https://maps.gsi.go.jp/help/termsofuse.html)：高負荷アクセスが制限される可能性がある。住所検索は大量利用を保証するサービスではない。
- 実装は住所検索を単一処理・1.5秒以上・最大120件／回、キャッシュ、429/503で停止。住所中心点を入口と推測せず、公開不可の候補にする。
- 数千〜数万件では、自治体オープンデータ・公式Point GeoJSON・適切に取得したOSMデータのローカル照合を優先。自治体ごとの規約を確認する。
- [Nominatim公開サービスの制限](https://operations.osmfoundation.org/policies/nominatim/)により、公開Nominatimを汎用の大量取得先として組み込んでいない。
- [OpenStreetMapの著作権・ODbL](https://www.openstreetmap.org/copyright)と[出典表示](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)を確認し、派生DBの条件を収集データごとに確認する。地図と収集スポットには出典を表示する。

## ガチャ連携
- 既存一般施設候補にだけ運営スポットを追加。ユーザー投稿候補と50％分岐の関数は変更なし。
- `VITE_OPERATOR_CATALOG_ENABLED=on`（ブラウザー）と`OPERATOR_CATALOG_ENABLED=on`（サーバー）の両方が必要。初期OFF。OFFなら既存の取得経路をそのまま使用。
- `/api/catalog-spots`は検証・公開・営業中・到達可能・期限内だけを返す。内部の原本や管理履歴は公開しない。サービスキーはサーバー側限定。
- 毎回DBを参照するため、将来の登録にソースコード変更は不要。同じ明確なOSM IDがある場合だけ一般施設データとの重複を除く。距離や似た名称では統合しない。
- ローカルSQLiteの検証済み公開データを使う場合：管理サーバーを起動して、開発サーバーに`OPERATOR_CATALOG_LOCAL_FEED=on`と`VITE_OPERATOR_CATALOG_ENABLED=on`をプロセス内だけで設定する。専用経路だけ127.0.0.1:5200へ転送する。本番環境変数は変更しない。
- 管理画面は本番DBへ直接登録しない。本番同期ツールは検証済み公開分だけを新規登録する初期状態で実装済み。本番SQL・登録・スイッチONにはそれぞれ別途承認が必要。

## SQL12提案
`12-operator-catalog.proposed.sql`。既存テーブルを変更しない。運営スポットと改訂原本の2テーブル、保存・検証公開・候補検索・同期用読み取りなど5関数。一般ユーザーの直接閲覧・変更・RPC実行を拒否。サービスロールに限定したRPCを通す。行ロックとrevisionで更新競合を拒否。

本番導入は、実データ検証→別途SQL承認→バックアップ／既存データ監査→SQL適用→コード公開（OFF）→読み取り検証→別途ON承認。停止時は2スイッチOFF、必要なら以前のデプロイへ戻す。既存宝物を削除・初期化せず、運営テーブルは保持する。

## 残る課題
- 100件版の所在と、分割120件との差異確認。未確認116件の施設・地点・権利の確認。
- 商店街の徒歩到達可能な入口・代表地点の確認。住所中心点だけでは公開しない。
- 管理画面の編集は現状JSON形式。フォーム化・地図ドラッグ・詳細フィルターは第2段階。
- 実PostgreSQLサーバーでの複数接続・大量データの最終検証。本工程はPGliteの隔離検証。
- 本番同期ツールは新規登録専用。既存運営データの内容更新は差異として停止し、別途確認する。本番書き込みは未実施。
- 本番反映・スイッチONは未承認。

## 最新の結果

[商店街120件の検証報告](REAL-DATA-REPORT-ja.md)と作業フォルダの変更一覧・SHA-256を参照。

## 比較と同期計画

```powershell
npm run catalog -- compare --file part1.json --file part2.json --against machi_takarabako_shotengai_100-v2.json --report .local/operator-catalog/comparison.json
npm run catalog -- sync-plan --remote-snapshot snapshot.json --out .local/operator-catalog/sync-plan.json
npm run catalog -- backup
```

比較は登録を行わず、変更された項目・追加／不足・重複IDを報告する。本番同期計画には、SQL12適用後にサーバー用認証情報で取得した実際の同期先スナップショットが必要。キーはPCの設定ファイルからそのプロセス内だけで読み込み、コマンドやログへ値を記載しない。適用は対象プロジェクト、計画SHA、1時間以内の計画、有効な認証情報、明示的な書き込み承認が必須。書き込み承認用のOPERATOR_CATALOG_SYNC_WRITE_APPROVEDはCLI実行時だけの条件で、Vercelへ登録する設定ではない。未確認の下書きを含めるオプションは、今回の隔離試験だけで使用した。

既存デートコースの取得処理は維持する。運営データを組み合わせたデート周遊は今後の工程。
