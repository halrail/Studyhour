# StudyHour — 冬休み学習管理＆Googleカレンダー連携アプリ

GitHub Pages だけで公開でき、**サーバー・独自ドメイン不要**で PC とスマホ間のスケジュール・進捗・課題を Google カレンダー経由で自動同期できる学習管理 Web アプリ（PWA対応）です。

## 主な機能

- **今日の勉強時間ダッシュボード**：その日の実績／予定時間・達成率リング・教科別内訳・次の勉強枠へのクイックスタート
- **Googleカレンダー双方向スケジュール管理**：勉強枠の作成・編集・削除・別日へのリスケジュール、枠ごとの「達成 / 未達成 / 進行中 / 未実施」ワンタップ切替
- **学習タイマー**：カウントダウン／ポモドーロ（25分+5分）／ストップウォッチの3モード。ブラウザを閉じたりスマホがスリープしても正確に計測し、終了後にワンタップで枠へ実績記録
- **冬休み課題の達成状況管理**：カレンダーの勉強枠と自動連動し、課題ごとの累計勉強時間・進捗バー・完了チェック・ページ数メモを管理
- **学習進捗グラフ**：日別の予定 vs 実績グラフ（教科別積み上げ）、教科別の達成率、勉強枠の達成／未達成ドーナツグラフ

## ローカル起動

```bash
npm install
npm run dev
```

## GitHub Pages への公開手順

1. このフォルダを GitHub のリポジトリ（例：`studyhour`）に `main` ブランチで push します。
2. GitHub リポジトリの **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選択します。
3. `.github/workflows/deploy.yml` が自動で走り、`https://<あなたのユーザー名>.github.io/<リポジトリ名>/` で公開されます。
4. スマホのブラウザ（Safari / Chrome）で公開URLを開き、「ホーム画面に追加」するとアプリのように使えます。

## PC・スマホ間の Google カレンダー自動同期の設定（無料・約5分）

バックエンドサーバーを使わず、ブラウザから直接 Google Calendar API へ安全に接続します。  
各勉強枠の「達成/未達成・実績時間・メモ」はカレンダー予定の `extendedProperties` に、課題リスト・タイマー履歴は専用管理イベントに保存されるため、**PC とスマホで同じ Google アカウントにログインするだけで完全同期**されます。

1. [Google Cloud Console](https://console.cloud.google.com/) で新しいプロジェクトを作成します。
2. **「APIとサービス」→「ライブラリ」** から **Google Calendar API** を検索して有効化します。
3. **「APIとサービス」→「OAuth 同意画面」** で以下を設定します：
   - User Type：**外部**
   - アプリ名：`StudyHour`（任意）
   - スコープ：`https://www.googleapis.com/auth/calendar`
   - テストユーザー：ご自身の Gmail アドレスを追加
4. **「APIとサービス」→「認証情報」→「認証情報を作成」→「OAuth クライアント ID」**：
   - アプリケーションの種類：**ウェブ アプリケーション**
   - **承認済みの JavaScript 生成元** に、GitHub Pages のオリジン（例：`https://<ユーザー名>.github.io`）と、ローカル確認用なら `http://localhost:5173` を追加して作成します。
5. 発行されたクライアントID（`xxxx.apps.googleusercontent.com`）を、
   - アプリ内の **「設定」画面** に貼り付ける、または
   - `src/config.ts` の `DEFAULT_GOOGLE_CLIENT_ID` に記入して push しておくと、スマホでも入力不要で「Googleでログイン」ボタンからすぐ同期できます。
