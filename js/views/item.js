import { getState, getItem, updateItem, addActivity, getCurrentUser } from '../store.js';
import { escHtml, formatDate, formatRelative, avatarHtml, priorityIcon, typeChip, statusBadge, classificationBadge, showToast, renderMarkdown } from '../ui.js';
import { simulateAgentReply, simulateRequestChanges } from '../sim.js';

const STATUSES = ['backlog', 'ready', 'in-progress', 'blocked', 'in-review', 'done'];
const STATUS_LABELS = { backlog: 'Backlog', ready: 'Ready', 'in-progress': 'In progress', blocked: 'Blocked', 'in-review': 'In review', done: 'Done' };
const CLASSIFICATIONS = ['Public', 'Internal', 'Confidential', 'PII'];
const TIERS = ['T0', 'T1', 'T2', 'T3', 'T4'];
const PRIORITIES = ['urgent', 'high', 'medium', 'low'];

function getAssignee(id) {
  if (!id) return null;
  const state = getState();
  return state.agents.find(a => a.id === id) || state.people.find(p => p.id === id) || null;
}

function activityIcon(type) {
  const icons = {
    created: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M7 2v10M2 7h10" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>`,
    assigned: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M3 7h8M8 4l3 3-3 3" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    'status-change': `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M2.5 9l2 2 2-2M4.5 11V7M9 5l2-2 2 2M11 3v4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    comment: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M2 2.5h10a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H7.5L5 12.5V10.5H2a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/></svg>`,
    'agent-step': `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="2.5" y="2.5" width="9" height="9" rx="2" stroke="currentColor" stroke-width="1.75"/><path d="M5 7h4M5 5h2M5 9h3" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>`,
  };
  return icons[type] || `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="7" cy="7" r="2" fill="currentColor"/></svg>`;
}

function activityItemHtml(act, state) {
  const actor = state.agents.find(a => a.id === act.actorId) || state.people.find(p => p.id === act.actorId);
  const isAgent = actor && state.agents.find(a => a.id === act.actorId);
  const avHtml = actor ? avatarHtml(isAgent ? null : actor, isAgent ? actor : null, 'xs') : '';

  if (act.type === 'ask-first' && !act.resolved) {
    const srv = (state.mcpServers || []).find(s => s.id === act.mcpServerId);
    return `
      <div class="timeline-item timeline-agent-step" id="ask-first-${escHtml(act.askFirstId || act.id)}">
        <div class="timeline-icon">${activityIcon('agent-step')}</div>
        <div class="timeline-body">
          <div class="timeline-header">
            ${avHtml}
            <span class="timeline-actor">${actor ? escHtml(actor.name) : 'System'}</span>
            <span class="timeline-time">${formatRelative(act.timestamp)}</span>
          </div>
          <div class="ask-first-banner" style="margin-top:6px">
            <div class="ask-first-banner-title">⚠ Approval required</div>
            <div class="timeline-text">${escHtml(act.text)}</div>
            <div class="ask-first-banner-actions">
              <button class="btn btn-primary btn-sm" data-action="item-approve-tool-call" data-item-id="${escHtml(state.items.find(i => (i.askFirstPending || {}).id === act.askFirstId)?.id || '')}" data-ask-id="${escHtml(act.askFirstId || act.id)}">Approve</button>
              <button class="btn btn-secondary btn-sm" data-action="item-deny-tool-call" data-item-id="${escHtml(state.items.find(i => (i.askFirstPending || {}).id === act.askFirstId)?.id || '')}" data-ask-id="${escHtml(act.askFirstId || act.id)}">Deny</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  const textHtml = act.text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="tool-chip-mono">$1</code>');

  return `
    <div class="timeline-item timeline-${act.type}">
      <div class="timeline-icon">${activityIcon(act.type)}</div>
      <div class="timeline-body">
        <div class="timeline-header">
          ${avHtml}
          <span class="timeline-actor">${actor ? escHtml(actor.name) : 'System'}</span>
          <span class="timeline-time">${formatRelative(act.timestamp)}</span>
        </div>
        <div class="timeline-text">${textHtml}</div>
        ${act.steps ? `<div class="timeline-steps">${act.steps.map(s => {
          const stepHtml = s.replace(/`([^`]+)`/g, '<code class="tool-chip-mono">$1</code>');
          return `<div class="timeline-step">▸ ${stepHtml}</div>`;
        }).join('')}</div>` : ''}
      </div>
    </div>`;
}

