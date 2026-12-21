import { getState, updateAgent, addAgent, attachSkillToAgent, detachSkillFromAgent, attachMcpToAgent, detachMcpFromAgent, setMcpToolPolicy } from '../store.js';
import { escHtml, formatRelative, showToast, openModal, closeModal } from '../ui.js';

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
      ${state.agents.map(ag => {
        const skillCount = (ag.skillIds || []).length;
        const mcpCount = (ag.mcpServerIds || []).length;
        return `
          <div class="agent-card">
            <div class="agent-card-header">
              <div class="avatar avatar-lg avatar-agent">${escHtml(ag.avatar)}<span class="ai-badge">AI</span></div>
              <div>
                <div class="agent-name">${escHtml(ag.name)}</div>
                <div class="agent-role muted">${escHtml(ag.role)}</div>
                ${skillCount > 0 || mcpCount > 0 ? `<div class="muted" style="font-size:11px;margin-top:2px">${skillCount} skill${skillCount !== 1 ? 's' : ''} · ${mcpCount} MCP</div>` : ''}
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
          </div>`;
      }).join('')}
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
  const attachedSkills = (ag.skillIds || []).map(sid => (state.skills || []).find(s => s.id === sid)).filter(Boolean);
  const attachedServers = (ag.mcpServerIds || []).map(mid => (state.mcpServers || []).find(s => s.id === mid)).filter(Boolean);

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
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
            <div class="card-section-title" style="margin-bottom:0">Skills (${attachedSkills.length})</div>
            <button class="btn btn-ghost btn-sm" data-action="agent-attach-skill-modal" data-agent-id="${escHtml(ag.id)}">+ Attach skill</button>
          </div>
          ${attachedSkills.length === 0 ? '<p class="muted">No skills attached.</p>' : `
            <table class="data-table">
              <thead><tr><th>Skill</th><th>Version</th><th>Status</th><th></th></tr></thead>
              <tbody>
                ${attachedSkills.map(sk => `<tr>
                  <td><a href="#/skills/${sk.id}" class="link">${escHtml(sk.name)}</a></td>
                  <td class="muted">${escHtml(sk.version)}</td>
                  <td><span class="chip ${sk.status === 'Active' ? 'chip-green' : 'chip-orange'}" style="font-size:10px">${escHtml(sk.status)}</span></td>
                  <td><button class="btn btn-ghost btn-xs" data-action="agent-detach-skill" data-agent-id="${escHtml(ag.id)}" data-skill-id="${escHtml(sk.id)}">Detach</button></td>
                </tr>`).join('')}
              </tbody>
            </table>`}
        </div>

        <div class="card" style="margin-top:16px">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
            <div class="card-section-title" style="margin-bottom:0">MCP &amp; tools (${attachedServers.length})</div>
            <button class="btn btn-ghost btn-sm" data-action="agent-attach-mcp-modal" data-agent-id="${escHtml(ag.id)}">+ Attach server</button>
          </div>
          ${attachedServers.length === 0 ? '<p class="muted">No MCP servers attached.</p>' : attachedServers.map(srv => `
            <div style="margin-bottom:12px">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
                <a href="#/mcp/${srv.id}" class="link" style="font-weight:500">${escHtml(srv.name)}</a>
                <span class="chip chip-grey" style="font-size:10px">${escHtml(srv.transport)}</span>
                <button class="btn btn-ghost btn-xs" style="margin-left:auto" data-action="agent-detach-mcp" data-agent-id="${escHtml(ag.id)}" data-server-id="${escHtml(srv.id)}">Detach</button>
              </div>
              <div style="padding-left:8px">
                ${(srv.tools || []).slice(0, 4).map(t => `
                  <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
                    <code style="font-size:11px;color:var(--accent);font-family:var(--font-mono)">${escHtml(srv.name.split(' ')[0].toLowerCase())}.${escHtml(t.name)}</code>
                    <select class="select select-sm" style="padding:2px 6px;font-size:11px" data-action="agent-mcp-tool-policy" data-server-id="${escHtml(srv.id)}" data-tool-name="${escHtml(t.name)}" aria-label="Policy for ${escHtml(t.name)}">
                      <option value="Allow" ${t.policy === 'Allow' ? 'selected' : ''}>Allow</option>
                      <option value="Ask first" ${t.policy === 'Ask first' ? 'selected' : ''}>Ask first</option>
                      <option value="Block" ${t.policy === 'Block' ? 'selected' : ''}>Block</option>
                    </select>
                  </div>`).join('')}
                ${(srv.tools || []).length > 4 ? `<div class="muted" style="font-size:11px">+${srv.tools.length - 4} more tools — <a href="#/mcp/${srv.id}" class="link">manage on server page</a></div>` : ''}
              </div>
            </div>`).join('')}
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
        <div class="meta-group"><div class="meta-label">Skills</div><span>${attachedSkills.length} attached</span></div>
        <div class="meta-group"><div class="meta-label">MCP servers</div><span>${attachedServers.length} attached</span></div>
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

  if (action === 'agent-attach-skill-modal') {
    const ag = state.agents.find(a => a.id === agentId);
    if (!ag) return true;
    const available = (state.skills || []).filter(s => !(ag.skillIds || []).includes(s.id));
    openModal(`
      <div class="modal-header"><h2>Attach skill to ${escHtml(ag.name)}</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body">
        ${available.length === 0 ? '<p class="muted">All skills are already attached.</p>' : `
          <div class="ks-multiselect">
            ${available.map(sk => `<label class="ks-check-label"><input type="checkbox" class="attach-skill-check" value="${escHtml(sk.id)}"> ${escHtml(sk.name)} <span class="muted">${escHtml(sk.version)}</span></label>`).join('')}
          </div>`}
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        ${available.length > 0 ? `<button class="btn btn-primary" id="do-attach-skills">Attach</button>` : ''}
      </div>`, { label: 'Attach skill' });
    const btn = document.getElementById('do-attach-skills');
    if (btn) btn.addEventListener('click', () => {
      const checked = Array.from(document.querySelectorAll('.attach-skill-check:checked')).map(el => el.value);
      checked.forEach(sid => attachSkillToAgent(agentId, sid));
      closeModal();
      showToast(`${checked.length} skill${checked.length !== 1 ? 's' : ''} attached`, 'success');
      renderAgentDetail(container, agentId);
    });
    return true;
  }

  if (action === 'agent-detach-skill') {
    const skillId = el.dataset.skillId;
    detachSkillFromAgent(agentId, skillId);
    showToast('Skill detached', 'info');
    renderAgentDetail(container, agentId);
    return true;
  }

  if (action === 'agent-attach-mcp-modal') {
    const ag = state.agents.find(a => a.id === agentId);
    if (!ag) return true;
    const available = (state.mcpServers || []).filter(s => !(ag.mcpServerIds || []).includes(s.id));
    openModal(`
      <div class="modal-header"><h2>Attach MCP server to ${escHtml(ag.name)}</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body">
        ${available.length === 0 ? '<p class="muted">All servers are already attached.</p>' : `
          <div class="ks-multiselect">
            ${available.map(srv => `<label class="ks-check-label"><input type="checkbox" class="attach-mcp-check" value="${escHtml(srv.id)}"> ${escHtml(srv.name)} <span class="muted">${escHtml(srv.transport)}</span></label>`).join('')}
          </div>`}
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        ${available.length > 0 ? `<button class="btn btn-primary" id="do-attach-mcp">Attach</button>` : ''}
      </div>`, { label: 'Attach MCP server' });
    const btn = document.getElementById('do-attach-mcp');
    if (btn) btn.addEventListener('click', () => {
      const checked = Array.from(document.querySelectorAll('.attach-mcp-check:checked')).map(el => el.value);
      checked.forEach(sid => attachMcpToAgent(agentId, sid));
      closeModal();
      showToast(`${checked.length} server${checked.length !== 1 ? 's' : ''} attached`, 'success');
      renderAgentDetail(container, agentId);
    });
    return true;
  }

  if (action === 'agent-detach-mcp') {
    const serverId = el.dataset.serverId;
    detachMcpFromAgent(agentId, serverId);
    showToast('MCP server detached', 'info');
    renderAgentDetail(container, agentId);
    return true;
  }

  if (action === 'agent-mcp-tool-policy') {
    setMcpToolPolicy(el.dataset.serverId, el.dataset.toolName, el.value);
    showToast(`Policy updated`, 'success');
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
  const state = getState();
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
      <div class="form-group">
        <label>Skills</label>
        <div class="ks-multiselect">
          ${(state.skills || []).map(sk => `<label class="ks-check-label"><input type="checkbox" class="na-skill-check" value="${escHtml(sk.id)}"> ${escHtml(sk.name)}</label>`).join('')}
        </div>
      </div>
      <div class="form-group">
        <label>MCP servers</label>
        <div class="ks-multiselect">
          ${(state.mcpServers || []).map(srv => `<label class="ks-check-label"><input type="checkbox" class="na-mcp-check" value="${escHtml(srv.id)}"> ${escHtml(srv.name)}</label>`).join('')}
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
      <button class="btn btn-primary" id="na-submit">Create agent</button>
    </div>`, { label: 'New agent', wide: true });

  document.getElementById('na-submit').addEventListener('click', () => {
    const name = document.getElementById('na-name').value.trim();
    if (!name) return;
    const role = document.getElementById('na-role').value;
    const primary = document.getElementById('na-primary').value;
    const failover = document.getElementById('na-failover').value;
    const tools = document.getElementById('na-tools').value.split(',').map(t => t.trim()).filter(Boolean);
    const budget = parseInt(document.getElementById('na-budget').value) || 50;
    const skillIds = Array.from(document.querySelectorAll('.na-skill-check:checked')).map(el => el.value);
    const mcpServerIds = Array.from(document.querySelectorAll('.na-mcp-check:checked')).map(el => el.value);
    const id = 'agent-' + name.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now();
    addAgent({
      id, name, role, status: 'idle', workingOn: null, successRate: 0, avgTime: '—',
      weeklySpend: 0, budget, modelPrimary: primary, modelFailover: failover,
      tools, scopes: ['Finance'], avatar: name.slice(0, 2).toUpperCase(), paused: false,
      skillIds, mcpServerIds,
    });
    closeModal();
    showToast(`Agent ${name} created`, 'success');
    const container = document.getElementById('view-content');
    renderAgents(container);
  });
}
