import { initStore, getState, subscribe, getCurrentUser, resetToSeed, markAllInboxRead, updateItem, updateAgent, updateSource } from './store.js';
import { showToast, openModal, closeModal, openDrawer, closeDrawer, openPalette, closePalette, escHtml, formatRelative } from './ui.js';

import { renderBoard, handleBoardAction } from './views/board.js';
import { renderItem, handleItemAction } from './views/item.js';
import { handlePreviewSubmit } from './views/preview.js';
import { renderInbox, handleInboxAction } from './views/inbox.js';
import { renderMyWork, handleMyWorkAction } from './views/mywork.js';
import { renderAgents, renderAgentDetail, handleAgentsAction } from './views/agents.js';
import { renderKnowledge, handleKnowledgeAction } from './views/knowledge.js';
import { renderRuns, handleRunsAction } from './views/runs.js';
import { renderSettings, handleSettingsAction } from './views/settings.js';
import { openNewRequestModal } from './views/newrequest.js';
import { renderSkills, handleSkillsAction } from './views/skills.js';
import { renderMcp, handleMcpAction } from './views/mcp.js';

window.__kcStore = { getState, resetToSeed, markAllInboxRead, updateItem, updateAgent };
window.__kcUI = { openModal, closeModal, openDrawer, closeDrawer, showToast };
window.__kcViews = { renderBoard };

function svgIcon(name) {
  const icons = {
    inbox: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1.5" y="3.5" width="13" height="10" rx="1" stroke="currentColor" stroke-width="1.75"/><path d="M1.5 9.5h3.5l1 2h4l1-2h3.5" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/></svg>`,
    board: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1.5" y="1.5" width="5" height="13" rx="1" stroke="currentColor" stroke-width="1.75"/><rect x="9.5" y="1.5" width="5" height="8" rx="1" stroke="currentColor" stroke-width="1.75"/></svg>`,
    mywork: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M2.5 8l3.5 3.5 7-7" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    agents: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="8" cy="6" r="3.25" stroke="currentColor" stroke-width="1.75"/><path d="M5.5 10.5a3.5 3.5 0 0 0-3.5 3h12a3.5 3.5 0 0 0-3.5-3h-5z" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/></svg>`,
    knowledge: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M3 2.5h7a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z" stroke="currentColor" stroke-width="1.75"/><path d="M11 4.5h1.5a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7" stroke="currentColor" stroke-width="1.75"/><path d="M5 6h4M5 8.5h4M5 11h2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>`,
    runs: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M5.5 3l7 5-7 5V3z" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/></svg>`,
    settings: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="8" cy="8" r="2.25" stroke="currentColor" stroke-width="1.75"/><path d="M8 1.5v1.25M8 13.25V14.5M14.5 8h-1.25M2.75 8H1.5M12.36 3.64l-.88.88M4.52 11.48l-.88.88M12.36 12.36l-.88-.88M4.52 4.52l-.88-.88" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>`,
    bell: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M8 2a4.5 4.5 0 0 0-4.5 4.5V10l-1 2h11l-1-2V6.5A4.5 4.5 0 0 0 8 2z" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M6.5 12.5a1.5 1.5 0 0 0 3 0" stroke="currentColor" stroke-width="1.75"/></svg>`,
    search: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="6.75" cy="6.75" r="4" stroke="currentColor" stroke-width="1.75"/><path d="M9.75 9.75l3.5 3.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>`,
    menu: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>`,
    skills: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M8 2l1.8 3.6L14 6.5l-3 2.9.7 4.1L8 11.5l-3.7 1.9.7-4.1L2 6.5l4.2-.9L8 2z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    mcp: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="2" y="6" width="12" height="7" rx="1.5" stroke="currentColor" stroke-width="1.5"/><path d="M5 6V4a3 3 0 0 1 6 0v2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="9.5" r="1" fill="currentColor"/></svg>`,
  };
  return icons[name] || '';
}


function getUnreadCount() {
  return getState().inboxEvents.filter(e => !e.read).length;
}

