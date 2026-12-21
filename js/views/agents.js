import { getState, updateAgent, addAgent } from '../store.js';
import { escHtml, formatRelative, showToast } from '../ui.js';

function statusBadge(status) {
  const cls = { idle: 'status-idle', working: 'status-working', paused: 'status-paused' };
  return `<span class="agent-status-badge ${cls[status] || ''}">${escHtml(status.charAt(0).toUpperCase() + status.slice(1))}</span>`;
}

function budgetBar(spend, budget) {
  const pct = budget > 0 ? Math.min(100, Math.round((spend / budget) * 100)) : 0;
  const cls = pct > 90 ? 'danger' : pct > 70 ? 'warn' : '';
  return `<div class="budget-bar-wrap"><div class="budget-bar ${cls}" style="width:${pct}%"></div></div><span class="budget-label">$${spend}/$${budget}</span>`;
}

export function renderAgents(container) {
  const state = getState();
  container.innerHTML = `
    <div class="view-header">
      <h1>Agents</h1>
      <div class="view-actions">
        <button class="btn btn-primary" data-action="new-agent">+ New agent</button>
      </div>
    </div>
    <div class="agents-grid">
      ${state.agents.map(ag => `
        <div class="agent-card">
          <div class="agent-card-header">
            <div class="avatar avatar-lg avatar-agent">${escHtml(ag.avatar)}<span class="ai-badge">AI</span></div>
            <div>
              <div class="agent-name">${escHtml(ag.name)}</div>
              <div class="agent-role muted">${escHtml(ag.role)}</div>
            </div>
            ${statusBadge(ag.paused ? 'paused' : ag.status)}
          </div>
          ${ag.workingOn ? `<div class="agent-working-on">Working on <a href="#/item/${ag.workingOn}" class="link">${escHtml(ag.workingOn)}</a></div>` : ''}
          <div class="agent-stats">
            <div class="stat"><div class="stat-val">${ag.successRate}%</div><div class="stat-lbl">Success</div></div>
            <div class="stat"><div class="stat-val">${ag.avgTime}</div><div class="stat-lbl">Avg time</div></div>
          </div>
          <div class="agent-budget">
            <div class="meta-label">Weekly spend vs budget</div>
            ${budgetBar(ag.weeklySpend, ag.budget)}
          </div>
          <div class="agent-model muted">
            <span>Primary: ${escHtml(ag.modelPrimary)}</span>
            <span> · Failover: ${escHtml(ag.modelFailover)}</span>
          </div>
          <div class="agent-card-footer">
            <a href="#/agents/${ag.id}" class="btn btn-secondary btn-sm">View</a>
            <button class="btn btn-ghost btn-sm" data-action="agent-pause-resume" data-agent-id="${escHtml(ag.id)}">${ag.paused ? 'Resume' : 'Pause'}</button>
          </div>
        </div>`).join('')}
    </div>`;
}

