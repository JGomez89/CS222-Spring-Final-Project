import { Loader2, Plug, PlugZap, RefreshCw, RotateCcw, Unlock } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../utils/api.js';
import { useProposal } from '../../context/ProposalContext.jsx';
import { isGatesBypassed } from '../../utils/devBypass.js';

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

export function AiStatusPanel() {
  const { state, setDevBypassGates, clearWorkspace } = useProposal();
  const gatesBypassed = isGatesBypassed(state);
  const envBypassLocked = import.meta.env.VITE_BYPASS_GATES === 'true';
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiClient.getLlmStatus();
      setStatus(data);
    } catch (err) {
      setError(err.message || 'Could not load AI status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleModelChange = async (event) => {
    const model = event.target.value;
    if (!model || model === status?.model) return;
    setBusy(true);
    setError('');
    try {
      const data = await apiClient.setLlmModel(model);
      setStatus(data);
    } catch (err) {
      setError(err.message || 'Failed to change model');
    } finally {
      setBusy(false);
    }
  };

  const handleConnect = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await apiClient.connectLlm();
      setStatus(data);
      await handleTestConnection();
    } catch (err) {
      setError(err.message || 'Failed to connect');
    } finally {
      setBusy(false);
    }
  };

  const handleTestConnection = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await apiClient.testLlmConnection();
      setStatus(data);
      if (!data.testOk && data.lastError) {
        setError(data.lastError);
      }
    } catch (err) {
      setError(err.message || 'Connection test failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await apiClient.disconnectLlm();
      setStatus(data);
    } catch (err) {
      setError(err.message || 'Failed to disconnect');
    } finally {
      setBusy(false);
    }
  };

  const connectionStatus = status?.connectionStatus || 'local-fallback';
  const isConnected = connectionStatus === 'connected';

  const handleClearWorkspace = () => {
    const confirmed = window.confirm(
      'Clear all saved workspace memory and start over at Phase 1?\n\nThis erases your research idea, PICO, gap, cohort work, saved versions, and progress. This cannot be undone.'
    );
    if (confirmed) clearWorkspace();
  };

  return (
    <div className="space-y-2 border-t p-2" style={{ borderColor: 'var(--tnx-sidebar-border)' }}>
      <div className="rounded border px-2.5 py-2" style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}>
        <p className="mb-2 text-[10px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>
          Testing
        </p>
        <label className="flex cursor-pointer items-start gap-2">
          <input
            type="checkbox"
            checked={gatesBypassed}
            disabled={envBypassLocked}
            onChange={(e) => setDevBypassGates(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            <span className="flex items-center gap-1 text-[11px] font-medium" style={{ color: 'var(--tnx-sidebar-text)' }}>
              <Unlock size={11} />
              Unlock all workflow steps
            </span>
            <span className="mt-0.5 block text-[9px] leading-relaxed" style={{ color: 'var(--tnx-text-muted)' }}>
              Skip completion gates so you can jump between phases and tools while testing.
            </span>
          </span>
        </label>
        <button
          type="button"
          onClick={handleClearWorkspace}
          className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded border px-2 py-1.5 text-[10px] font-medium"
          style={{
            borderColor: 'var(--tnx-border)',
            background: 'var(--tnx-neutral-bg)',
            color: 'var(--tnx-text-secondary)'
          }}
          title="Erase saved progress and return to Phase 1"
        >
          <RotateCcw size={10} />
          Clear workspace memory
        </button>
        <p className="mt-1 text-[9px] leading-relaxed" style={{ color: 'var(--tnx-text-muted)' }}>
          Resets to Phase 1 with a blank project. Saved versions are removed too.
        </p>
      </div>

      <div className="rounded border px-2.5 py-2" style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}>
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
          <p className="text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>Loading…</p>
        ) : (
          <>
            <div className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ background: STATUS_COLORS[connectionStatus] || 'var(--tnx-text-muted)' }}
              />
              <span className="text-[11px] font-medium" style={{ color: 'var(--tnx-sidebar-text)' }}>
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
                  onChange={handleModelChange}
                  disabled={busy || !status.configuredInEnv}
                  className="w-full rounded border px-2 py-1 text-[10px] disabled:opacity-50"
                  style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)', color: 'var(--tnx-text-primary)' }}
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

            <div className="mt-2 flex flex-col gap-1">
              <div className="flex gap-1">
                {isConnected ? (
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    disabled={busy}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded px-2 py-1.5 text-[10px] font-medium disabled:opacity-50"
                    style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}
                  >
                    {busy ? <Loader2 size={10} className="animate-spin" /> : <Plug size={10} />}
                    Disconnect
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConnect}
                    disabled={busy || !status?.configuredInEnv}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded px-2 py-1.5 text-[10px] font-medium disabled:opacity-50"
                    style={{ background: 'var(--tnx-blue-light)', color: 'var(--tnx-blue)' }}
                    title={status?.configuredInEnv ? 'Use server API key' : 'Set GEMINI_API_KEY or DEEPSEEK_API_KEY in .env'}
                  >
                    {busy ? <Loader2 size={10} className="animate-spin" /> : <PlugZap size={10} />}
                    Connect
                  </button>
                )}
              </div>
              {isConnected && (
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-1 rounded px-2 py-1.5 text-[10px] font-medium disabled:opacity-50"
                  style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}
                >
                  {busy ? <Loader2 size={10} className="animate-spin" /> : <RefreshCw size={10} />}
                  Confirm connection
                </button>
              )}
            </div>

            {status?.lastError && !error && (
              <p className="mt-2 text-[9px] leading-relaxed" style={{ color: 'var(--tnx-danger-text)' }}>
                {status.lastError}
              </p>
            )}

            {!status?.configuredInEnv && (
              <p className="mt-2 text-[9px] leading-relaxed" style={{ color: 'var(--tnx-text-muted)' }}>
                Add GEMINI_API_KEY or DEEPSEEK_API_KEY to .env for live AI. Local fallback is active.
              </p>
            )}
          </>
        )}

        {error && (
          <p className="mt-2 text-[9px]" style={{ color: 'var(--tnx-danger-text)' }}>
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
