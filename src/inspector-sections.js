/**
 * Minimal designer-first layout inspector state.
 * This is UI preference only; it must not enter project CSS, patches or undo.
 */
export const layoutSectionDefaults = Object.freeze({
  arrange: true,
  alignment: false,
  spacing: true,
  padding: false,
});
const keys = Object.keys(layoutSectionDefaults);

export function normalizeLayoutSections(input) {
  let data = input;
  if (typeof input === 'string') {
    try { data = JSON.parse(input); } catch { data = null; }
  }
  const result = { ...layoutSectionDefaults };
  if (!data || typeof data !== 'object' || Array.isArray(data)) return result;
  for (const key of keys) if (typeof data[key] === 'boolean') result[key] = data[key];
  return result;
}

export function setLayoutSection(current, key, open) {
  const state = normalizeLayoutSections(current);
  if (Object.hasOwn(state, key)) state[key] = Boolean(open);
  return state;
}

export function expandLayoutSections() {
  return Object.fromEntries(keys.map(key => [key, true]));
}

export function allLayoutSectionsExpanded(value) {
  const state = normalizeLayoutSections(value);
  return keys.every(key => state[key]);
}

export function relevantLayoutSections(mode) {
  return { alignment: mode !== 'flow', gridTracks: mode === 'grid', wrap: mode === 'row' || mode === 'column' };
}