export function renderAgentDetail(container, agentId) {
  const state = getState();
  const ag = state.agents.find(a => a.id === agentId);
  if (!ag) {
    container.innerHTML = `<div class="empty-state"><div class="empty-title">Agent not found</div><a href="#/agents" class="btn btn-secondary">Back</a></div>`;
    return;
  }

  const agentRuns = state.runs.filter(r => r.agentId === agentId).slice(0, 10);

  container.innerHTML = `
    <div class="view-header">
      <a href="#/agents" class="breadcrumb-link">Agents</a>
      <span class="breadcrumb-sep">›</span>
      <h1>${escHtml(ag.name)}</h1>
      <div class="view-actions">
        <button class="btn btn-secondary" data-action="agent-pause-resume" data-agent-id="${escHtml(ag.id)}">${ag.paused ? 'Resume' : 'Pause'}</button>
        <button class="btn btn-primary" data-action="agent-assign-item" data-agent-id="${escHtml(ag.id)}">Assign item</button>
      </div>
    </div>
    <div class="agent-detail-layout">
      <div class="agent-detail-main">
        <div class="card">
          <div class="card-section-title">Instructions</div>
          <textarea class="input agent-instructions" id="agent-instructions-${escHtml(ag.id)}" rows="8" aria-label="Agent instructions">${escHtml(ag.instructions || `You are the ${ag.name} agent for Northwind Advisory. Your role is ${ag.role}.\n\nAlways follow the Agent Guidelines in Knowledge before starting work.\nPost progress updates at each major step.\nRaise blockers immediately when you encounter unexpected issues.\nNever handle PII directly — use aggregated views only.`)}</textarea>
          <div style="margin-top:8px">
            <button class="btn btn-primary btn-sm" data-action="agent-save-instructions" data-agent-id="${escHtml(ag.id)}">Save</button>
          </div>
        </div>
        <div class="card" style="margin-top:16px">
          <div class="card-section-title">Skills</div>
          <div class="skills-list">
            ${(ag.tools || []).map(t => `<span class="chip chip-blue">${escHtml(t)} <button class="chip-remove" data-action="agent-remove-skill" data-agent-id="${escHtml(ag.id)}" data-skill="${escHtml(t)}" aria-label="Remove ${escHtml(t)}">✕</button></span>`).join('')}
          </div>
          <button class="btn btn-ghost btn-sm" style="margin-top:8px" data-action="agent-add-skill" data-agent-id="${escHtml(ag.id)}">+ Add skill</button>
        </div>
        <div class="card" style="margin-top:16px">
          <div class="card-section-title">Recent runs</div>
          <table class="data-table">
            <thead><tr><th>Run ID</th><th>Item</th><th>Started</th><th>Duration</th><th>Tokens</th><th>Cost</th><th>Status</th></tr></thead>
            <tbody>
              ${agentRuns.map(r => `<tr>
                <td><button class="link" data-action="runs-open-drawer" data-run-id="${escHtml(r.id)}">${escHtml(r.id)}</button></td>
                <td><a href="#/item/${r.itemId}" class="link">${escHtml(r.itemId)}</a></td>
                <td>${formatRelative(r.started)}</td>
                <td>${r.duration ? r.duration + 's' : '—'}</td>
                <td>${r.tokens}</td>
                <td>$${r.cost.toFixed(4)}</td>
                <td><span class="run-status run-${r.status}">${escHtml(r.status)}</span></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
      <aside class="agent-detail-aside">
        <div class="meta-group"><div class="meta-label">Status</div>${statusBadge(ag.paused ? 'paused' : ag.status)}</div>
        <div class="meta-group"><div class="meta-label">Working on</div><span>${ag.workingOn ? `<a href="#/item/${ag.workingOn}" class="link">${escHtml(ag.workingOn)}</a>` : '—'}</span></div>
        <div class="meta-group"><div class="meta-label">Success rate</div><span>${ag.successRate}%</span></div>
        <div class="meta-group"><div class="meta-label">Avg run time</div><span>${ag.avgTime}</span></div>
        <div class="meta-group"><div class="meta-label">Weekly spend</div>${budgetBar(ag.weeklySpend, ag.budget)}</div>
        <div class="meta-group"><div class="meta-label">Model route</div><div class="muted">Primary: ${escHtml(ag.modelPrimary)}<br>Failover: ${escHtml(ag.modelFailover)}</div></div>
        <div class="meta-group"><div class="meta-label">Allowed scopes</div><div class="ks-chips">${ag.scopes.map(s => `<span class="chip chip-grey">${escHtml(s)}</span>`).join('')}</div></div>
      </aside>
    </div>`;
}

export function handleAgentsAction(action, el) {
  const container = document.getElementById('view-content');
  const hash = window.location.hash;
  const agentId = el.dataset.agentId;
  const state = getState();

  if (action === 'agent-pause-resume') {
    const ag = state.agents.find(a => a.id === agentId);
    if (!ag) return true;
    updateAgent(agentId, { paused: !ag.paused });
    showToast(`${ag.name} ${ag.paused ? 'resumed' : 'paused'}`, 'info');
    if (hash.includes('/agents/')) renderAgentDetail(container, agentId);
    else renderAgents(container);
    return true;
  }

  if (action === 'agent-save-instructions') {
    const ta = document.getElementById(`agent-instructions-${agentId}`);
    if (ta) {
      updateAgent(agentId, { instructions: ta.value, instructionVersion: (state.agents.find(a => a.id === agentId)?.instructionVersion || 3) + 1 });
      const ag = state.agents.find(a => a.id === agentId);
      showToast(`Instructions versioned as v${ag.instructionVersion}`, 'success');
    }
    return true;
  }

  if (action === 'agent-add-skill') {
    const skill = prompt('Skill / tool name:');
    if (!skill || !skill.trim()) return true;
    const ag = state.agents.find(a => a.id === agentId);
    if (ag) {
      updateAgent(agentId, { tools: [...(ag.tools || []), skill.trim()] });
      renderAgentDetail(container, agentId);
      showToast('Skill added', 'success');
    }
    return true;
  }

  if (action === 'agent-remove-skill') {
    const skill = el.dataset.skill;
    const ag = state.agents.find(a => a.id === agentId);
    if (ag) {
      updateAgent(agentId, { tools: (ag.tools || []).filter(t => t !== skill) });
      renderAgentDetail(container, agentId);
    }
    return true;
  }

  if (action === 'agent-assign-item') {
    const { openModal, closeModal } = window.__kcUI;
    openModal(`
      <div class="modal-header"><h2>Assign item to ${escHtml(state.agents.find(a => a.id === agentId)?.name || agentId)}</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body">
        <div class="form-group">
          <label for="assign-item-sel">Item</label>
          <select id="assign-item-sel" class="select">
            ${state.items.map(it => `<option value="${it.id}">${escHtml(it.key)} — ${escHtml(it.title)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-primary" id="assign-item-submit">Assign</button>
      </div>`, { label: 'Assign item' });
    document.getElementById('assign-item-submit').addEventListener('click', () => {
      const itemId = document.getElementById('assign-item-sel').value;
      const { updateItem } = window.__kcStore;
      updateItem(itemId, { assigneeId: agentId });
      closeModal();
      showToast('Item assigned', 'success');
    });
    return true;
  }

  if (action === 'new-agent') {
    openNewAgentModal();
    return true;
  }

  return false;
}

