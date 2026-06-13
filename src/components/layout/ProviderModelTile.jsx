import { useEffect, useRef, useState } from 'react';
import FloatingTile from '../shared/FloatingTile.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import AgentStatus from '../shared/AgentStatus.jsx';
import { useLlmStatus } from '../../hooks/useLlmStatus.js';

function ConnectionDot({ connected, configured, className = '' }) {
  let dotClass = 'provider-dot provider-dot--off';
  if (configured && connected) dotClass = 'provider-dot provider-dot--on';
  else if (configured) dotClass = 'provider-dot provider-dot--warn';
  return <span className={`${dotClass} ${className}`.trim()} aria-hidden="true" />;
}

export default function ProviderModelTile() {
  const { status, loading, busy, error, refresh, setModel, connect, disconnect } = useLlmStatus();
  const [expanded, setExpanded] = useState(false);
  const rootRef = useRef(null);
  const connectionStatus = status?.connectionStatus || 'local-fallback';
  const isLive = connectionStatus === 'connected';

  useEffect(() => {
    if (!expanded) return undefined;
    function handlePointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setExpanded(false);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [expanded]);

  useEffect(() => {
    if (!expanded) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') setExpanded(false);
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [expanded]);

  return (
    <aside
      ref={rootRef}
      className={`provider-model-float ${expanded ? 'provider-model-float--expanded' : ''}`}
      aria-label="AI provider and model selection"
    >
      <div className="provider-panel-shell" aria-hidden={!expanded}>
        <FloatingTile className="provider-model-tile motion-panel">
          <div className="provider-model-header">
            <div className="micro-label">AI Provider</div>
            <div className="provider-header-actions">
              <button
                type="button"
                className="btn-icon"
                onClick={refresh}
                disabled={loading || busy}
                title="Refresh status"
                aria-label="Refresh AI status"
              >
                <i className={`ti ti-refresh ${loading ? 'motion-spin' : ''}`} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setExpanded(false)}
                title="Close"
                aria-label="Close AI provider settings"
              >
                <i className="ti ti-x" aria-hidden="true" />
              </button>
            </div>
          </div>

          {loading && !status ? (
            <AgentStatus message="Loading providers…" />
          ) : (
            <div className="provider-panel-body">
              <div className="provider-model-status">
                <ConnectionDot connected={isLive} configured={status?.configuredInEnv} />
                <span className="provider-model-status-label">
                  {isLive
                    ? 'Connected'
                    : connectionStatus === 'disconnected'
                      ? 'Disconnected'
                      : 'Local fallback'}
                </span>
              </div>

              {(status?.providers || []).map((provider, index) => (
                <div
                  key={provider.id}
                  className="provider-block motion-stagger-item"
                  style={{ '--stagger-index': index }}
                >
                  <div className="provider-block-header">
                    <ConnectionDot
                      connected={provider.connected}
                      configured={provider.configured}
                    />
                    <span className="card-title">{provider.label}</span>
                    {provider.configured ? (
                      <StatusBadge variant={provider.connected ? 'green' : 'amber'}>
                        {provider.connected ? 'Connected' : 'Configured'}
                      </StatusBadge>
                    ) : (
                      <StatusBadge variant="red">No API key</StatusBadge>
                    )}
                  </div>
                  <div className="model-pill-row">
                    {provider.models.map((model) => (
                      <button
                        key={model.id}
                        type="button"
                        className={`model-pill ${model.selected ? 'model-pill--selected' : ''} ${!model.configured ? 'model-pill--disabled' : ''}`}
                        disabled={busy || !model.configured}
                        onClick={() => setModel(model.id)}
                        title={
                          model.configured
                            ? model.label
                            : `${model.label} — add API key in .env`
                        }
                      >
                        {model.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div className="provider-model-actions">
                {isLive ? (
                  <button
                    type="button"
                    className="btn-secondary provider-action-btn"
                    onClick={disconnect}
                    disabled={busy}
                  >
                    <i className="ti ti-plug-connected-x" aria-hidden="true" />
                    Disconnect
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-primary provider-action-btn"
                    onClick={connect}
                    disabled={busy || !status?.configuredInEnv}
                    title={
                      status?.configuredInEnv
                        ? 'Enable live AI'
                        : 'Set GEMINI_API_KEY or DEEPSEEK_API_KEY in .env'
                    }
                  >
                    <i className="ti ti-plug-connected" aria-hidden="true" />
                    Connect
                  </button>
                )}
              </div>

              {!status?.configuredInEnv && (
                <p className="provider-hint">
                  Add GEMINI_API_KEY or DEEPSEEK_API_KEY to .env for live AI.
                </p>
              )}
            </div>
          )}

          {error && (
            <p className="provider-error" role="alert">
              <i className="ti ti-alert-circle" aria-hidden="true" /> {error}
            </p>
          )}
        </FloatingTile>
      </div>

      <button
        type="button"
        className={`provider-settings-btn ${expanded ? 'provider-settings-btn--active' : ''}`}
        onClick={() => setExpanded((open) => !open)}
        aria-expanded={expanded}
        aria-label={expanded ? 'Close AI provider settings' : 'Open AI provider settings'}
        title="AI provider settings"
      >
        <i className={`ti ${expanded ? 'ti-x' : 'ti-settings'}`} aria-hidden="true" />
        <ConnectionDot
          connected={isLive}
          configured={status?.configuredInEnv}
          className="provider-settings-dot"
        />
      </button>
    </aside>
  );
}
