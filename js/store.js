import { buildSeed } from '../data/seed.js';

const STORAGE_KEY = 'kc-state-v2';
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
    if (!_state.skills) _state.skills = deepClone(buildSeed().skills);
    if (!_state.mcpServers) _state.mcpServers = deepClone(buildSeed().mcpServers);
    if (!_state.items.some(i => 'published' in i)) {
      const live = buildSeed().items.filter(i => i.published).map(i => i.id);
      _state.items.forEach(i => { if (live.includes(i.id)) i.published = true; });
    }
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

export function getSkill(id) {
  if (!_state.skills) return null;
  return _state.skills.find(s => s.id === id) || null;
}

export function addSkill(skill) {
  if (!_state.skills) _state.skills = [];
  _state.skills.push(skill);
  saveState();
  emit('skills-updated', null);
}

export function updateSkill(id, patch) {
  if (!_state.skills) return;
  const sk = _state.skills.find(s => s.id === id);
  if (!sk) return;
  Object.assign(sk, patch);
  saveState();
  emit('skills-updated', null);
}

export function removeSkill(id) {
  if (!_state.skills) return;
  _state.skills = _state.skills.filter(s => s.id !== id);
  _state.agents.forEach(ag => {
    if (ag.skillIds) ag.skillIds = ag.skillIds.filter(sid => sid !== id);
  });
  saveState();
  emit('skills-updated', null);
}

export function attachSkillToAgent(agentId, skillId) {
  const ag = _state.agents.find(a => a.id === agentId);
  if (!ag) return;
  if (!ag.skillIds) ag.skillIds = [];
  if (!ag.skillIds.includes(skillId)) ag.skillIds.push(skillId);
  saveState();
  emit('agents-updated', null);
}

export function detachSkillFromAgent(agentId, skillId) {
  const ag = _state.agents.find(a => a.id === agentId);
  if (!ag) return;
  if (ag.skillIds) ag.skillIds = ag.skillIds.filter(s => s !== skillId);
  saveState();
  emit('agents-updated', null);
}

export function getMcpServer(id) {
  if (!_state.mcpServers) return null;
  return _state.mcpServers.find(s => s.id === id) || null;
}

export function addMcpServer(server) {
  if (!_state.mcpServers) _state.mcpServers = [];
  _state.mcpServers.push(server);
  saveState();
  emit('mcp-updated', null);
}

export function updateMcpServer(id, patch) {
  if (!_state.mcpServers) return;
  const srv = _state.mcpServers.find(s => s.id === id);
  if (!srv) return;
  Object.assign(srv, patch);
  saveState();
  emit('mcp-updated', null);
}

export function removeMcpServer(id) {
  if (!_state.mcpServers) return;
  _state.mcpServers = _state.mcpServers.filter(s => s.id !== id);
  _state.agents.forEach(ag => {
    if (ag.mcpServerIds) ag.mcpServerIds = ag.mcpServerIds.filter(sid => sid !== id);
  });
  saveState();
  emit('mcp-updated', null);
}

export function attachMcpToAgent(agentId, serverId) {
  const ag = _state.agents.find(a => a.id === agentId);
  if (!ag) return;
  if (!ag.mcpServerIds) ag.mcpServerIds = [];
  if (!ag.mcpServerIds.includes(serverId)) ag.mcpServerIds.push(serverId);
  saveState();
  emit('agents-updated', null);
}

export function detachMcpFromAgent(agentId, serverId) {
  const ag = _state.agents.find(a => a.id === agentId);
  if (!ag) return;
  if (ag.mcpServerIds) ag.mcpServerIds = ag.mcpServerIds.filter(s => s !== serverId);
  saveState();
  emit('agents-updated', null);
}

export function setMcpToolPolicy(serverId, toolName, policy) {
  const srv = getMcpServer(serverId);
  if (!srv || !srv.tools) return;
  const tool = srv.tools.find(t => t.name === toolName);
  if (tool) tool.policy = policy;
  saveState();
  emit('mcp-updated', null);
}