function logoSvg() {
  return `<svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M14 2 L26 10 L26 22 L14 26 L2 22 L2 10 Z" fill="none" stroke="#ea580c" stroke-width="2.5"/>
    <path d="M14 7 L20 11 L20 20 L14 23 L8 20 L8 11 Z" fill="#ea580c" opacity="0.2"/>
    <path d="M14 7 L20 11 L20 20 L14 23 L8 20 L8 11 Z" fill="none" stroke="#ea580c" stroke-width="1.5"/>
    <circle cx="14" cy="15" r="2.5" fill="#ea580c"/>
  </svg>`;
}

function buildShell() {
  document.body.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-header">
          <a href="#/board" class="logo-link" data-action="nav-board" aria-label="Keystone Crew home">
            ${logoSvg()}
            <span class="logo-text">Keystone Crew</span>
          </a>
        </div>

        <div class="workspace-switcher">
          <button class="workspace-btn" data-action="workspace-menu" aria-haspopup="true" aria-label="Switch workspace">
            <span class="workspace-label">Northwind · Finance</span>
            <span class="workspace-chevron">⌄</span>
          </button>
        </div>

        <nav class="sidebar-nav" aria-label="Main navigation">
          <a href="#/inbox" class="nav-item" data-nav="inbox" data-action="nav-inbox">
            <span class="nav-icon">${svgIcon('inbox')}</span>
            <span class="nav-label">Inbox</span>
            <span class="nav-badge" id="nav-inbox-badge" style="display:none"></span>
          </a>
          <a href="#/board" class="nav-item" data-nav="board" data-action="nav-board">
            <span class="nav-icon">${svgIcon('board')}</span>
            <span class="nav-label">Board</span>
          </a>
          <a href="#/my-work" class="nav-item" data-nav="my-work" data-action="nav-mywork">
            <span class="nav-icon">${svgIcon('mywork')}</span>
            <span class="nav-label">My work</span>
          </a>
          <a href="#/agents" class="nav-item" data-nav="agents" data-action="nav-agents">
            <span class="nav-icon">${svgIcon('agents')}</span>
            <span class="nav-label">Agents</span>
          </a>
          <a href="#/knowledge" class="nav-item" data-nav="knowledge" data-action="nav-knowledge">
            <span class="nav-icon">${svgIcon('knowledge')}</span>
            <span class="nav-label">Knowledge</span>
          </a>
          <a href="#/runs" class="nav-item" data-nav="runs" data-action="nav-runs">
            <span class="nav-icon">${svgIcon('runs')}</span>
            <span class="nav-label">Runs</span>
          </a>

          <div class="nav-group-label">Capabilities</div>
          <a href="#/skills" class="nav-item" data-nav="skills" data-action="nav-skills">
            <span class="nav-icon">${svgIcon('skills')}</span>
            <span class="nav-label">Skills</span>
          </a>
          <a href="#/mcp" class="nav-item" data-nav="mcp" data-action="nav-mcp">
            <span class="nav-icon">${svgIcon('mcp')}</span>
            <span class="nav-label">MCP servers</span>
          </a>

          <a href="#/settings" class="nav-item" data-nav="settings" data-action="nav-settings">
            <span class="nav-icon">${svgIcon('settings')}</span>
            <span class="nav-label">Settings</span>
          </a>
        </nav>

        <div class="sidebar-footer">
          <div class="demo-pill">
            Demo mode — data stays in your browser ·
            <button class="demo-reset-link" data-action="demo-reset">Reset</button>
          </div>
        </div>
      </aside>

      <div class="main-wrapper">
        <header class="topbar">
          <div class="topbar-left">
            <button class="sidebar-toggle" data-action="sidebar-toggle" aria-label="Toggle sidebar">${svgIcon('menu')}</button>
          </div>
          <div class="topbar-center">
            <button class="search-trigger" data-action="open-palette" aria-label="Open search (⌘K)">
              <span class="search-trigger-icon">${svgIcon('search')}</span>
              <span class="search-trigger-text">Search…</span>
              <kbd class="search-trigger-kbd">⌘K</kbd>
            </button>
          </div>
          <div class="topbar-right">
            <button class="btn btn-primary" data-action="new-request">+ New request</button>
            <div class="notif-wrapper">
              <button class="icon-btn notif-btn" data-action="notif-toggle" aria-label="Notifications" aria-haspopup="true">
                ${svgIcon('bell')}
                <span class="notif-dot" id="notif-dot"></span>
              </button>
              <div class="notif-dropdown" id="notif-dropdown" hidden>
                <div class="notif-dropdown-header">
                  <span>Notifications</span>
                  <button class="btn btn-ghost btn-xs" data-action="inbox-mark-all-read-top">Mark all read</button>
                </div>
                <div id="notif-list"></div>
                <div class="notif-dropdown-footer">
                  <a href="#/inbox" data-action="notif-view-all">View all in Inbox →</a>
                </div>
              </div>
            </div>
            <div class="avatar-menu-wrapper">
              <button class="avatar-btn" data-action="avatar-menu" aria-label="User menu" aria-haspopup="true">
                <div class="avatar avatar-sm" id="user-avatar">AS</div>
              </button>
              <div class="avatar-dropdown" id="avatar-dropdown" hidden>
                <div class="avatar-dropdown-user" id="avatar-user-info"></div>
                <div class="avatar-dropdown-divider"></div>
                <button class="avatar-menu-item" data-action="user-profile">Profile</button>
                <button class="avatar-menu-item" data-action="settings-reset-data">Reset demo data</button>
                <button class="avatar-menu-item" data-action="user-sign-out">Sign out</button>
              </div>
            </div>
          </div>
        </header>

        <main id="view-content" class="view-content"></main>
      </div>
    </div>`;

  const user = getCurrentUser();
  if (user) {
    const avatarEl = document.getElementById('user-avatar');
    if (avatarEl) avatarEl.textContent = user.avatar;
    const userInfoEl = document.getElementById('avatar-user-info');
    if (userInfoEl) userInfoEl.innerHTML = `<strong>${escHtml(user.name)}</strong><br><span class="muted">${escHtml(user.role)}</span>`;
  }

  updateInboxBadge();
}

function updateInboxBadge() {
  const count = getUnreadCount();
  const badge = document.getElementById('nav-inbox-badge');
  const dot = document.getElementById('notif-dot');
  if (badge) {
    if (count > 0) {
      badge.textContent = count > 9 ? '9+' : count;
      badge.style.display = '';
    } else {
      badge.style.display = 'none';
    }
  }
  if (dot) dot.style.display = count > 0 ? '' : 'none';
}

function updateNotifDropdown() {
  const state = getState();
  const events = state.inboxEvents.filter(e => !e.read).slice(0, 5);
  const list = document.getElementById('notif-list');
  if (!list) return;
  if (!events.length) {
    list.innerHTML = '<div class="notif-empty">All caught up!</div>';
    return;
  }
  list.innerHTML = events.map(ev => {
    const actor = ev.actorId ? (state.agents.find(a => a.id === ev.actorId) || state.people.find(p => p.id === ev.actorId)) : null;
    return `
      <div class="notif-item ${ev.read ? '' : 'notif-unread'}">
        <div class="notif-message">${escHtml(ev.message.slice(0, 80))}…</div>
        <div class="notif-time muted">${formatRelative(ev.timestamp)}</div>
      </div>`;
  }).join('');
}

function setActiveNav(section) {
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.remove('active');
    if (el.dataset.nav === section) el.classList.add('active');
  });
}

function route() {
  const hash = window.location.hash || '#/board';
  const container = document.getElementById('view-content');
  if (!container) return;

  if (hash === '' || hash === '#' || hash === '#/board') {
    setActiveNav('board');
    renderBoard(container);
  } else if (hash.startsWith('#/item/')) {
    setActiveNav('board');
    renderItem(container, hash.replace('#/item/', ''));
  } else if (hash === '#/inbox') {
    setActiveNav('inbox');
    renderInbox(container);
  } else if (hash === '#/my-work') {
    setActiveNav('my-work');
    renderMyWork(container);
  } else if (hash === '#/agents' || hash === '#/agents/') {
    setActiveNav('agents');
    renderAgents(container);
  } else if (hash.startsWith('#/agents/')) {
    setActiveNav('agents');
    renderAgentDetail(container, hash.replace('#/agents/', ''));
  } else if (hash.startsWith('#/knowledge')) {
    setActiveNav('knowledge');
    const sub = hash.replace('#/knowledge', '') || '';
    renderKnowledge(container, sub);
  } else if (hash === '#/runs') {
    setActiveNav('runs');
    renderRuns(container);
  } else if (hash === '#/settings') {
    setActiveNav('settings');
    renderSettings(container);
  } else if (hash === '#/skills' || hash === '#/skills/') {
    setActiveNav('skills');
    renderSkills(container, '');
  } else if (hash.startsWith('#/skills/')) {
    setActiveNav('skills');
    renderSkills(container, hash.replace('#/skills', ''));
  } else if (hash === '#/mcp' || hash === '#/mcp/') {
    setActiveNav('mcp');
    renderMcp(container, '');
  } else if (hash.startsWith('#/mcp/')) {
    setActiveNav('mcp');
    renderMcp(container, hash.replace('#/mcp', ''));
  } else {
    setActiveNav('');
    container.innerHTML = `<div class="empty-state"><div class="empty-title">Page not found</div><p>That route doesn't exist.</p><a href="#/board" class="btn btn-secondary">Go to Board</a></div>`;
  }
}

