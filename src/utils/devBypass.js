export function isGatesBypassed(state) {
  if (import.meta.env.VITE_BYPASS_GATES === 'true') return true;
  return Boolean(state?.devBypassGates);
}