function previewChartSvg(title) {
  const chartTitle = title ? title.slice(0, 36) + (title.length > 36 ? '…' : '') : 'Preview';
  return `<svg viewBox="0 0 320 140" xmlns="http://www.w3.org/2000/svg" class="preview-chart">
    <rect width="320" height="140" fill="#f0fdf8" rx="8"/>
    <text x="12" y="18" font-size="10" fill="#0f766e" font-weight="600">${escHtml(chartTitle)}</text>
    <g transform="translate(12,26)">
      ${['EMEA','APAC','AMER','LATAM'].map((r, i) => {
        const actual = [78, 92, 65, 45][i];
        const plan = [85, 88, 80, 50][i];
        const y = i * 24;
        return `<text x="0" y="${y + 12}" font-size="10" fill="#374151">${r}</text>
          <rect x="38" y="${y + 3}" width="${plan}" height="9" fill="#d1fae5" rx="2"/>
          <rect x="38" y="${y + 3}" width="${actual}" height="9" fill="#0f766e" rx="2" opacity="0.85"/>
          <text x="${38 + plan + 4}" y="${y + 12}" font-size="9" fill="#6b7280">${actual}%</text>`;
      }).join('')}
    </g>
    <g transform="translate(12,124)">
      <rect width="10" height="8" fill="#0f766e" rx="1"/><text x="14" y="8" font-size="9" fill="#6b7280">Actual</text>
      <rect x="60" width="10" height="8" fill="#d1fae5" rx="1"/><text x="74" y="8" font-size="9" fill="#6b7280">Plan</text>
    </g>
  </svg>`;
}

