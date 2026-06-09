import { Loader2, Plug, PlugZap, RefreshCw } from 'lucide-react';
import { useLlmStatus } from '../../hooks/useLlmStatus.js';

const STATUS_LABELS = {
  connected: 'Connected',
  disconnected: 'Disconnected',
  'local-fallback': 'Local fallback',
  misconfigured: 'Misconfigured'
};

const STATUS_COLORS = {
  connected: 'var(--tnx-success-text)',
  disconnected: 'var(--tnx-text-muted)',
  'local-fallback': 'var(--tnx-warn-text)',
  misconfigured: 'var(--tnx-danger-text)'
};

export function AiProviderFloatingTile() {
  const { status, loading, busy, error, refresh, setModel, connect, disconnect } = useLlmStatus();
  const connectionStatus = status?.connectionStatus || 'local-fallback';
  const isConnected = connectionStatus === 'connected';

  return (
    <aside
      className="tnx-ai-provider-float tnx-floating-tile rounded-lg border p-3"
      style={{
        borderColor: 'var(--tnx-border)',
        background: 'var(--tnx-surface)'
      }}
      aria-label="AI provider status"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[10px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>
          AI provider
        </p>
        <button
          type="button"
          onClick={refresh}
          disabled={loading || busy}
          className="rounded p-0.5 opacity-70 hover:opacity-100 disabled:opacity-40"
          title="Refresh status"
          aria-label="Refresh AI status"
        >
          {loading ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
        </button>
      </div>

      {loading && !status ? (
        <p className="text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
          Loading…
        </p>
      ) : (
        <>
          <div className="flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 shrink-0 rounded-full"
              style={{ background: STATUS_COLORS[connectionStatus] || 'var(--tnx-text-muted)' }}
            />
            <span className="text-[11px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
              {STATUS_LABELS[connectionStatus] || connectionStatus}
            </span>
          </div>
          <p className="mt-1 text-[10px]" style={{ color: 'var(--tnx-text-secondary)' }}>
            {status?.providerLabel || '—'}
          </p>
          <p className="mt-0.5 truncate text-[10px]" style={{ color: 'var(--tnx-text-muted)' }} title={status?.model || ''}>
            Model: {status?.model || 'Not set'}
          </p>

          {status?.availableModels?.length > 0 && (
            <label className="mt-2 block">
              <span className="mb-1 block text-[9px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>
                Model
              </span>
              <select
                value={status.model || ''}
                onChange={(e) => setModel(e.target.value)}
                disabled={busy || !status.configuredInEnv}
                className="w-full rounded border px-2 py-1 text-[10px] disabled:opacity-50"
                style={{
                  borderColor: 'var(--tnx-border)',
                  background: 'var(--tnx-surface)',
                  color: 'var(--tnx-text-primary)'
                }}
              >
                {!status.model && <option value="">Select model…</option>}
                {status.availableModels.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="mt-2">
            {isConnected ? (
              <button
                type="button"
                onClick={disconnect}
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-1 rounded px-2 py-1.5 text-[10px] font-medium disabled:opacity-50"
                style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}
              >
                {busy ? <Loader2 size={10} className="animate-spin" /> : <Plug size={10} />}
                Disconnect
              </button>
            ) : (
              <button
                type="button"
                onClick={connect}
                disabled={busy || !status?.configuredInEnv}
                className="inline-flex w-full items-center justify-center gap-1 rounded px-2 py-1.5 text-[10px] font-medium disabled:opacity-50"
                style={{ background: 'var(--tnx-blue-light)', color: 'var(--tnx-blue)' }}
                title={status?.configuredInEnv ? 'Use server API key' : 'Set GEMINI_API_KEY or DEEPSEEK_API_KEY in .env'}
              >
                {busy ? <Loader2 size={10} className="animate-spin" /> : <PlugZap size={10} />}
                Connect
              </button>
            )}
          </div>

          {!status?.configuredInEnv && (
            <p className="mt-2 text-[9px] leading-relaxed" style={{ color: 'var(--tnx-text-muted)' }}>
              Add GEMINI_API_KEY or DEEPSEEK_API_KEY to .env for live AI.
            </p>
          )}
        </>
      )}

      {error && (
        <p className="mt-2 text-[9px]" style={{ color: 'var(--tnx-danger-text)' }}>
          {error}
        </p>
      )}
    </aside>
  );
}
