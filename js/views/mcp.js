import { getState, addMcpServer, updateMcpServer, removeMcpServer, getMcpServer, attachMcpToAgent, detachMcpFromAgent, setMcpToolPolicy } from '../store.js';
import { escHtml, formatRelative, showToast, openModal, closeModal } from '../ui.js';

function statusChip(status) {
  const cls = {
    'Connected': 'src-healthy',
    'Degraded': 'src-syncing',
    'Pending security review': 'src-paused',
    'Disabled': 'src-paused',
  };
  return `<span class="src-status ${cls[status] || ''}">${escHtml(status)}</span>`;
}

function transportChip(transport) {
  const cls = transport.includes('stdio') ? 'chip-purple' : 'chip-blue';
  return `<span class="chip ${cls}" style="font-size:11px">${escHtml(transport)}</span>`;
}

function kindChip(kind) {
  return `<span class="chip ${kind === 'Read' ? 'chip-blue' : 'chip-orange'}" style="font-size:10px">${escHtml(kind)}</span>`;
}

function totalStats(servers) {
  const connected = servers.filter(s => s.status === 'Connected').length;
  const tools = servers.reduce((acc, s) => acc + (s.toolsCount || 0), 0);
  const calls = servers.reduce((acc, s) => acc + (s.callsToday || 0), 0);
  const blocked = servers.reduce((acc, s) => acc + (s.blockedToday || 0), 0);
  return { connected, tools, calls, blocked };
}

export function renderMcp(container, sub) {
  if (sub && sub.startsWith('/')) sub = sub.slice(1);
  if (sub) {
    renderMcpDetail(container, sub);
    return;
  }
  renderMcpList(container);
}