export function renderItem(container, itemId) {
  const state = getState();
  const item = getItem(itemId);
  if (!item) {
    container.innerHTML = `<div class="empty-state"><div class="empty-title">Item not found</div><p>KC item "${escHtml(itemId)}" doesn't exist.</p><a href="#/board" class="btn btn-secondary">Back to board</a></div>`;
    return;
  }

  const assignee = getAssignee(item.assigneeId);
  const isAgent = assignee && state.agents.find(a => a.id === assignee.id);
  const activity = state.activityByItem?.[itemId] || [];
  const currentUser = getCurrentUser();

  const mentionables = [
    ...state.people.map(p => `@${p.name}`),
    ...state.agents.map(a => `@${a.name}`)
  ];

  container.innerHTML = `
    <div class="item-detail-layout">
      <div class="item-main">
        <div class="item-breadcrumb">
          <a href="#/board" class="breadcrumb-link">Board</a>
          <span class="breadcrumb-sep">›</span>
          <span>${escHtml(item.key)}</span>
        </div>
        ${item.askFirstPending ? `
        <div class="ask-first-banner">
          <div class="ask-first-banner-title">⚠ Approval required — Ask first</div>
          <div class="timeline-text">${escHtml(item.askFirstPending.message)}</div>
          <div class="ask-first-banner-actions">
            <button class="btn btn-primary btn-sm" data-action="item-approve-tool-call" data-item-id="${escHtml(item.id)}" data-ask-id="${escHtml(item.askFirstPending.id)}">Approve</button>
            <button class="btn btn-secondary btn-sm" data-action="item-deny-tool-call" data-item-id="${escHtml(item.id)}" data-ask-id="${escHtml(item.askFirstPending.id)}">Deny</button>
          </div>
        </div>` : ''}
        <div class="item-title-row">
          <h1 class="item-title" id="item-title-display" data-item-id="${escHtml(item.id)}">${escHtml(item.title)}</h1>
          <button class="btn btn-ghost btn-sm" data-action="item-edit-title" data-item-id="${escHtml(item.id)}" aria-label="Edit title">✎ Edit</button>
        </div>
        <div class="item-desc-section">
          <div class="item-desc" id="item-desc-display">${escHtml(item.description) || '<em class="muted">No description yet.</em>'}</div>
          <button class="btn btn-ghost btn-sm" data-action="item-edit-desc" data-item-id="${escHtml(item.id)}" aria-label="Edit description">✎ Edit</button>
        </div>
        <div class="item-section">
          <div class="section-label">Checklist</div>
          <div class="checklist" id="item-checklist">
            ${item.checklist.map(c => `
              <div class="checklist-item">
                <input type="checkbox" id="chk-${escHtml(c.id)}" ${c.done ? 'checked' : ''} data-action="item-checklist-toggle" data-item-id="${escHtml(item.id)}" data-check-id="${escHtml(c.id)}" aria-label="${escHtml(c.text)}">
                <label for="chk-${escHtml(c.id)}" class="${c.done ? 'done' : ''}">${escHtml(c.text)}</label>
              </div>`).join('') || '<p class="muted">No checklist items.</p>'}
          </div>
          <button class="btn btn-ghost btn-sm" data-action="item-add-checklist" data-item-id="${escHtml(item.id)}">+ Add item</button>
        </div>

        <div class="item-section">
          <div class="section-label">Activity</div>
          <div class="timeline" id="item-timeline">
            ${activity.map(a => activityItemHtml(a, state)).join('') || '<p class="muted">No activity yet.</p>'}
          </div>
        </div>

        ${item.previewAttached ? `
        <div class="item-section">
          <div class="section-label">Preview</div>
          <div class="preview-card">
            ${previewChartSvg(item.title)}
            <div class="preview-card-footer">
              <span class="muted">v3 · generated 2m ago</span>
              <button class="btn btn-secondary btn-sm" data-action="item-open-preview" data-item-id="${escHtml(item.id)}">Open preview</button>
            </div>
          </div>
        </div>` : ''}

        ${item.knowledgeSources.length ? `
        <div class="item-section">
          <div class="section-label">Knowledge used</div>
          <div class="ks-chips">
            ${item.knowledgeSources.map(srcId => {
              const src = state.knowledgeSources.find(s => s.id === srcId);
              return src ? `<span class="chip chip-blue">${escHtml(src.name)}</span>` : '';
            }).join('')}
          </div>
        </div>` : ''}

        <div class="item-section item-comment-section">
          <div class="section-label">Comment</div>
          <textarea class="input comment-textarea" id="comment-input" placeholder="Write a comment… (@mention to notify)" rows="3" aria-label="Write a comment"></textarea>
          <div class="comment-actions">
            <button class="btn btn-secondary btn-sm" data-action="item-ask-agent" data-item-id="${escHtml(item.id)}">Ask agent</button>
            <button class="btn btn-primary btn-sm" data-action="item-post-comment" data-item-id="${escHtml(item.id)}">Comment</button>
          </div>
        </div>

        <div class="item-section item-primary-actions">
          <button class="btn btn-primary" data-action="item-approve" data-item-id="${escHtml(item.id)}">Approve</button>
          <button class="btn btn-secondary" data-action="item-request-changes" data-item-id="${escHtml(item.id)}">Request changes</button>
          <button class="btn btn-ghost" data-action="item-watch" data-item-id="${escHtml(item.id)}">${item.watchers?.includes(currentUser?.id) ? 'Watching' : 'Watch'}</button>
          <button class="btn btn-ghost" data-action="item-copy-link" data-item-id="${escHtml(item.id)}">Copy link</button>
          <button class="btn btn-ghost btn-danger" data-action="item-archive" data-item-id="${escHtml(item.id)}">Archive</button>
        </div>
      </div>

      <aside class="item-meta-panel">
        <div class="meta-group">
          <div class="meta-label">Status</div>
          <select class="select select-sm" data-action="item-set-status" data-item-id="${escHtml(item.id)}" aria-label="Set status">
            ${STATUSES.map(s => `<option value="${s}" ${item.status === s ? 'selected' : ''}>${STATUS_LABELS[s]}</option>`).join('')}
          </select>
        </div>
        <div class="meta-group">
          <div class="meta-label">Assignee</div>
          <select class="select select-sm" data-action="item-set-assignee" data-item-id="${escHtml(item.id)}" aria-label="Set assignee">
            <option value="">Unassigned</option>
            ${state.people.map(p => `<option value="${p.id}" ${item.assigneeId === p.id ? 'selected' : ''}>${escHtml(p.name)}</option>`).join('')}
            ${state.agents.map(a => `<option value="${a.id}" ${item.assigneeId === a.id ? 'selected' : ''}>${escHtml(a.name)} (agent)</option>`).join('')}
          </select>
        </div>
        <div class="meta-group">
          <div class="meta-label">Priority</div>
          <select class="select select-sm" data-action="item-set-priority" data-item-id="${escHtml(item.id)}" aria-label="Set priority">
            ${PRIORITIES.map(p => `<option value="${p}" ${item.priority === p ? 'selected' : ''}>${p.charAt(0).toUpperCase() + p.slice(1)}</option>`).join('')}
          </select>
        </div>
        <div class="meta-group">
          <div class="meta-label">Type</div>
          <select class="select select-sm" data-action="item-set-type" data-item-id="${escHtml(item.id)}" aria-label="Set type">
            ${['Dashboard','Form app','Pipeline','Report','Question'].map(t => `<option value="${t}" ${item.type === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
        <div class="meta-group">
          <div class="meta-label">Classification</div>
          <select class="select select-sm" data-action="item-set-classification" data-item-id="${escHtml(item.id)}" aria-label="Set classification">
            ${CLASSIFICATIONS.map(c => `<option value="${c}" ${item.classification === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="meta-group">
          <div class="meta-label">Publish tier</div>
          <select class="select select-sm" data-action="item-set-tier" data-item-id="${escHtml(item.id)}" aria-label="Set publish tier">
            ${TIERS.map(t => `<option value="${t}" ${item.publishTier === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
        <div class="meta-group">
          <div class="meta-label">Due date</div>
          <input type="date" class="input input-sm" data-action="item-set-due" data-item-id="${escHtml(item.id)}" value="${item.dueDate ? new Date(item.dueDate).toISOString().split('T')[0] : ''}" aria-label="Set due date">
        </div>
        <div class="meta-group">
          <div class="meta-label">Labels</div>
          <div class="label-chips">
            ${(item.labels || []).map(l => `<span class="chip chip-grey label-chip">${escHtml(l)} <button class="chip-remove" data-action="item-remove-label" data-item-id="${escHtml(item.id)}" data-label="${escHtml(l)}" aria-label="Remove ${escHtml(l)}">✕</button></span>`).join('')}
          </div>
          <button class="btn btn-ghost btn-sm" data-action="item-add-label" data-item-id="${escHtml(item.id)}">+ Add label</button>
        </div>
      </aside>
    </div>`;
}

export function handleItemAction(action, el, event) {
  const container = document.getElementById('view-content');
  const itemId = el.dataset.itemId;
  const item = itemId ? getItem(itemId) : null;
  const state = getState();

  if (action === 'item-edit-title' && item) {
    const display = document.getElementById('item-title-display');
    if (!display) return true;
    const input = document.createElement('input');
    input.className = 'input item-title-edit';
    input.value = item.title;
    input.setAttribute('aria-label', 'Edit title');
    display.replaceWith(input);
    input.focus();
    input.select();

    function saveTitle() {
      const newTitle = input.value.trim();
      if (newTitle && newTitle !== item.title) {
        updateItem(itemId, { title: newTitle });
        addActivity(itemId, { id: `edit-title-${Date.now()}`, type: 'status-change', actorId: getCurrentUser()?.id, timestamp: Date.now(), text: `Title updated` });
        showToast('Title updated', 'success');
      }
      renderItem(container, itemId);
    }

    input.addEventListener('blur', saveTitle);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveTitle(); } if (e.key === 'Escape') renderItem(container, itemId); });
    return true;
  }

  if (action === 'item-edit-desc' && item) {
    const display = document.getElementById('item-desc-display');
    if (!display) return true;
    const ta = document.createElement('textarea');
    ta.className = 'input item-desc-edit';
    ta.value = item.description;
    ta.rows = 5;
    ta.setAttribute('aria-label', 'Edit description');
    display.replaceWith(ta);
    ta.focus();

    function saveDesc() {
      updateItem(itemId, { description: ta.value.trim() });
      showToast('Description updated', 'success');
      renderItem(container, itemId);
    }
    ta.addEventListener('blur', saveDesc);
    ta.addEventListener('keydown', e => { if (e.key === 'Escape') renderItem(container, itemId); });
    return true;
  }

  if (action === 'item-checklist-toggle' && item) {
    const checkId = el.dataset.checkId;
    const updated = item.checklist.map(c => c.id === checkId ? { ...c, done: el.checked } : c);
    updateItem(itemId, { checklist: updated });
    return true;
  }

  if (action === 'item-add-checklist' && item) {
    const text = prompt('Checklist item:');
    if (!text || !text.trim()) return true;
    const updated = [...item.checklist, { id: `chk-${Date.now()}`, text: text.trim(), done: false }];
    updateItem(itemId, { checklist: updated });
    renderItem(container, itemId);
    return true;
  }

  if (action === 'item-set-status' && item) {
    const newStatus = el.value;
    if (newStatus !== item.status) {
      updateItem(itemId, { status: newStatus });
      addActivity(itemId, { id: `st-${Date.now()}`, type: 'status-change', actorId: getCurrentUser()?.id, timestamp: Date.now(), text: `Status changed to ${STATUS_LABELS[newStatus]}` });
      showToast(`Status → ${STATUS_LABELS[newStatus]}`, 'success');
    }
    return true;
  }

  if (action === 'item-set-assignee' && item) {
    updateItem(itemId, { assigneeId: el.value || null });
    const a = el.value ? (state.agents.find(ag => ag.id === el.value) || state.people.find(p => p.id === el.value)) : null;
    if (a) addActivity(itemId, { id: `asgn-${Date.now()}`, type: 'assigned', actorId: getCurrentUser()?.id, timestamp: Date.now(), text: `Assigned to ${a.name}` });
    showToast('Assignee updated', 'success');
    return true;
  }

  if (action === 'item-set-priority' && item) {
    updateItem(itemId, { priority: el.value });
    showToast('Priority updated', 'success');
    return true;
  }

  if (action === 'item-set-type' && item) {
    updateItem(itemId, { type: el.value });
    showToast('Type updated', 'success');
    return true;
  }

  if (action === 'item-set-classification' && item) {
    updateItem(itemId, { classification: el.value });
    showToast('Classification updated', 'success');
    return true;
  }

  if (action === 'item-set-tier' && item) {
    updateItem(itemId, { publishTier: el.value });
    showToast('Tier updated', 'success');
    return true;
  }

  if (action === 'item-set-due' && item) {
    const val = el.value;
    updateItem(itemId, { dueDate: val ? new Date(val).getTime() : null });
    showToast('Due date updated', 'success');
    return true;
  }

  if (action === 'item-add-label' && item) {
    const label = prompt('Label text:');
    if (!label || !label.trim()) return true;
    updateItem(itemId, { labels: [...(item.labels || []), label.trim()] });
    renderItem(container, itemId);
    return true;
  }

  if (action === 'item-remove-label' && item) {
    const label = el.dataset.label;
    updateItem(itemId, { labels: (item.labels || []).filter(l => l !== label) });
    renderItem(container, itemId);
    return true;
  }

  if (action === 'item-post-comment' && item) {
    const textarea = document.getElementById('comment-input');
    const text = textarea?.value?.trim();
    if (!text) { showToast('Write something first', 'warning'); return true; }
    addActivity(itemId, { id: `cmt-${Date.now()}`, type: 'comment', actorId: getCurrentUser()?.id, timestamp: Date.now(), text });
    if (textarea) textarea.value = '';
    renderItem(container, itemId);
    showToast('Comment posted', 'success');
    return true;
  }

  if (action === 'item-ask-agent' && item) {
    const textarea = document.getElementById('comment-input');
    const question = textarea?.value?.trim() || 'Can you provide an update on this item?';
    addActivity(itemId, { id: `ask-${Date.now()}`, type: 'comment', actorId: getCurrentUser()?.id, timestamp: Date.now(), text: `Ask agent: ${question}` });
    if (textarea) textarea.value = '';
    const timelineEl = document.getElementById('item-timeline');
    if (timelineEl) {
      const indicator = document.createElement('div');
      indicator.className = 'timeline-item typing-indicator';
      indicator.innerHTML = `<div class="timeline-icon"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="2.5" y="2.5" width="9" height="9" rx="2" stroke="currentColor" stroke-width="1.75"/><path d="M5 7h4M5 5h2M5 9h3" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg></div><div class="timeline-body"><span class="typing-dots"><span>.</span><span>.</span><span>.</span></span></div>`;
      timelineEl.appendChild(indicator);
      timelineEl.scrollTop = timelineEl.scrollHeight;
    }
    simulateAgentReply(itemId, question, () => {
      renderItem(container, itemId);
    });
    return true;
  }

  if (action === 'item-approve' && item) {
    updateItem(itemId, { status: 'done' });
    addActivity(itemId, { id: `appr-${Date.now()}`, type: 'status-change', actorId: getCurrentUser()?.id, timestamp: Date.now(), text: 'Approved — moved to Done' });
    showToast(`${itemId} approved`, 'success');
    renderItem(container, itemId);
    return true;
  }

  if (action === 'item-request-changes' && item) {
    const { openModal, closeModal } = window.__kcUI;
    openModal(`
      <div class="modal-header"><h2>Request changes</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body">
        <div class="form-group">
          <label for="change-reason">Reason for requesting changes</label>
          <textarea id="change-reason" class="input" rows="4" placeholder="Describe what needs to be changed…"></textarea>
        </div>
        <p class="muted">The item will move back to In progress. The agent will acknowledge and begin revisions.</p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-primary" id="req-changes-submit">Request changes</button>
      </div>`, { label: 'Request changes' });

    document.getElementById('req-changes-submit').addEventListener('click', () => {
      const reason = document.getElementById('change-reason').value.trim() || 'No reason given';
      closeModal();
      simulateRequestChanges(itemId, reason, () => renderItem(container, itemId));
      showToast('Changes requested — agent is revising', 'info');
    });
    return true;
  }

  if (action === 'item-watch' && item) {
    const userId = getCurrentUser()?.id;
    const watching = (item.watchers || []).includes(userId);
    updateItem(itemId, { watchers: watching ? (item.watchers || []).filter(w => w !== userId) : [...(item.watchers || []), userId] });
    showToast(watching ? 'Unwatched' : 'Now watching', 'success');
    renderItem(container, itemId);
    return true;
  }

  if (action === 'item-copy-link') {
    const url = window.location.origin + window.location.pathname + `#/item/${itemId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast('Link copied to clipboard', 'success');
    return true;
  }

  if (action === 'copy-item-link') {
    const id = el.dataset.itemId;
    const url = window.location.origin + window.location.pathname + `#/item/${id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast('Link copied', 'success');
    return true;
  }

  if (action === 'item-archive' && item) {
    const { openModal, closeModal } = window.__kcUI;
    openModal(`
      <div class="modal-header"><h2>Archive item</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body"><p>Archive <strong>${escHtml(item.key)}</strong>? It will be hidden from the board but not deleted.</p></div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-danger" id="archive-confirm">Archive</button>
      </div>`, { label: 'Archive item' });
    document.getElementById('archive-confirm').addEventListener('click', () => {
      updateItem(itemId, { archived: true, status: 'done' });
      closeModal();
      showToast(`${itemId} archived`, 'info');
      window.location.hash = '#/board';
    });
    return true;
  }

  if (action === 'item-approve-tool-call') {
    const askId = el.dataset.askId;
    if (item && item.askFirstPending && item.askFirstPending.id === askId) {
      const agent = state.agents.find(a => a.id === item.askFirstPending.agentId) || state.agents[0];
      updateItem(itemId, { askFirstPending: null });
      addActivity(itemId, {
        id: `ask-approved-${Date.now()}`,
        type: 'agent-step',
        actorId: getCurrentUser()?.id,
        timestamp: Date.now(),
        text: `Approved tool call \`${item.askFirstPending.mcpServer ? item.askFirstPending.mcpServer.replace('mcp-', '') : 'databricks'}.${item.askFirstPending.tool || 'run_job'}\``,
        steps: ['Approval granted by user', 'Tool call proceeding'],
      });
      setTimeout(() => {
        addActivity(itemId, {
          id: `ask-exec-${Date.now()}`,
          type: 'agent-step',
          actorId: agent?.id,
          timestamp: Date.now(),
          text: `Tool call \`databricks.run_job\` completed successfully`,
          steps: ['Job triggered on Databricks', 'Pipeline run started'],
        });
        const container = document.getElementById('view-content');
        if (container && window.location.hash.includes(itemId)) renderItem(container, itemId);
      }, 1500);
      showToast('Tool call approved — agent proceeding', 'success');
      renderItem(container, itemId);
    }
    return true;
  }

  if (action === 'item-deny-tool-call') {
    const askId = el.dataset.askId;
    if (item && item.askFirstPending && item.askFirstPending.id === askId) {
      const agent = state.agents.find(a => a.id === item.askFirstPending.agentId) || state.agents[0];
      updateItem(itemId, { askFirstPending: null });
      addActivity(itemId, {
        id: `ask-denied-${Date.now()}`,
        type: 'agent-step',
        actorId: getCurrentUser()?.id,
        timestamp: Date.now(),
        text: `Denied tool call \`databricks.run_job\` — agent will not proceed`,
        steps: ['Denial recorded', 'Agent notified'],
      });
      showToast('Tool call denied', 'warning');
      renderItem(container, itemId);
    }
    return true;
  }

  if (action === 'item-open-preview' && item) {
    const { openModal } = window.__kcUI;
    openModal(`
      <div class="modal-header"><h2>${escHtml(item.key)} — Preview</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body">
        <div class="preview-modal-chart">
          ${previewChartSvg(item.title)}
        </div>
        <p class="muted" style="text-align:center;margin-top:12px;">This is a generated preview attached by the Builder agent. Open the full app to interact.</p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Close</button>
      </div>`, { label: 'Preview', wide: true });
    return true;
  }

  return false;
}