const ACTION_REGISTRY = {
  'nav-board': () => { window.location.hash = '#/board'; },
  'nav-inbox': () => { window.location.hash = '#/inbox'; },
  'nav-mywork': () => { window.location.hash = '#/my-work'; },
  'nav-agents': () => { window.location.hash = '#/agents'; },
  'nav-knowledge': () => { window.location.hash = '#/knowledge'; },
  'nav-runs': () => { window.location.hash = '#/runs'; },
  'nav-settings': () => { window.location.hash = '#/settings'; },
  'nav-skills': () => { window.location.hash = '#/skills'; },
  'nav-mcp': () => { window.location.hash = '#/mcp'; },
  'new-request': () => openNewRequestModal(),
  'add-source': () => {
    import('./views/wizard.js').then(m => m.openAddSourceWizard(document.getElementById('view-content')));
  },
  'open-palette': () => openPalette(),
  'modal-close': () => closeModal(),
  'drawer-close': () => closeDrawer(),
  'sidebar-toggle': () => document.getElementById('sidebar')?.classList.toggle('collapsed'),
  'notif-toggle': (el) => {
    const dropdown = document.getElementById('notif-dropdown');
    const avatarDrop = document.getElementById('avatar-dropdown');
    if (avatarDrop) avatarDrop.hidden = true;
    if (dropdown) {
      dropdown.hidden = !dropdown.hidden;
      if (!dropdown.hidden) updateNotifDropdown();
    }
  },
  'notif-view-all': () => {
    const dropdown = document.getElementById('notif-dropdown');
    if (dropdown) dropdown.hidden = true;
    window.location.hash = '#/inbox';
  },
  'inbox-mark-all-read-top': () => {
    const { markAllInboxRead } = window.__kcStore || {};
    if (markAllInboxRead) markAllInboxRead();
    updateInboxBadge();
    updateNotifDropdown();
  },
  'avatar-menu': () => {
    const dropdown = document.getElementById('avatar-dropdown');
    const notifDrop = document.getElementById('notif-dropdown');
    if (notifDrop) notifDrop.hidden = true;
    if (dropdown) dropdown.hidden = !dropdown.hidden;
  },
  'user-profile': () => {
    const dropdown = document.getElementById('avatar-dropdown');
    if (dropdown) dropdown.hidden = true;
    showToast('Profile management is handled by your firm\'s identity provider in production.', 'info', 5000);
  },
  'user-sign-out': () => {
    const dropdown = document.getElementById('avatar-dropdown');
    if (dropdown) dropdown.hidden = true;
    showToast('Sign-in is handled by the firm\'s SSO in production.', 'info', 5000);
  },
  'demo-reset': () => {
    if (confirm('Reset all demo data to seed?')) {
      resetToSeed();
      showToast('Demo data reset', 'success');
      window.location.hash = '#/board';
      route();
    }
  },
  'workspace-menu': (el) => {
    const existing = document.querySelector('.workspace-popup');
    if (existing) { existing.remove(); return; }
    const menu = document.createElement('div');
    menu.className = 'workspace-popup popup-menu';
    menu.setAttribute('role', 'menu');
    const workspaces = ['Northwind · Finance', 'Northwind · Operations', 'Northwind · HR'];
    menu.innerHTML = workspaces.map(w => `<button class="popup-menu-item" data-action="workspace-switch" data-workspace="${escHtml(w)}" role="menuitem">${escHtml(w)}</button>`).join('');
    const rect = el.getBoundingClientRect();
    menu.style.top = (rect.bottom + 4 + window.scrollY) + 'px';
    menu.style.left = (rect.left + window.scrollX) + 'px';
    document.body.appendChild(menu);
    setTimeout(() => {
      document.addEventListener('click', function dismiss(e) {
        if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', dismiss); }
      });
    }, 10);
  },
  'workspace-switch': (el) => {
    const ws = el.dataset.workspace;
    document.querySelector('.workspace-label')?.textContent && (document.querySelector('.workspace-label').textContent = ws);
    document.querySelector('.workspace-popup')?.remove();
    showToast(`Switched to ${ws} (demo — same data)`, 'info');
  },
  'toast-close': (el) => el.closest('.toast')?.remove(),
};

