import { getState, updateItem, addItem, addActivity, getCurrentUser } from '../store.js';
import { escHtml, formatDate, avatarHtml, priorityIcon, typeChip, statusBadge, showToast } from '../ui.js';

const COLUMNS = [
  { id: 'backlog', label: 'Backlog' },
  { id: 'ready', label: 'Ready' },
  { id: 'in-progress', label: 'In progress' },
  { id: 'blocked', label: 'Blocked' },
  { id: 'in-review', label: 'In review' },
  { id: 'done', label: 'Done' },
];

let filters = { search: '', assignee: '', type: '', priority: '' };
let groupBy = 'status';
let viewMode = 'board';
let dragItemId = null;

function getAssignee(id) {
  if (!id) return null;
  const state = getState();
  return state.agents.find(a => a.id === id) || state.people.find(p => p.id === id) || null;
}

function filteredItems() {
  const state = getState();
  return state.items.filter(item => {
    if (filters.search && !item.title.toLowerCase().includes(filters.search.toLowerCase()) && !item.key.toLowerCase().includes(filters.search.toLowerCase())) return false;
    if (filters.assignee === 'agents' && !item.assigneeId?.startsWith('agent-')) return false;
    if (filters.assignee === 'people' && (!item.assigneeId || item.assigneeId?.startsWith('agent-'))) return false;
    if (filters.assignee && filters.assignee !== 'agents' && filters.assignee !== 'people' && item.assigneeId !== filters.assignee) return false;
    if (filters.type && item.type !== filters.type) return false;
    if (filters.priority && item.priority !== filters.priority) return false;
    return true;
  });
}

