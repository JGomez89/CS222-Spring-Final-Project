const VERSIONS_KEY = 'trinetx-proposal-versions-v1';
const MAX_VERSIONS = 8;
const MAX_STORAGE_BYTES = 1_500_000;

const SNAPSHOT_OMIT = new Set([
  'versions',
  'handsOffRunning',
  'handsOffPausedAtStep',
  'collaborativeSectionIndex'
]);

export function createLeanSnapshot(state) {
  if (!state || typeof state !== 'object') return {};
  const snapshot = {};
  for (const [key, value] of Object.entries(state)) {
    if (!SNAPSHOT_OMIT.has(key)) {
      snapshot[key] = value;
    }
  }
  return snapshot;
}

function sanitizeVersionEntry(version) {
  if (!version || typeof version !== 'object') return null;
  return {
    id: version.id,
    label: version.label,
    stepLabel: version.stepLabel,
    timestamp: version.timestamp,
    starred: Boolean(version.starred),
    snapshot: createLeanSnapshot(version.snapshot)
  };
}

export function sanitizeVersions(versions) {
  if (!Array.isArray(versions)) return [];
  return versions.map(sanitizeVersionEntry).filter(Boolean);
}

export function loadVersionsFromStorage() {
  try {
    const raw = localStorage.getItem(VERSIONS_KEY);
    if (!raw) return [];
    if (raw.length > MAX_STORAGE_BYTES) {
      localStorage.removeItem(VERSIONS_KEY);
      console.warn('Cleared oversized proposal version history from localStorage.');
      return [];
    }
    const parsed = JSON.parse(raw);
    return sanitizeVersions(parsed).slice(0, MAX_VERSIONS);
  } catch {
    try {
      localStorage.removeItem(VERSIONS_KEY);
    } catch {
      /* ignore */
    }
    return [];
  }
}

export function persistVersions(versions) {
  let list = sanitizeVersions(versions).slice(0, MAX_VERSIONS);

  while (list.length > 0) {
    try {
      const payload = JSON.stringify(list);
      if (payload.length > MAX_STORAGE_BYTES) {
        throw new DOMException('Payload too large', 'QuotaExceededError');
      }
      localStorage.setItem(VERSIONS_KEY, payload);
      return list;
    } catch (err) {
      if (list.length <= 1) {
        try {
          localStorage.removeItem(VERSIONS_KEY);
        } catch {
          /* ignore */
        }
        console.warn(
          'Could not persist proposal versions: localStorage quota exceeded.',
          err
        );
        return list;
      }
      list = list.slice(0, Math.max(1, Math.floor(list.length / 2)));
    }
  }

  return [];
}

export function createVersionSnapshot(state, label) {
  return {
    id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label,
    stepLabel: `Step ${state.activeStep}`,
    timestamp: new Date().toISOString(),
    starred: false,
    snapshot: createLeanSnapshot(state)
  };
}

export function formatRelativeTime(isoString) {
  const diff = Date.now() - new Date(isoString).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return `${Math.floor(hours / 24)} d ago`;
}