function handleAction(action, el, event) {
  if (ACTION_REGISTRY[action]) {
    ACTION_REGISTRY[action](el, event);
    return;
  }
  if (handleBoardAction(action, el, event)) return;
  if (handleItemAction(action, el, event)) return;
  if (handleInboxAction(action, el, event)) return;
  if (handleMyWorkAction(action, el, event)) return;
  if (handleAgentsAction(action, el, event)) return;
  if (handleKnowledgeAction(action, el, event)) return;
  if (handleRunsAction(action, el, event)) return;
  if (handleSettingsAction(action, el, event)) return;
  if (handleSkillsAction(action, el, event)) return;
  if (handleMcpAction(action, el, event)) return;
}

function setupGlobalListeners() {
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (btn) {
      const action = btn.dataset.action;
      if (action) handleAction(action, btn, e);
    }

    const notifDrop = document.getElementById('notif-dropdown');
    const avatarDrop = document.getElementById('avatar-dropdown');
    if (notifDrop && !notifDrop.hidden) {
      const notifBtn = e.target.closest('[data-action="notif-toggle"]');
      const insideDrop = e.target.closest('#notif-dropdown');
      if (!notifBtn && !insideDrop) notifDrop.hidden = true;
    }
    if (avatarDrop && !avatarDrop.hidden) {
      const avatarBtn = e.target.closest('[data-action="avatar-menu"]');
      const insideDrop = e.target.closest('#avatar-dropdown');
      if (!avatarBtn && !insideDrop) avatarDrop.hidden = true;
    }
  });

  document.addEventListener('change', e => {
    const el = e.target.closest('[data-action]');
    if (el) {
      const action = el.dataset.action;
      if (action) handleAction(action, el, e);
    }
  });

  document.addEventListener('input', e => {
    const el = e.target.closest('[data-action]');
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.type !== 'checkbox' && el.type !== 'radio') {
      const action = el.dataset.action;
      if (action) {
        clearTimeout(el._debounce);
        el._debounce = setTimeout(() => handleAction(action, el, e), 250);
      }
    }
  });

  document.addEventListener('submit', e => {
    if (handlePreviewSubmit(e.target)) e.preventDefault();
  });

  document.addEventListener('kc-action', e => {
    const { action } = e.detail || {};
    if (action) handleAction(action, document.body, e);
  });

  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      openPalette();
    }
  });

  window.addEventListener('hashchange', () => {
    closeModal();
    route();
  });

  subscribe((event) => {
    updateInboxBadge();
  });
}

function init() {
  initStore();
  buildShell();
  setupGlobalListeners();
  route();
  startSeedSyncCompletion();
}

function startSeedSyncCompletion() {
  const state = getState();
  const syncingSrc = state.knowledgeSources.find(s => s.status === 'syncing');
  if (!syncingSrc) return;
  const srcId = syncingSrc.id;
  let progress = syncingSrc.syncProgress || 0;
  const interval = setInterval(() => {
    progress += Math.floor(Math.random() * 12) + 6;
    if (progress >= 100) {
      clearInterval(interval);
      updateSource(srcId, { status: 'healthy', syncProgress: null, lastSync: Date.now() });
      if (window.location.hash.includes('knowledge')) {
        import('./views/knowledge.js').then(m => {
          const c = document.getElementById('view-content');
          if (c) m.renderKnowledge(c, '');
        });
      }
    } else {
      updateSource(srcId, { syncProgress: progress });
      if (window.location.hash.includes('knowledge')) {
        import('./views/knowledge.js').then(m => {
          const c = document.getElementById('view-content');
          if (c) m.renderKnowledge(c, '');
        });
      }
    }
  }, 1200);
}

init();