function renderMcpList(container) {
  const state = getState();
  const servers = state.mcpServers || [];
  const stats = totalStats(servers);

  container.innerHTML = `
    <div class="view-header">
      <h1>MCP servers</h1>
      <div class="view-actions">
        <button class="btn btn-primary" data-action="mcp-add">+ Add MCP server</button>
      </div>
    </div>
    <div class="sources-summary-strip" style="margin-bottom:20px">
      <div class="summary-stat"><div class="summary-val">${stats.connected}</div><div class="summary-lbl">Connected</div></div>
      <div class="summary-stat"><div class="summary-val">${stats.tools}</div><div class="summary-lbl">Tools exposed</div></div>
      <div class="summary-stat"><div class="summary-val">${stats.calls}</div><div class="summary-lbl">Calls today</div></div>
      <div class="summary-stat ${stats.blocked > 0 ? 'error-stat' : ''}"><div class="summary-val">${stats.blocked}</div><div class="summary-lbl">Blocked today</div></div>
    </div>
    <div class="card" style="padding:0">
      <table class="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Transport</th>
            <th>Auth</th>
            <th>Ceiling</th>
            <th>Tools</th>
            <th>Status</th>
            <th>Last used</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${servers.map(s => `
            <tr>
              <td><a href="#/mcp/${s.id}" class="link">${escHtml(s.name)}</a></td>
              <td>${transportChip(s.transport)}</td>
              <td class="muted" style="font-size:12px">${escHtml(s.auth)}</td>
              <td><span class="chip chip-grey" style="font-size:10px">${escHtml(s.classificationCeiling)}</span></td>
              <td class="muted">${s.toolsCount}</td>
              <td>${statusChip(s.status)}</td>
              <td class="muted">${s.lastUsed ? formatRelative(s.lastUsed) : '—'}</td>
              <td><a href="#/mcp/${s.id}" class="btn btn-ghost btn-xs">View</a></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function renderMcpDetail(container, serverId) {
  const state = getState();
  const srv = getMcpServer(serverId);
  if (!srv) {
    container.innerHTML = `<div class="empty-state"><div class="empty-title">MCP server not found</div><a href="#/mcp" class="btn btn-secondary">Back</a></div>`;
    return;
  }

  const owner = state.people.find(p => p.id === srv.ownerId);
  const tab = window._mcpTab || 'tools';
  const isEnabled = srv.status !== 'Disabled';

  container.innerHTML = `
    <div class="view-header">
      <a href="#/mcp" class="breadcrumb-link">MCP servers</a>
      <span class="breadcrumb-sep">›</span>
      <h1>${escHtml(srv.name)}</h1>
      <div class="view-actions">
        <button class="btn btn-secondary btn-sm" data-action="mcp-test-connection" data-server-id="${escHtml(srv.id)}">Test connection</button>
        ${srv.status === 'Pending security review' ? `<button class="btn btn-primary btn-sm" data-action="mcp-approve" data-server-id="${escHtml(srv.id)}">Approve (security)</button>` : ''}
        <button class="btn btn-secondary btn-sm" data-action="mcp-toggle-status" data-server-id="${escHtml(srv.id)}">${isEnabled ? 'Disable' : 'Enable'}</button>
        <button class="btn btn-ghost btn-sm btn-danger" data-action="mcp-remove" data-server-id="${escHtml(srv.id)}">Remove</button>
      </div>
    </div>
    <div class="agent-detail-layout">
      <div>
        <div class="inbox-filter-tabs" style="margin-bottom:0">
          <button class="tab-btn ${tab === 'tools' ? 'active' : ''}" data-action="mcp-tab" data-tab="tools" data-server-id="${escHtml(srv.id)}">Tools (${srv.toolsCount})</button>
          <button class="tab-btn ${tab === 'activity' ? 'active' : ''}" data-action="mcp-tab" data-tab="activity" data-server-id="${escHtml(srv.id)}">Activity</button>
        </div>
        <div class="card" style="margin-top:0;border-top:none;border-top-left-radius:0;border-top-right-radius:0">
          ${renderMcpTab(srv, tab, state)}
        </div>
      </div>
      <aside>
        <div class="card">
          <div class="meta-group"><div class="meta-label">Status</div>${statusChip(srv.status)}</div>
          <div class="meta-group"><div class="meta-label">Transport</div>${transportChip(srv.transport)}</div>
          <div class="meta-group"><div class="meta-label">URL</div><span class="muted" style="font-size:12px;word-break:break-all">${escHtml(srv.url)}</span></div>
          <div class="meta-group"><div class="meta-label">Auth</div><span class="muted">${escHtml(srv.auth)}</span></div>
          <div class="meta-group"><div class="meta-label">Classification ceiling</div><span class="chip chip-grey">${escHtml(srv.classificationCeiling)}</span></div>
          <div class="meta-group"><div class="meta-label">Owner</div><span>${owner ? escHtml(owner.name) : '—'}</span></div>
          <div class="meta-group"><div class="meta-label">Calls today</div><span>${srv.callsToday || 0}</span></div>
          <div class="meta-group"><div class="meta-label">Blocked today</div><span ${srv.blockedToday > 0 ? 'style="color:var(--danger)"' : ''}>${srv.blockedToday || 0}</span></div>
        </div>
      </aside>
    </div>`;
}

function renderMcpTab(srv, tab, state) {
  if (tab === 'tools') {
    return `
      <table class="data-table">
        <thead><tr><th>Tool</th><th>Description</th><th>Kind</th><th>Policy</th></tr></thead>
        <tbody>
          ${(srv.tools || []).map(t => `
            <tr>
              <td><code style="font-family:var(--font-mono);font-size:12px;color:var(--accent)">${escHtml(t.name)}</code></td>
              <td class="muted" style="font-size:12px">${escHtml(t.description)}</td>
              <td>${kindChip(t.kind)}</td>
              <td>
                <select class="select select-sm" data-action="mcp-set-tool-policy" data-server-id="${escHtml(srv.id)}" data-tool-name="${escHtml(t.name)}" aria-label="Policy for ${escHtml(t.name)}">
                  <option value="Allow" ${t.policy === 'Allow' ? 'selected' : ''}>Allow</option>
                  <option value="Ask first" ${t.policy === 'Ask first' ? 'selected' : ''}>Ask first</option>
                  <option value="Block" ${t.policy === 'Block' ? 'selected' : ''}>Block</option>
                </select>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>`;
  }

  if (tab === 'activity') {
    const activity = srv.activity || [];
    return `
      <table class="data-table">
        <thead><tr><th>Time</th><th>Agent</th><th>Tool</th><th>Item</th><th>Duration</th><th>Result</th></tr></thead>
        <tbody>
          ${activity.length === 0 ? '<tr><td colspan="6" class="muted" style="text-align:center;padding:20px">No activity recorded.</td></tr>' : ''}
          ${activity.map(a => {
            const agent = state.agents.find(ag => ag.id === a.agentId);
            const resClass = a.result === 'OK' ? 'src-healthy' : a.result === 'Blocked' ? 'src-syncing' : 'src-error';
            return `<tr>
              <td class="muted">${formatRelative(a.ts)}</td>
              <td>${agent ? escHtml(agent.name) : escHtml(a.agentId)}</td>
              <td><code style="font-family:var(--font-mono);font-size:12px;color:var(--accent)">${escHtml(a.tool)}</code></td>
              <td><a href="#/item/${a.item}" class="link">${escHtml(a.item)}</a></td>
              <td class="muted">${a.duration ? a.duration + 'ms' : '—'}</td>
              <td><span class="src-status ${resClass}">${escHtml(a.result)}</span></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  }

  return '';
}

export function handleMcpAction(action, el) {
  const container = document.getElementById('view-content');
  const state = getState();
  const serverId = el.dataset.serverId;

  if (action === 'mcp-tab') {
    window._mcpTab = el.dataset.tab;
    renderMcpDetail(container, serverId);
    return true;
  }

  if (action === 'mcp-set-tool-policy') {
    setMcpToolPolicy(serverId, el.dataset.toolName, el.value);
    showToast(`Policy updated for ${el.dataset.toolName}`, 'success');
    return true;
  }

  if (action === 'mcp-test-connection') {
    const btn = el;
    btn.disabled = true;
    btn.textContent = 'Testing…';
    setTimeout(() => {
      btn.disabled = false;
      btn.textContent = 'Test connection';
      const srv = getMcpServer(serverId);
      if (srv) showToast(`${srv.toolsCount} tools discovered, 84 ms`, 'success');
    }, 1200);
    return true;
  }

  if (action === 'mcp-approve') {
    updateMcpServer(serverId, { status: 'Connected' });
    showToast('Server approved — now Connected', 'success');
    window._mcpTab = 'tools';
    renderMcpDetail(container, serverId);
    return true;
  }

  if (action === 'mcp-toggle-status') {
    const srv = getMcpServer(serverId);
    if (!srv) return true;
    const newStatus = srv.status === 'Disabled' ? 'Connected' : 'Disabled';
    updateMcpServer(serverId, { status: newStatus });
    showToast(`Server ${newStatus === 'Disabled' ? 'disabled' : 'enabled'}`, 'info');
    renderMcpDetail(container, serverId);
    return true;
  }

  if (action === 'mcp-remove') {
    const srv = getMcpServer(serverId);
    if (!srv) return true;
    openModal(`
      <div class="modal-header"><h2>Remove MCP server</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body"><p>Remove <strong>${escHtml(srv.name)}</strong>? It will be detached from all agents.</p></div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-danger" id="confirm-mcp-remove">Remove</button>
      </div>`, { label: 'Remove server' });
    document.getElementById('confirm-mcp-remove').addEventListener('click', () => {
      removeMcpServer(serverId);
      closeModal();
      showToast('Server removed', 'info');
      window._mcpTab = null;
      window.location.hash = '#/mcp';
    });
    return true;
  }

  if (action === 'mcp-add') {
    openAddMcpModal(container, state);
    return true;
  }

  return false;
}

const CATALOG_SERVERS = [
  { name: 'Azure DevOps', desc: 'Repos, pipelines, boards', color: '#0078d4' },
  { name: 'Confluence', desc: 'Pages and spaces', color: '#0052cc' },
  { name: 'Power BI', desc: 'Reports and datasets', color: '#f2c811' },
  { name: 'Salesforce', desc: 'CRM and opportunity data', color: '#00a1e0' },
  { name: 'Workday', desc: 'HR and finance', color: '#f47920' },
];

function openAddMcpModal(container, state) {
  let modalMode = 'catalog';

  function renderModalBody() {
    if (modalMode === 'catalog') {
      return `
        <div style="display:flex;gap:8px;margin-bottom:16px">
          <button class="btn btn-primary btn-sm" id="modal-tab-catalog">From approved catalog</button>
          <button class="btn btn-secondary btn-sm" id="modal-tab-custom">Custom server</button>
        </div>
        <div class="connector-gallery">
          ${CATALOG_SERVERS.map(cs => `
            <button class="connector-tile" data-action="mcp-catalog-add" data-server-name="${escHtml(cs.name)}" data-server-desc="${escHtml(cs.desc)}">
              <div class="connector-icon" style="background:${cs.color}">${cs.name.slice(0, 2)}</div>
              <div class="connector-tile-name">${escHtml(cs.name)}</div>
              <div class="connector-tile-desc">${escHtml(cs.desc)}</div>
            </button>`).join('')}
        </div>`;
    }
    return renderCustomStepperHtml(1, {});
  }

  openModal(`
    <div class="modal-header"><h2>Add MCP server</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
    <div class="modal-body" id="mcp-add-modal-body">${renderModalBody()}</div>
    <div class="modal-footer" id="mcp-add-modal-footer">
      <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
    </div>`, { label: 'Add MCP server', wide: true });

  document.getElementById('modal-tab-catalog')?.addEventListener('click', () => {
    modalMode = 'catalog';
    document.getElementById('mcp-add-modal-body').innerHTML = renderModalBody();
    bindCatalogEvents();
  });
  document.getElementById('modal-tab-custom')?.addEventListener('click', () => {
    modalMode = 'custom';
    document.getElementById('mcp-add-modal-body').innerHTML = renderModalBody();
    document.getElementById('mcp-add-modal-footer').innerHTML = `
      <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
      <button class="btn btn-primary" id="mcp-custom-next">Next</button>`;
    bindCustomStepperEvents(1, {});
  });

  bindCatalogEvents();

  function bindCatalogEvents() {
    document.querySelectorAll('[data-action="mcp-catalog-add"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.serverName;
        const desc = btn.dataset.serverDesc;
        const user = state.people.find(p => p.isCurrentUser);
        const id = 'mcp-catalog-' + Date.now();
        addMcpServer({
          id,
          name,
          url: `https://${name.toLowerCase().replace(/\s+/g, '-')}.northwind.internal/mcp`,
          transport: 'Streamable HTTP',
          auth: 'Service principal',
          classificationCeiling: 'Internal',
          status: 'Connected',
          lastUsed: null,
          ownerId: user?.id || 'user-akbar',
          toolsCount: 4,
          callsToday: 0,
          blockedToday: 0,
          tools: [
            { name: 'list_items', description: `List items in ${name}.`, kind: 'Read', policy: 'Allow' },
            { name: 'get_item', description: `Get a single item from ${name}.`, kind: 'Read', policy: 'Allow' },
            { name: 'create_item', description: `Create an item in ${name}.`, kind: 'Write', policy: 'Ask first' },
            { name: 'update_item', description: `Update an item in ${name}.`, kind: 'Write', policy: 'Ask first' },
          ],
          activity: [],
        });
        closeModal();
        showToast(`${name} added — Connected`, 'success');
        window._mcpTab = 'tools';
        window.location.hash = `#/mcp/${id}`;
      });
    });
  }
}

