import { useState } from 'react';
import {
  Check,
  Cloud,
  CloudOff,
  Copy,
  Download,
  HelpCircle,
  LogOut,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import type { AppSettings } from '../types';

interface SettingsModalProps {
  settings: AppSettings;
  isSignedIn: boolean;
  userEmail?: string;
  isSyncing: boolean;
  lastSyncAt: string | null;
  onClose: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onSignIn: (clientId: string) => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResetDemoData: () => void;
}

export function SettingsModal({
  settings,
  isSignedIn,
  userEmail,
  isSyncing,
  lastSyncAt,
  onClose,
  onUpdateSettings,
  onSignIn,
  onSignOut,
  onSyncNow,
  onExportJson,
  onImportJson,
  onResetDemoData,
}: SettingsModalProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [copiedOrigin, setCopiedOrigin] = useState(false);
  const [showGuide, setShowGuide] = useState(!settings.googleClientId);

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://<user>.github.io';

  const handleCopyOrigin = () => {
    navigator.clipboard?.writeText(currentOrigin);
    setCopiedOrigin(true);
    setTimeout(() => setCopiedOrigin(false), 2000);
  };

  const handleSave = () => {
    onUpdateSettings(form);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-xl max-h-[92vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            Googleカレンダー連携・アプリ設定
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Google Calendar Sync Status */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isSignedIn ? (
                <Cloud className="w-5 h-5 text-emerald-600" />
              ) : (
                <CloudOff className="w-5 h-5 text-slate-400" />
              )}
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {isSignedIn ? 'Googleカレンダーと同期中' : 'オフライン / ローカルモード'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {isSignedIn
                    ? `${userEmail || '連携済み'}${lastSyncAt ? ` ・ 最終同期 ${lastSyncAt}` : ''}`
                    : 'ログインするとPC・スマホ間で予定・進捗・課題が自動同期されます'}
                </p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Google OAuth 2.0 クライアントID
            </label>
            <input
              type="text"
              value={form.googleClientId}
              onChange={(e) => setForm({ ...form, googleClientId: e.target.value })}
              placeholder="xxxxxxxxxxxx-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isSignedIn ? (
              <button
                type="button"
                disabled={!form.googleClientId.trim() || isSyncing}
                onClick={() => {
                  onUpdateSettings(form);
                  onSignIn(form.googleClientId.trim());
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
              >
                <Cloud className="w-4 h-4" />
                Googleでログインして同期
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={onSyncNow}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  今すぐ再同期
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  ログアウト
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              {showGuide ? '設定手順を隠す' : 'クライアントID取得手順'}
            </button>
          </div>

          {showGuide && (
            <div className="rounded-xl bg-white border border-indigo-100 p-3.5 text-xs text-slate-600 space-y-2 leading-relaxed">
              <p className="font-bold text-indigo-900">
                GitHub Pages だけでスマホと同期する手順（無料・サーバー不要）
              </p>
              <ol className="list-decimal pl-4 space-y-1">
                <li>
                  Google Cloud Console でプロジェクトを作成し、<strong>Google Calendar API</strong> を有効化。
                </li>
                <li>
                  「OAuth 同意画面」を <strong>外部 / テストモード</strong> で作成し、テストユーザーに自分の Gmail を追加。
                </li>
                <li>
                  「認証情報」→「OAuth クライアントID（ウェブアプリケーション）」を作成し、「承認済みの JavaScript 生成元」に下のURLを追加：
                </li>
              </ol>
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                <code className="text-[11px] text-slate-800 flex-1 truncate">
                  {currentOrigin}
                </code>
                <button
                  type="button"
                  onClick={handleCopyOrigin}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {copiedOrigin ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      コピー済み
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      コピー
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                発行されたクライアントIDを上の欄（または <code>src/config.ts</code> の <code>DEFAULT_GOOGLE_CLIENT_ID</code>）に入れるだけで、PCでもスマホでも同じGoogleアカウントで自動同期できます！
              </p>
            </div>
          )}
        </div>

        {/* Period & Timer preferences */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            期間・タイマー・同期オプション
          </h4>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                対象期間の開始日
              </label>
              <input
                type="date"
                value={form.periodStart}
                onChange={(e) => setForm({ ...form, periodStart: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                対象期間の終了日
              </label>
              <input
                type="date"
                value={form.periodEnd}
                onChange={(e) => setForm({ ...form, periodEnd: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ポモドーロ集中（分）
              </label>
              <input
                type="number"
                min={5}
                max={90}
                value={form.pomodoroWorkMinutes}
                onChange={(e) =>
                  setForm({
                    ...form,
                    pomodoroWorkMinutes: Math.max(5, Number(e.target.value) || 25),
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ポモドーロ休憩（分）
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={form.pomodoroBreakMinutes}
                onChange={(e) =>
                  setForm({
                    ...form,
                    pomodoroBreakMinutes: Math.max(1, Number(e.target.value) || 5),
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs tabular-nums"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 cursor-pointer">
            <div>
              <p className="text-xs font-bold text-slate-800">
                Googleカレンダーの予定名に ✅ / ❌ を付ける
              </p>
              <p className="text-[11px] text-slate-500">
                OFFでも裏側データでPC・スマホ同期されます。ONにするとGoogleカレンダー画面でも達成状況が一目で分かります。
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.syncTitleEmoji}
              onChange={(e) => setForm({ ...form, syncTitleEmoji: e.target.checked })}
              className="w-4 h-4 accent-indigo-600"
            />
          </label>
        </div>

        {/* Backup & Reset */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            バックアップ＆リセット
          </h4>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              JSON書き出し
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              JSON読み込み
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportJson(file);
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'ローカルの学習データを冬休みの初期状態にリセットしますか？（Googleカレンダー上の予定は消えません）',
                  )
                ) {
                  onResetDemoData();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              初期データに戻す
            </button>
          </div>
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 cursor-pointer"
          >
            閉じる
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
          >
            設定を保存
          </button>
        </div>
      </div>
    </div>
  );
}
