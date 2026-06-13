export default function AgentStatus({ message }) {
  if (!message) return null;
  return (
    <div className="agent-status motion-fade-in" role="status">
      <i className="ti ti-refresh motion-spin" aria-hidden="true" />
      {message}
    </div>
  );
}
