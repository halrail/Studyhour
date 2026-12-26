import { useState } from 'react';
import {
  Check,
  Cloud,
  CloudOff,
  Code2,
  Copy,
  Download,
  ExternalLink,
  HelpCircle,
  LogOut,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import gasCodeRaw from '../../gas/Code.gs?raw';
import {
  buildMobileSetupLink,
  parseMobileSetupHash,
} from '../services/gasCalendar';
import type { AppSettings, SyncMode } from '../types';

interface SettingsModalProps {
  settings: AppSettings;
  isConnected: boolean;
  connectionLabel?: string;
  isSyncing: boolean;
  lastSyncAt: string | null;
  onClose: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onConnectGas: (gasUrl: string, gasToken: string) => void;
  onDisconnectGas: () => void;
  onSignInOAuth: (clientId: string) => void;
  onSignOutOAuth: () => void;
  onSyncNow: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResetDemoData: () => void;
}

export function SettingsModal({
  settings,
  isConnected,
  connectionLabel,
  isSyncing,
  lastSyncAt,
  onClose,
  onUpdateSettings,
  onConnectGas,
  onDisconnectGas,
  onSignInOAuth,
  onSignOutOAuth,
  onSyncNow,
  onExportJson,
  onImportJson,
  onResetDemoData,
}: SettingsModalProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMobileLink, setCopiedMobileLink] = useState(false);
  const [copiedOrigin, setCopiedOrigin] = useState(false);
  const [showGuide, setShowGuide] = useState(!settings.gasUrl);
  const [setupLinkInput, setSetupLinkInput] = useState('');
  const [setupLinkError, setSetupLinkError] = useState<string | null>(null);

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://<user>.github.io';

  const handleCopyGasCode = () => {
    navigator.clipboard?.writeText(gasCodeRaw);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleCopyMobileLink = () => {
    if (!form.gasUrl.trim()) return;
    const link = buildMobileSetupLink(form.gasUrl, form.gasToken);
    navigator.clipboard?.writeText(link);
    setCopiedMobileLink(true);
    setTimeout(() => setCopiedMobileLink(false), 2500);
  };

  const handleImportMobileLink = () => {
    setSetupLinkError(null);
    const parsed = parseMobileSetupHash(setupLinkInput);
    if (!parsed) {
      setSetupLinkError(
        'リンク形式が正しくありません。PC側で「スマホ連携用リンクをコピー」した文字列をそのまま貼り付けてください。',
      );
      return;
    }
    const next: AppSettings = {
      ...form,
      syncMode: 'gas',
      gasUrl: parsed.gasUrl,
      gasToken: parsed.gasToken,
    };
    setForm(next);
    setSetupLinkInput('');
    onUpdateSettings(next);
    onConnectGas(parsed.gasUrl, parsed.gasToken);
  };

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

        {/* Sync Mode Switcher */}
        <div className="flex p-1 rounded-2xl bg-slate-100">
          {(
            [
              ['gas', 'GAS 連携（おすすめ・クレカ不要）'],
              ['google_oauth', 'Google Cloud OAuth'],
            ] as [SyncMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setForm({ ...form, syncMode: mode })}
              className={`flex-1 py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                form.syncMode === mode
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* GAS Mode Panel */}
        {form.syncMode === 'gas' && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3.5">
            <div className="flex items-center gap-2.5">
              {isConnected && settings.syncMode === 'gas' ? (
                <Cloud className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <CloudOff className="w-5 h-5 text-slate-400 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">
                  {isConnected && settings.syncMode === 'gas'
                    ? 'Google Apps Script で同期中'
                    : 'GAS 連携（未接続）'}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {isConnected && settings.syncMode === 'gas'
                    ? `${connectionLabel || 'Googleカレンダー'}${lastSyncAt ? ` ・ 最終同期 ${lastSyncAt}` : ''}`
                    : 'クレジットカード不要・無料。PCとスマホ間で予定・進捗・課題が自動同期されます'}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {/* PWA / Mobile one-paste import box */}
              <div className="rounded-xl bg-white border border-emerald-200/80 p-3 space-y-2">
                <p className="text-[11px] font-bold text-emerald-900 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                  PWA（ホーム画面アプリ）向け：連携リンクを貼り付けて一発設定
                </p>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={setupLinkInput}
                    onChange={(e) => {
                      setSetupLinkInput(e.target.value);
                      setSetupLinkError(null);
                    }}
                    placeholder="PCでコピーしたスマホ連携用リンクをここに貼り付け"
                    className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    disabled={!setupLinkInput.trim() || isSyncing}
                    onClick={handleImportMobileLink}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
                  >
                    読込＆同期
                  </button>
                </div>
                {setupLinkError && (
                  <p className="text-[11px] text-rose-600 font-medium">
                    {setupLinkError}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  GAS ウェブアプリ URL
                </label>
                <input
                  type="url"
                  value={form.gasUrl}
                  onChange={(e) => setForm({ ...form, gasUrl: e.target.value })}
                  placeholder="https://script.google.com/macros/s/xxxxx/exec"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  合言葉（Code.gs の SECRET_TOKEN）
                </label>
                <input
                  type="text"
                  value={form.gasToken}
                  onChange={(e) => setForm({ ...form, gasToken: e.target.value })}
                  placeholder="例: studyhour-2026"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!form.gasUrl.trim() || isSyncing}
                onClick={() => {
                  onUpdateSettings(form);
                  onConnectGas(form.gasUrl.trim(), form.gasToken.trim());
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                接続テスト＆今すぐ同期
              </button>

              {form.gasUrl.trim() && (
                <button
                  type="button"
                  onClick={handleCopyMobileLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold hover:bg-emerald-100 cursor-pointer"
                  title="このリンクをLINEやメモでスマホに送って開くだけで自動設定されます"
                >
                  {copiedMobileLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      スマホ用リンクをコピー済み
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-3.5 h-3.5" />
                      スマホ連携用リンクをコピー
                    </>
                  )}
                </button>
              )}

              {isConnected && settings.syncMode === 'gas' && (
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...form, gasUrl: '', gasToken: '' });
                    onDisconnectGas();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  連携解除
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                {showGuide ? '手順を隠す' : '3分セットアップ手順'}
              </button>
            </div>

            {showGuide && (
              <div className="rounded-xl bg-white border border-indigo-100 p-3.5 text-xs text-slate-600 space-y-2.5 leading-relaxed">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-indigo-900">
                    GAS 連携のセットアップ手順（クレカ不要・無料）
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyGasCode}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700 cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Code.gs コピー済み！
                        </>
                      ) : (
                        <>
                          <Code2 className="w-3.5 h-3.5" />
                          Code.gs をコピー
                        </>
                      )}
                    </button>
                    <a
                      href="https://script.google.com/"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold hover:bg-slate-200"
                    >
                      GASを開く
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                <ol className="list-decimal pl-4 space-y-1.5">
                  <li>
                    上の <strong>「Code.gs をコピー」</strong> を押し、Google Apps Script（<code>script.google.com</code>）で <strong>「新しいプロジェクト」</strong> を作成します。
                  </li>
                  <li>
                    最初から入っている <code>function myFunction()...</code> を全部消して、コピーしたコードを貼り付けます。
                  </li>
                  <li>
                    先頭付近の <code>SECRET_TOKEN</code> を好きな合言葉に変更して保存（<code>Ctrl+S</code>）します。
                  </li>
                  <li>
                    右上の <strong>「デプロイ」→「新しいデプロイ」</strong> → 歯車アイコンから <strong>「ウェブアプリ」</strong> を選び、次のように設定して「デプロイ」を押します：
                    <div className="mt-1 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[11px]">
                      ・次のユーザーとして実行：<strong>自分</strong><br />
                      ・アクセスできるユーザー：<strong>全員</strong>
                    </div>
                  </li>
                  <li>
                    初回のみ権限の承認画面が出ます。<strong>「アクセスを承認」→ 自分のGoogleアカウント選択 → 左下の「詳細」→「（安全ではないページ）に移動」→「許可」</strong> を押します（自分で作ったスクリプトなので安全です）。
                  </li>
                  <li>
                    表示された <strong>ウェブアプリ URL</strong> と <strong>合言葉</strong> を上の入力欄に貼って「接続テスト＆今すぐ同期」を押せば完了です！
                  </li>
                </ol>

                <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2.5 py-1.5">
                  💡 PCで設定できたら <strong>「スマホ連携用リンクをコピー」</strong> を押して自分のLINEやメモに送り、スマホでそのリンクを開くだけで手入力なしに同期が完了します！
                </p>
              </div>
            )}
          </div>
        )}

        {/* OAuth Mode Panel (optional fallback) */}
        {form.syncMode === 'google_oauth' && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center gap-2">
              {isConnected && settings.syncMode === 'google_oauth' ? (
                <Cloud className="w-5 h-5 text-emerald-600" />
              ) : (
                <CloudOff className="w-5 h-5 text-slate-400" />
              )}
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {isConnected && settings.syncMode === 'google_oauth'
                    ? 'Google OAuth で同期中'
                    : 'Google Cloud OAuth 連携（上級者向け）'}
                </p>
                <p className="text-[11px] text-slate-500">
                  クレジットカード不要で簡単に始めたい場合は「GAS 連携」タブがおすすめです
                </p>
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

            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px]">
              <span className="text-slate-500 shrink-0">JavaScript生成元:</span>
              <code className="text-slate-800 flex-1 truncate">{currentOrigin}</code>
              <button
                type="button"
                onClick={handleCopyOrigin}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 text-slate-700 font-semibold cursor-pointer"
              >
                {copiedOrigin ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                {copiedOrigin ? 'コピー済み' : 'コピー'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!(isConnected && settings.syncMode === 'google_oauth') ? (
                <button
                  type="button"
                  disabled={!form.googleClientId.trim() || isSyncing}
                  onClick={() => {
                    onUpdateSettings(form);
                    onSignInOAuth(form.googleClientId.trim());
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    今すぐ再同期
                  </button>
                  <button
                    type="button"
                    onClick={onSignOutOAuth}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    ログアウト
                  </button>
                </>
              )}
            </div>
          </div>
        )}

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