function cardHtml(item) {
  const state = getState();
  const assignee = getAssignee(item.assigneeId);
  const isAgent = assignee && state.agents.find(a => a.id === assignee.id);
  const avHtml = assignee ? avatarHtml(isAgent ? null : assignee, isAgent ? assignee : null, 'sm') : `<div class="avatar avatar-sm avatar-empty" title="Unassigned">—</div>`;

  return `
    <div class="board-card" draggable="true" data-item-id="${escHtml(item.id)}" data-action="card-drag-start" tabindex="0" role="article" aria-label="${escHtml(item.key)}: ${escHtml(item.title)}">
      <div class="card-header">
        <span class="card-key">${escHtml(item.key)}</span>
        ${typeChip(item.type)}
        <div class="card-header-actions">
          <button class="icon-btn card-menu-btn" data-action="card-menu" data-item-id="${escHtml(item.id)}" aria-label="Card menu" aria-haspopup="true">⋯</button>
        </div>
      </div>
      <a href="${'#/item/' + item.id}" class="card-title" data-action="open-item" data-item-id="${escHtml(item.id)}">${escHtml(item.title)}</a>
      <div class="card-meta">
        ${priorityIcon(item.priority)}
        ${avHtml}
        ${item.knowledgeSources.length ? `<span class="card-ks-count" title="${item.knowledgeSources.length} knowledge source(s)"><svg width="11" height="11" viewBox="0 0 11 11" fill="none" xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle" aria-hidden="true"><rect x="1" y="1" width="6" height="8" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="4" y="3" width="6" height="8" rx="1" stroke="currentColor" stroke-width="1.5"/></svg> ${item.knowledgeSources.length}</span>` : ''}
        ${item.dueDate ? `<span class="card-due ${item.dueDate < Date.now() ? 'overdue' : ''}">${formatDate(item.dueDate)}</span>` : ''}
      </div>
    </div>`;
}

function columnHtml(col, items) {
  return `
    <div class="board-column" data-col-id="${col.id}" data-action="col-dragover">
      <div class="col-header">
        <span class="col-label">${escHtml(col.label)}</span>
        <span class="col-count">${items.length}</span>
        <button class="icon-btn col-add-btn" data-action="quick-add" data-col-id="${escHtml(col.id)}" aria-label="Add item to ${escHtml(col.label)}">+</button>
      </div>
      <div class="col-cards" data-col-id="${col.id}">
        ${items.map(cardHtml).join('')}
      </div>
    </div>`;
}

function assigneeOptions() {
  const state = getState();
  const opts = [`<option value="">All assignees</option>`, `<option value="agents">Agents only</option>`, `<option value="people">People only</option>`];
  for (const p of state.people) opts.push(`<option value="${p.id}">${escHtml(p.name)}</option>`);
  for (const a of state.agents) opts.push(`<option value="${a.id}">${escHtml(a.name)} (agent)</option>`);
  return opts.join('');
}

export function renderBoard(container) {
  const items = filteredItems();
  const byStatus = {};
  for (const col of COLUMNS) byStatus[col.id] = [];
  for (const item of items) {
    if (byStatus[item.status]) byStatus[item.status].push(item);
  }

  if (viewMode === 'list') {
    renderListView(container, items);
    return;
  }

  container.innerHTML = `
    <div class="view-header">
      <h1>Board</h1>
      <div class="view-actions">
        <div class="filter-bar">
          <input class="search-input" type="search" placeholder="Search items…" value="${escHtml(filters.search)}" data-action="board-search" aria-label="Search items">
          <select class="select-sm" data-action="board-filter-assignee" aria-label="Filter by assignee">
            ${assigneeOptions()}
          </select>
          <select class="select-sm" data-action="board-filter-type" aria-label="Filter by type">
            <option value="">All types</option>
            <option value="Dashboard">Dashboard</option>
            <option value="Form app">Form app</option>
            <option value="Pipeline">Pipeline</option>
            <option value="Report">Report</option>
            <option value="Question">Question</option>
          </select>
          <select class="select-sm" data-action="board-filter-priority" aria-label="Filter by priority">
            <option value="">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select class="select-sm" data-action="board-group-by" aria-label="Group by">
            <option value="status" ${groupBy === 'status' ? 'selected' : ''}>Group by: Status</option>
            <option value="assignee" ${groupBy === 'assignee' ? 'selected' : ''}>Group by: Assignee</option>
          </select>
        </div>
        <div class="view-toggle">
          <button class="icon-btn ${viewMode === 'board' ? 'active' : ''}" data-action="board-view-toggle" data-view="board" aria-label="Board view" title="Board view"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="4" height="12" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="7.5" y="1" width="4" height="7" rx="1" stroke="currentColor" stroke-width="1.5"/></svg></button>
          <button class="icon-btn ${viewMode === 'list' ? 'active' : ''}" data-action="board-view-toggle" data-view="list" aria-label="List view" title="List view"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M2 3.5h10M2 7h10M2 10.5h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
        </div>
      </div>
    </div>
    <div class="board-columns">
      ${COLUMNS.map(col => columnHtml(col, byStatus[col.id])).join('')}
    </div>`;

  const searchInput = container.querySelector('[data-action="board-search"]');
  if (searchInput) searchInput.value = filters.search;
  const assigneeSelect = container.querySelector('[data-action="board-filter-assignee"]');
  if (assigneeSelect) assigneeSelect.value = filters.assignee;
  const typeSelect = container.querySelector('[data-action="board-filter-type"]');
  if (typeSelect) typeSelect.value = filters.type;
  const prioritySelect = container.querySelector('[data-action="board-filter-priority"]');
  if (prioritySelect) prioritySelect.value = filters.priority;

  setupDragAndDrop(container);
}

function renderListView(container, items) {
  const state = getState();
  container.innerHTML = `
    <div class="view-header">
      <h1>Board</h1>
      <div class="view-actions">
        <div class="filter-bar">
          <input class="search-input" type="search" placeholder="Search items…" value="${escHtml(filters.search)}" data-action="board-search" aria-label="Search items">
        </div>
        <div class="view-toggle">
          <button class="icon-btn" data-action="board-view-toggle" data-view="board" aria-label="Board view" title="Board view"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="4" height="12" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="7.5" y="1" width="4" height="7" rx="1" stroke="currentColor" stroke-width="1.5"/></svg></button>
          <button class="icon-btn active" data-action="board-view-toggle" data-view="list" aria-label="List view" title="List view"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M2 3.5h10M2 7h10M2 10.5h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
        </div>
      </div>
    </div>
    <div class="card">
      <table class="data-table">
        <thead>
          <tr>
            <th>Key</th>
            <th>Title</th>
            <th>Type</th>
            <th>Priority</th>
            <th>Status</th>
            <th>Assignee</th>
            <th>Due</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(item => {
            const assignee = getAssignee(item.assigneeId);
            const isAgent = assignee && state.agents.find(a => a.id === assignee.id);
            return `<tr>
              <td><a href="#/item/${item.id}" data-action="open-item" data-item-id="${escHtml(item.id)}" class="link">${escHtml(item.key)}</a></td>
              <td><a href="#/item/${item.id}" data-action="open-item" data-item-id="${escHtml(item.id)}" class="link">${escHtml(item.title)}</a></td>
              <td>${typeChip(item.type)}</td>
              <td>${priorityIcon(item.priority)} ${escHtml(item.priority)}</td>
              <td>${statusBadge(item.status)}</td>
              <td>${assignee ? escHtml(assignee.name) + (isAgent ? ' (AI)' : '') : '—'}</td>
              <td class="${item.dueDate && item.dueDate < Date.now() ? 'overdue' : ''}">${formatDate(item.dueDate)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

function setupDragAndDrop(container) {
  container.querySelectorAll('.board-card').forEach(card => {
    card.addEventListener('dragstart', e => {
      dragItemId = card.dataset.itemId;
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      dragItemId = null;
      container.querySelectorAll('.col-cards').forEach(c => c.classList.remove('drag-over'));
    });
  });

  container.querySelectorAll('.col-cards').forEach(col => {
    col.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      col.classList.add('drag-over');
    });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', e => {
      e.preventDefault();
      col.classList.remove('drag-over');
      if (!dragItemId) return;
      const newStatus = col.dataset.colId;
      const item = getState().items.find(i => i.id === dragItemId);
      if (!item || item.status === newStatus) return;
      const oldStatus = item.status;
      updateItem(dragItemId, { status: newStatus });
      addActivity(dragItemId, {
        id: `drag-${Date.now()}`,
        type: 'status-change',
        actorId: getCurrentUser()?.id || 'user-akbar',
        timestamp: Date.now(),
        text: `Moved from ${COLUMNS.find(c => c.id === oldStatus)?.label || oldStatus} to ${COLUMNS.find(c => c.id === newStatus)?.label || newStatus}`,
      });
      showToast(`Moved to ${COLUMNS.find(c => c.id === newStatus)?.label || newStatus}`, 'success');
      renderBoard(container);
    });
  });
}

export function handleBoardAction(action, el, event) {
  const container = document.getElementById('view-content');

  if (action === 'board-search') {
    filters.search = el.value;
    renderBoard(container);
    return true;
  }
  if (action === 'board-filter-assignee') {
    filters.assignee = el.value;
    renderBoard(container);
    return true;
  }
  if (action === 'board-filter-type') {
    filters.type = el.value;
    renderBoard(container);
    return true;
  }
  if (action === 'board-filter-priority') {
    filters.priority = el.value;
    renderBoard(container);
    return true;
  }
  if (action === 'board-group-by') {
    groupBy = el.value;
    renderBoard(container);
    return true;
  }
  if (action === 'board-view-toggle') {
    viewMode = el.dataset.view;
    renderBoard(container);
    return true;
  }
  if (action === 'card-drag-start') {
    return true;
  }
  if (action === 'card-menu') {
    const itemId = el.dataset.itemId;
    openCardMenu(el, itemId);
    return true;
  }
  if (action === 'card-move-to') {
    const { itemId, status } = el.dataset;
    const item = getState().items.find(i => i.id === itemId);
    if (item && item.status !== status) {
      const oldStatus = item.status;
      updateItem(itemId, { status });
      addActivity(itemId, {
        id: `move-${Date.now()}`,
        type: 'status-change',
        actorId: getCurrentUser()?.id || 'user-akbar',
        timestamp: Date.now(),
        text: `Moved to ${COLUMNS.find(c => c.id === status)?.label || status}`,
      });
      showToast(`Moved to ${COLUMNS.find(c => c.id === status)?.label || status}`, 'success');
    }
    renderBoard(container);
    return true;
  }
  if (action === 'quick-add') {
    const colId = el.dataset.colId;
    openQuickAdd(colId, container);
    return true;
  }
  if (action === 'open-item') {
    const itemId = el.dataset.itemId;
    window.location.hash = `#/item/${itemId}`;
    return true;
  }
  return false;
}

function openCardMenu(btn, itemId) {
  const existing = document.querySelector('.card-menu-popup');
  if (existing) existing.remove();

  const menu = document.createElement('div');
  menu.className = 'card-menu-popup popup-menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = `
    <div class="popup-menu-section">Move to…</div>
    ${COLUMNS.map(col => `<button class="popup-menu-item" data-action="card-move-to" data-item-id="${escHtml(itemId)}" data-status="${col.id}" role="menuitem">${escHtml(col.label)}</button>`).join('')}
    <div class="popup-menu-divider"></div>
    <button class="popup-menu-item" data-action="open-item" data-item-id="${escHtml(itemId)}" role="menuitem">Open item</button>
    <button class="popup-menu-item" data-action="copy-item-link" data-item-id="${escHtml(itemId)}" role="menuitem">Copy link</button>
  `;

  const rect = btn.getBoundingClientRect();
  menu.style.top = (rect.bottom + 4 + window.scrollY) + 'px';
  menu.style.left = (rect.left + window.scrollX) + 'px';
  document.body.appendChild(menu);

  setTimeout(() => {
    document.addEventListener('click', function dismiss(e) {
      if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', dismiss); }
    });
  }, 10);
}

function openQuickAdd(colId, container) {
  const { openModal, closeModal } = window.__kcUI;
  const col = COLUMNS.find(c => c.id === colId);
  openModal(`
    <div class="modal-header"><h2>Quick add to ${escHtml(col?.label || colId)}</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
    <div class="modal-body">
      <div class="form-group">
        <label for="qa-title">Title</label>
        <input id="qa-title" class="input" type="text" placeholder="Item title" required>
      </div>
      <div class="form-group">
        <label for="qa-type">Type</label>
        <select id="qa-type" class="select">
          <option>Dashboard</option><option>Form app</option><option>Pipeline</option><option>Report</option><option>Question</option>
        </select>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
      <button class="btn btn-primary" id="qa-submit">Add item</button>
    </div>`, { label: `Add to ${col?.label}` });

  const submitBtn = document.getElementById('qa-submit');
  submitBtn.addEventListener('click', () => {
    const title = document.getElementById('qa-title').value.trim();
    if (!title) return;
    const type = document.getElementById('qa-type').value;
    const state = getState();
    const nextKey = 'KC-' + (state.items.length + 1);
    addItem({
      id: nextKey,
      key: nextKey,
      title,
      type,
      priority: 'medium',
      status: colId,
      assigneeId: null,
      dueDate: null,
      knowledgeSources: [],
      labels: [],
      classification: 'Internal',
      publishTier: 'T2',
      description: '',
      checklist: [],
      previewAttached: false,
      watchers: [],
    });
    closeModal();
    showToast(`${nextKey} added to ${col?.label || colId}`, 'success');
    renderBoard(container);
  });
}
