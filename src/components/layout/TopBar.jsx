import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';

export function TopBar() {
  const [health, setHealth] = useState({ ok: false, mode: 'checking' });

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ ok: false, mode: 'offline' }));
  }, []);

  return (
    <header
      className="flex h-12 shrink-0 items-center justify-between px-4"
      style={{ background: 'var(--tnx-nav-bg)', color: 'var(--tnx-nav-text)' }}
    >
      <div className="flex items-center gap-3">
        <span className="text-lg font-semibold">TriNetX</span>
        <span className="text-sm opacity-80">Proposal Workspace</span>
      </div>
      <div className="flex items-center gap-3">
        <span
          className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
          style={{
            background: health.mode === 'api-ready' ? 'rgba(0,135,90,0.2)' : 'rgba(255,171,0,0.2)',
            color: health.mode === 'api-ready' ? '#ABF5D1' : '#FFE380'
          }}
        >
          <Activity size={12} />
          {health.mode === 'api-ready' ? 'API Ready' : 'Local Fallback'}
        </span>
      </div>
    </header>
  );
}