function openNewAgentModal() {
  const { openModal, closeModal } = window.__kcUI;
  openModal(`
    <div class="modal-header"><h2>New agent</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
    <div class="modal-body">
      <div class="form-group"><label for="na-name">Name</label><input id="na-name" class="input" type="text" placeholder="e.g. Forecasting"></div>
      <div class="form-group"><label for="na-role">Role template</label>
        <select id="na-role" class="select">
          <option>Builder</option><option>Data</option><option>Pipeline</option><option>Reviewer</option><option>Docs</option><option>Triage</option><option>Custom</option>
        </select>
      </div>
      <div class="form-group"><label for="na-primary">Primary model</label>
        <select id="na-primary" class="select"><option>Azure AI Foundry</option><option>AWS Bedrock</option></select>
      </div>
      <div class="form-group"><label for="na-failover">Failover model</label>
        <select id="na-failover" class="select"><option>AWS Bedrock</option><option>Azure AI Foundry</option></select>
      </div>
      <div class="form-group"><label>Tools (comma-separated)</label><input id="na-tools" class="input" type="text" placeholder="read_item, search_knowledge"></div>
      <div class="form-group"><label for="na-budget">Weekly budget ($)</label><input id="na-budget" class="input" type="number" value="50" min="0"></div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
      <button class="btn btn-primary" id="na-submit">Create agent</button>
    </div>`, { label: 'New agent' });

  document.getElementById('na-submit').addEventListener('click', () => {
    const name = document.getElementById('na-name').value.trim();
    if (!name) return;
    const role = document.getElementById('na-role').value;
    const primary = document.getElementById('na-primary').value;
    const failover = document.getElementById('na-failover').value;
    const tools = document.getElementById('na-tools').value.split(',').map(t => t.trim()).filter(Boolean);
    const budget = parseInt(document.getElementById('na-budget').value) || 50;
    const id = 'agent-' + name.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now();
    addAgent({
      id, name, role, status: 'idle', workingOn: null, successRate: 0, avgTime: '—',
      weeklySpend: 0, budget, modelPrimary: primary, modelFailover: failover,
      tools, scopes: ['Finance'], avatar: name.slice(0, 2).toUpperCase(), paused: false,
    });
    closeModal();
    showToast(`Agent ${name} created`, 'success');
    const container = document.getElementById('view-content');
    renderAgents(container);
  });
}
