import { buildSeed } from '../data/seed.js';

const STORAGE_KEY = 'kc-state-v1';
let _state = null;
const _listeners = [];

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.items && parsed.items.length > 0) return parsed;
    }
  } catch (_) {}
  return null;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(_state));
  } catch (_) {}
}

export function getState() {
  return _state;
}

export function subscribe(fn) {
  _listeners.push(fn);
  return () => {
    const idx = _listeners.indexOf(fn);
    if (idx > -1) _listeners.splice(idx, 1);
  };
}

export function emit(event, payload) {
  for (const fn of _listeners) {
    try { fn(event, payload); } catch (_) {}
  }
}

export function resetToSeed() {
  const seed = buildSeed();
  _state = deepClone(seed);
  saveState();
  emit('reset', null);
}

export function initStore() {
  const saved = loadState();
  if (saved) {
    _state = saved;
  } else {
    _state = deepClone(buildSeed());
    saveState();
  }
}

export function getCurrentUser() {
  return _state.people.find(p => p.isCurrentUser);
}

export function getItem(id) {
  return _state.items.find(i => i.id === id);
}

export function updateItem(id, patch) {
  const item = _state.items.find(i => i.id === id);
  if (!item) return;
  Object.assign(item, patch);
  saveState();
  emit('item-updated', { id, patch });
}

export function addItem(item) {
  _state.items.push(item);
  saveState();
  emit('item-added', item);
}

export function addActivity(itemId, event) {
  if (!_state.activityByItem) _state.activityByItem = {};
  if (!_state.activityByItem[itemId]) _state.activityByItem[itemId] = [];
  _state.activityByItem[itemId].push(event);
  saveState();
  emit('activity-added', { itemId, event });
}

export function getActivity(itemId) {
  if (!_state.activityByItem) return [];
  return _state.activityByItem[itemId] || [];
}

export function markInboxRead(id) {
  const ev = _state.inboxEvents.find(e => e.id === id);
  if (ev) { ev.read = true; saveState(); emit('inbox-updated', null); }
}

export function markAllInboxRead() {
  _state.inboxEvents.forEach(e => { e.read = true; });
  saveState();
  emit('inbox-updated', null);
}

export function addInboxEvent(event) {
  _state.inboxEvents.unshift(event);
  saveState();
  emit('inbox-updated', null);
}

export function addSource(source) {
  _state.knowledgeSources.push(source);
  saveState();
  emit('sources-updated', null);
}

export function updateSource(id, patch) {
  const src = _state.knowledgeSources.find(s => s.id === id);
  if (!src) return;
  Object.assign(src, patch);
  saveState();
  emit('sources-updated', null);
}

export function removeSource(id) {
  _state.knowledgeSources = _state.knowledgeSources.filter(s => s.id !== id);
  saveState();
  emit('sources-updated', null);
}

export function addPage(page) {
  _state.knowledgePages.push(page);
  saveState();
  emit('pages-updated', null);
}

export function updatePage(id, patch) {
  const page = _state.knowledgePages.find(p => p.id === id);
  if (!page) return;
  Object.assign(page, patch);
  saveState();
  emit('pages-updated', null);
}

export function removePage(id) {
  _state.knowledgePages = _state.knowledgePages.filter(p => p.id !== id);
  saveState();
  emit('pages-updated', null);
}

export function addAgent(agent) {
  _state.agents.push(agent);
  saveState();
  emit('agents-updated', null);
}

export function updateAgent(id, patch) {
  const ag = _state.agents.find(a => a.id === id);
  if (!ag) return;
  Object.assign(ag, patch);
  saveState();
  emit('agents-updated', null);
}

export function addRun(run) {
  _state.runs.unshift(run);
  saveState();
  emit('runs-updated', null);
}

export function updateRun(id, patch) {
  const run = _state.runs.find(r => r.id === id);
  if (!run) return;
  Object.assign(run, patch);
  saveState();
  emit('runs-updated', null);
}

export function getAssignee(id) {
  if (!id) return null;
  return _state.agents.find(a => a.id === id) || _state.people.find(p => p.id === id) || null;
}