function renderCustomStepperHtml(step, data) {
  const stepLabels = ['Endpoint', 'Auth', 'Test', 'Review'];
  const stepper = `
    <div class="wizard-stepper" style="margin-bottom:20px">
      ${stepLabels.map((lbl, i) => `
        <div class="stepper-step ${i + 1 === step ? 'active' : i + 1 < step ? 'done' : ''}">
          <div class="stepper-num">${i + 1 < step ? '✓' : i + 1}</div>
          <div class="stepper-label">${lbl}</div>
        </div>
        ${i < stepLabels.length - 1 ? '<div class="stepper-line"></div>' : ''}`).join('')}
    </div>`;

  if (step === 1) {
    return stepper + `
      <div class="form-group"><label for="cs-url">Endpoint URL</label><input id="cs-url" class="input" type="text" value="${escHtml(data.url || '')}" placeholder="https://example.com/mcp"></div>
      <div class="form-group">
        <label for="cs-transport">Transport</label>
        <select id="cs-transport" class="select">
          <option value="Streamable HTTP" ${data.transport === 'Streamable HTTP' ? 'selected' : ''}>Streamable HTTP</option>
          <option value="stdio in sandbox" ${data.transport === 'stdio in sandbox' ? 'selected' : ''}>stdio in sandbox</option>
        </select>
      </div>`;
  }
  if (step === 2) {
    return stepper + `
      <div class="form-group">
        <label for="cs-auth">Auth method</label>
        <select id="cs-auth" class="select">
          <option value="Service principal" ${data.auth === 'Service principal' ? 'selected' : ''}>Service principal</option>
          <option value="On-behalf-of user" ${data.auth === 'On-behalf-of user' ? 'selected' : ''}>On-behalf-of user</option>
        </select>
      </div>`;
  }
  if (step === 3) {
    return stepper + `<div id="cs-test-area"><p class="muted">Click "Test connection" to discover available tools.</p><button class="btn btn-secondary" id="cs-do-test">Test connection</button></div>`;
  }
  if (step === 4) {
    return stepper + `
      <div class="form-row">
        <div class="form-group">
          <label for="cs-ceiling">Classification ceiling</label>
          <select id="cs-ceiling" class="select">
            <option value="Public">Public</option>
            <option value="Internal" selected>Internal</option>
            <option value="Confidential">Confidential</option>
            <option value="PII">PII</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label>Allowed agents</label>
        <div class="ks-multiselect">
          ${(window.__kcStore?.getState()?.agents || []).map(a => `<label class="ks-check-label"><input type="checkbox" class="cs-agent-check" value="${escHtml(a.id)}"> ${escHtml(a.name)}</label>`).join('')}
        </div>
      </div>
      <div class="auth-success" style="margin-top:8px">12 tools discovered · 84ms · ${escHtml(data.url || 'custom-server')}</div>`;
  }
  return stepper;
}

