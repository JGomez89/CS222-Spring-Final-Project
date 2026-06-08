import { Lock } from 'lucide-react';

export function ToolGate({ met, message, children }) {
  if (met) return children;
  return (
    <div
      className="flex items-start gap-3 rounded border p-4 text-[12px]"
      style={{
        borderColor: 'var(--tnx-warn-border)',
        background: 'var(--tnx-warn-bg)',
        color: 'var(--tnx-warn-text)'
      }}
    >
      <Lock size={16} className="mt-0.5 shrink-0" />
      <div>
        <p className="font-medium">Complete prior steps to continue</p>
        <p className="mt-1 opacity-90">{message}</p>
      </div>
    </div>
  );
}

export function PhaseGate({ met, message, children }) {
  return <ToolGate met={met} message={message}>{children}</ToolGate>;
}
