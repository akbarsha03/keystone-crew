import { getState, addItem } from '../store.js';
import { escHtml, showToast } from '../ui.js';
import { runAgentSim, autoAssignAgent } from '../sim.js';

export function openNewRequestModal() {
  const state = getState();
  const { openModal, closeModal } = window.__kcUI;

  openModal(`
    <div class="modal-header">
      <h2>New request</h2>
      <button class="modal-close" data-action="modal-close" aria-label="Close">✕</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label for="nr-title">Title <span class="required">*</span></label>
        <input id="nr-title" class="input" type="text" placeholder="What would you like to build?" required>
      </div>
      <div class="form-group">
        <label for="nr-desc">Description</label>
        <textarea id="nr-desc" class="input" rows="4" placeholder="Describe what you need in detail…"></textarea>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="nr-type">Type</label>
          <select id="nr-type" class="select">
            <option>Dashboard</option><option>Form app</option><option>Pipeline</option><option>Report</option><option>Question</option>
          </select>
        </div>
        <div class="form-group">
          <label for="nr-priority">Priority</label>
          <select id="nr-priority" class="select">
            <option value="medium" selected>Medium</option>
            <option value="low">Low</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="nr-cls">Classification</label>
          <select id="nr-cls" class="select">
            <option value="Internal" selected>Internal</option>
            <option value="Public">Public</option>
            <option value="Confidential">Confidential</option>
            <option value="PII">PII</option>
          </select>
        </div>
        <div class="form-group">
          <label for="nr-due">Due date</label>
          <input id="nr-due" class="input" type="date">
        </div>
      </div>
      <div class="form-group">
        <label for="nr-assignee">Assignee</label>
        <select id="nr-assignee" class="select">
          <option value="auto" selected>Auto-assign: best agent</option>
          ${state.agents.map(a => `<option value="${a.id}">${escHtml(a.name)} (agent)</option>`).join('')}
          ${state.people.map(p => `<option value="${p.id}">${escHtml(p.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Knowledge sources</label>
        <div class="ks-multiselect">
          ${state.knowledgeSources.map(src => `
            <label class="ks-check-label">
              <input type="checkbox" class="ks-check" value="${escHtml(src.id)}" data-action="new-request-ks-toggle" aria-label="${escHtml(src.name)}">
              ${escHtml(src.name)}
            </label>`).join('')}
        </div>
      </div>
      <div class="form-group">
        <label>Skills</label>
        <div class="ks-multiselect">
          ${(state.skills || []).map(sk => `<label class="ks-check-label"><input type="checkbox" class="nr-skill-check" value="${escHtml(sk.id)}"> ${escHtml(sk.name)} <span class="muted">${escHtml(sk.version)}</span></label>`).join('')}
        </div>
      </div>
      <div class="form-group">
        <label>MCP servers</label>
        <div class="ks-multiselect">
          ${(state.mcpServers || []).map(srv => `<label class="ks-check-label"><input type="checkbox" class="nr-mcp-check" value="${escHtml(srv.id)}"> ${escHtml(srv.name)}</label>`).join('')}
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
      <button class="btn btn-primary" id="nr-submit">Create request</button>
    </div>
  `, { label: 'New request', wide: true });

  document.getElementById('nr-submit').addEventListener('click', () => {
    const title = document.getElementById('nr-title').value.trim();
    if (!title) {
      document.getElementById('nr-title').focus();
      return;
    }

    const description = document.getElementById('nr-desc').value.trim();
    const type = document.getElementById('nr-type').value;
    const priority = document.getElementById('nr-priority').value;
    const classification = document.getElementById('nr-cls').value;
    const due = document.getElementById('nr-due').value;
    const assigneeVal = document.getElementById('nr-assignee').value;
    const ksSources = Array.from(document.querySelectorAll('.ks-check:checked')).map(el => el.value);

    const st = getState();
    const nextKey = 'KC-' + (st.items.length + 1);

    let assigneeId;
    if (assigneeVal === 'auto') {
      const st2 = getState();
      const tempItem = { type, assigneeId: null };
      const agent = autoAssignAgent(tempItem, st2.agents);
      assigneeId = agent?.id || 'agent-builder';
    } else {
      assigneeId = assigneeVal;
    }

    const item = {
      id: nextKey,
      key: nextKey,
      title,
      description,
      type,
      priority,
      status: 'backlog',
      assigneeId,
      classification,
      dueDate: due ? new Date(due).getTime() : null,
      knowledgeSources: ksSources,
      labels: [],
      publishTier: 'T2',
      checklist: [],
      previewAttached: false,
      watchers: ['user-akbar'],
    };

    addItem(item);
    closeModal();
    showToast(`${nextKey} created — agent starting work…`, 'success');

    const isAgent = st.agents.find(a => a.id === assigneeId);
    if (isAgent) {
      setTimeout(() => {
        runAgentSim(nextKey, (phase) => {
          if (phase === 'done') {
            showToast(`${nextKey} moved to In review — preview attached`, 'info');
          }
        });
      }, 500);
    }

    if (window.location.hash === '' || window.location.hash === '#/' || window.location.hash === '#/board') {
      const { renderBoard } = window.__kcViews;
      const c = document.getElementById('view-content');
      if (c && renderBoard) renderBoard(c);
    }
  });
}
