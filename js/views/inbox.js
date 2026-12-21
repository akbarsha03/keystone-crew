import { getState, markInboxRead, markAllInboxRead } from '../store.js';
import { escHtml, formatRelative, showToast } from '../ui.js';

let activeFilter = 'all';

function typeLabel(type) {
  const map = {
    'review-requested': 'Review requested',
    'agent-question': 'Agent question',
    'item-done': 'Done',
    'blocker': 'Blocker',
    'sync-failed': 'Sync failed',
  };
  return map[type] || type;
}

function typeClass(type) {
  const map = { 'review-requested': 'ev-review', 'agent-question': 'ev-agent', 'item-done': 'ev-done', 'blocker': 'ev-blocker', 'sync-failed': 'ev-sync' };
  return map[type] || '';
}

export function renderInbox(container) {
  const state = getState();
  let events = state.inboxEvents;
  if (activeFilter === 'unread') events = events.filter(e => !e.read);
  if (activeFilter === 'reviews') events = events.filter(e => e.type === 'review-requested');
  if (activeFilter === 'blockers') events = events.filter(e => e.type === 'blocker');

  const unreadCount = state.inboxEvents.filter(e => !e.read).length;

  container.innerHTML = `
    <div class="view-header">
      <h1>Inbox ${unreadCount > 0 ? `<span class="badge-count">${unreadCount}</span>` : ''}</h1>
      <div class="view-actions">
        <button class="btn btn-secondary btn-sm" data-action="inbox-mark-all-read">Mark all read</button>
      </div>
    </div>
    <div class="inbox-filter-tabs">
      ${['all','unread','reviews','blockers'].map(f => `<button class="tab-btn ${activeFilter === f ? 'active' : ''}" data-action="inbox-filter" data-filter="${f}">${f.charAt(0).toUpperCase() + f.slice(1)}</button>`).join('')}
    </div>
    <div class="inbox-list">
      ${events.length ? events.map(ev => {
        const actor = ev.actorId ? (state.agents.find(a => a.id === ev.actorId) || state.people.find(p => p.id === ev.actorId)) : null;
        return `
          <div class="inbox-item ${ev.read ? '' : 'inbox-unread'} ${typeClass(ev.type)}" data-event-id="${escHtml(ev.id)}">
            <div class="inbox-item-dot"></div>
            <div class="inbox-item-body">
              <div class="inbox-item-header">
                <span class="inbox-type-label">${typeLabel(ev.type)}</span>
                ${actor ? `<span class="inbox-actor">${escHtml(actor.name)}</span>` : ''}
                <span class="inbox-time">${formatRelative(ev.timestamp)}</span>
              </div>
              <div class="inbox-message">${escHtml(ev.message)}</div>
            </div>
            <div class="inbox-item-actions">
              ${ev.itemId ? `<a href="#/item/${ev.itemId}" class="btn btn-ghost btn-sm" data-action="inbox-open-item" data-event-id="${escHtml(ev.id)}" data-item-id="${escHtml(ev.itemId)}">Open</a>` : ''}
              ${!ev.read ? `<button class="btn btn-ghost btn-sm" data-action="inbox-mark-read" data-event-id="${escHtml(ev.id)}">Mark read</button>` : ''}
            </div>
          </div>`;
      }).join('') : '<div class="empty-state"><div class="empty-title">All caught up</div><p>No events matching this filter.</p></div>'}
    </div>`;
}

export function handleInboxAction(action, el, event) {
  const container = document.getElementById('view-content');

  if (action === 'inbox-filter') {
    activeFilter = el.dataset.filter;
    renderInbox(container);
    return true;
  }
  if (action === 'inbox-mark-read') {
    markInboxRead(el.dataset.eventId);
    renderInbox(container);
    return true;
  }
  if (action === 'inbox-mark-all-read') {
    markAllInboxRead();
    renderInbox(container);
    showToast('All marked as read', 'success');
    return true;
  }
  if (action === 'inbox-open-item') {
    markInboxRead(el.dataset.eventId);
    return false;
  }
  return false;
}
