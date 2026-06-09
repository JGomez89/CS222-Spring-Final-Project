export function PassiveView({ onExplore }) {
  return (
    <div className="flex justify-center px-3 py-4">
      <button
        type="button"
        onClick={onExplore}
        className="text-[12px] font-medium underline-offset-2 hover:underline"
        style={{ color: 'var(--tnx-teal)' }}
      >
        Explore a pivot →
      </button>
    </div>
  );
}