function bindCustomStepperEvents(step, data) {
  const nextBtn = document.getElementById('mcp-custom-next');
  if (!nextBtn) return;
  nextBtn.onclick = () => {
    if (step === 1) {
      data.url = document.getElementById('cs-url')?.value?.trim() || '';
      data.transport = document.getElementById('cs-transport')?.value || 'Streamable HTTP';
      if (!data.url) return;
    } else if (step === 2) {
      data.auth = document.getElementById('cs-auth')?.value || 'Service principal';
    } else if (step === 3) {
    } else if (step === 4) {
      data.ceiling = document.getElementById('cs-ceiling')?.value || 'Internal';
      const agentIds = Array.from(document.querySelectorAll('.cs-agent-check:checked')).map(el => el.value);
      const user = window.__kcStore?.getState()?.people?.find(p => p.isCurrentUser);
      const id = 'mcp-custom-' + Date.now();
      addMcpServer({
        id,
        name: data.url || 'Custom server',
        url: data.url,
        transport: data.transport,
        auth: data.auth,
        classificationCeiling: data.ceiling,
        status: 'Pending security review',
        lastUsed: null,
        ownerId: user?.id || 'user-akbar',
        toolsCount: 12,
        callsToday: 0,
        blockedToday: 0,
        tools: Array.from({ length: 12 }, (_, i) => ({
          name: `tool_${i + 1}`,
          description: `Discovered tool ${i + 1}`,
          kind: i % 3 === 0 ? 'Write' : 'Read',
          policy: i % 3 === 0 ? 'Ask first' : 'Allow',
        })),
        activity: [],
      });
      agentIds.forEach(agId => attachMcpToAgent(agId, id));
      closeModal();
      showToast('Custom server submitted — Pending security review', 'info');
      window._mcpTab = 'tools';
      window.location.hash = `#/mcp/${id}`;
      return;
    }

    const nextStep = step + 1;
    document.getElementById('mcp-add-modal-body').innerHTML = renderCustomStepperHtml(nextStep, data);

    if (nextStep === 3) {
      document.getElementById('mcp-add-modal-footer').innerHTML = `
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-primary" id="mcp-custom-next">Test connection</button>`;
    } else if (nextStep === 4) {
      document.getElementById('mcp-add-modal-footer').innerHTML = `
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-primary" id="mcp-custom-next">Submit</button>`;
    } else {
      document.getElementById('mcp-add-modal-footer').innerHTML = `
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-primary" id="mcp-custom-next">Next</button>`;
    }

    if (nextStep === 3) {
      bindCustomStepperEvents(nextStep, data);
      const testBtn = document.getElementById('cs-do-test');
      if (testBtn) {
        testBtn.addEventListener('click', () => {
          testBtn.disabled = true;
          testBtn.textContent = 'Testing…';
          setTimeout(() => {
            document.getElementById('cs-test-area').innerHTML = `
              <div class="auth-success">12 tools discovered · 84ms</div>
              <p class="muted" style="margin-top:8px">Connection successful.</p>`;
            document.getElementById('mcp-add-modal-footer').innerHTML = `
              <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
              <button class="btn btn-primary" id="mcp-custom-next">Next</button>`;
            bindCustomStepperEvents(3, data);
          }, 1500);
        });
      }
    } else {
      bindCustomStepperEvents(nextStep, data);
    }
  };
}
