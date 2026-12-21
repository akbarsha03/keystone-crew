import { getState, updateItem, addActivity, getCurrentUser } from '../store.js';
import { escHtml, formatDate, typeChip, statusBadge, priorityIcon, showToast } from '../ui.js';

const STATUS_LABELS = { backlog: 'Backlog', ready: 'Ready', 'in-progress': 'In progress', blocked: 'Blocked', 'in-review': 'In review', done: 'Done' };
const STATUSES = ['backlog', 'ready', 'in-progress', 'blocked', 'in-review', 'done'];

export function renderMyWork(container) {
  const state = getState();
  const currentUser = getCurrentUser();
  if (!currentUser) { container.innerHTML = '<p>No user found.</p>'; return; }

  const myItems = state.items.filter(i => i.assigneeId === currentUser.id);
  const reviewItems = state.items.filter(i => i.status === 'in-review' && i.assigneeId !== currentUser.id && (i.watchers || []).includes(currentUser.id));

  function renderGroup(title, items) {
    if (!items.length) return `<div class="mywork-group"><h2 class="mywork-group-title">${escHtml(title)}</h2><p class="muted">Nothing here.</p></div>`;
    return `
      <div class="mywork-group">
        <h2 class="mywork-group-title">${escHtml(title)} <span class="badge-count">${items.length}</span></h2>
        <div class="card">
          <table class="data-table">
            <thead><tr><th>Key</th><th>Title</th><th>Type</th><th>Priority</th><th>Status</th><th>Due</th><th>Actions</th></tr></thead>
            <tbody>
              ${items.map(item => `
                <tr>
                  <td><a href="#/item/${item.id}" class="link">${escHtml(item.key)}</a></td>
                  <td><a href="#/item/${item.id}" class="link">${escHtml(item.title)}</a></td>
                  <td>${typeChip(item.type)}</td>
                  <td>${priorityIcon(item.priority)}</td>
                  <td>${statusBadge(item.status)}</td>
                  <td class="${item.dueDate && item.dueDate < Date.now() ? 'overdue' : ''}">${formatDate(item.dueDate)}</td>
                  <td>
                    <select class="select select-sm" data-action="mywork-set-status" data-item-id="${escHtml(item.id)}" aria-label="Set status for ${escHtml(item.key)}">
                      ${STATUSES.map(s => `<option value="${s}" ${item.status === s ? 'selected' : ''}>${STATUS_LABELS[s]}</option>`).join('')}
                    </select>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  container.innerHTML = `
    <div class="view-header"><h1>My work</h1></div>
    ${renderGroup('Assigned to me', myItems)}
    ${renderGroup('Awaiting my review', reviewItems)}`;
}

export function handleMyWorkAction(action, el) {
  const container = document.getElementById('view-content');
  if (action === 'mywork-set-status') {
    const itemId = el.dataset.itemId;
    const newStatus = el.value;
    const state = getState();
    const item = state.items.find(i => i.id === itemId);
    if (item && item.status !== newStatus) {
      updateItem(itemId, { status: newStatus });
      addActivity(itemId, { id: `mw-${Date.now()}`, type: 'status-change', actorId: getCurrentUser()?.id, timestamp: Date.now(), text: `Status → ${STATUS_LABELS[newStatus]}` });
      showToast(`${itemId} → ${STATUS_LABELS[newStatus]}`, 'success');
      renderMyWork(container);
    }
    return true;
  }
  return false;
}
