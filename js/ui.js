let _toastContainer = null;

export function getToastContainer() {
  if (!_toastContainer) {
    _toastContainer = document.createElement('div');
    _toastContainer.id = 'toast-container';
    document.body.appendChild(_toastContainer);
  }
  return _toastContainer;
}

export function showToast(message, type = 'info', duration = 4000) {
  const container = getToastContainer();
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  const icons = { info: '●', success: '✓', warning: '⚠', error: '✕' };
  toast.innerHTML = `<span class="toast-icon">${icons[type] || icons.info}</span><span class="toast-msg">${escHtml(message)}</span><button class="toast-close" data-action="toast-close" aria-label="Dismiss">✕</button>`;

  toast.querySelector('.toast-close').addEventListener('click', () => removeToast(toast));
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('toast-show'));

  if (duration > 0) {
    setTimeout(() => removeToast(toast), duration);
  }
  return toast;
}

function removeToast(toast) {
  toast.classList.remove('toast-show');
  toast.addEventListener('transitionend', () => toast.remove(), { once: true });
  setTimeout(() => toast.remove(), 400);
}

let _activeModal = null;

export function openModal(html, opts = {}) {
  closeModal();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  if (opts.label) overlay.setAttribute('aria-label', opts.label);

  const box = document.createElement('div');
  box.className = 'modal-box' + (opts.wide ? ' modal-wide' : '') + (opts.extraWide ? ' modal-extra-wide' : '');
  box.innerHTML = html;

  overlay.appendChild(box);
  document.body.appendChild(overlay);
  document.body.classList.add('modal-open');

  overlay.addEventListener('click', e => {
    if (e.target === overlay) closeModal();
  });

  document.addEventListener('keydown', _modalEsc);
  _activeModal = overlay;
  trapFocus(box);
  return { overlay, box };
}

function _modalEsc(e) {
  if (e.key === 'Escape') closeModal();
}

export function closeModal() {
  if (_activeModal) {
    _activeModal.remove();
    _activeModal = null;
    document.body.classList.remove('modal-open');
    document.removeEventListener('keydown', _modalEsc);
  }
}

let _activeDrawer = null;

export function openDrawer(html, opts = {}) {
  closeDrawer();
  const overlay = document.createElement('div');
  overlay.className = 'drawer-overlay';

  const drawer = document.createElement('div');
  drawer.className = 'drawer';
  drawer.setAttribute('role', 'complementary');
  if (opts.label) drawer.setAttribute('aria-label', opts.label);
  drawer.innerHTML = html;

  overlay.appendChild(drawer);
  document.body.appendChild(overlay);

  overlay.addEventListener('click', e => {
    if (e.target === overlay) closeDrawer();
  });

  document.addEventListener('keydown', _drawerEsc);
  _activeDrawer = overlay;
  requestAnimationFrame(() => drawer.classList.add('drawer-open'));
  return { overlay, drawer };
}

function _drawerEsc(e) {
  if (e.key === 'Escape') closeDrawer();
}

export function closeDrawer() {
  if (_activeDrawer) {
    const drawer = _activeDrawer.querySelector('.drawer');
    if (drawer) {
      drawer.classList.remove('drawer-open');
      drawer.addEventListener('transitionend', () => _activeDrawer && _activeDrawer.remove(), { once: true });
      setTimeout(() => { if (_activeDrawer) { _activeDrawer.remove(); _activeDrawer = null; } }, 400);
    } else {
      _activeDrawer.remove();
    }
    _activeDrawer = null;
    document.removeEventListener('keydown', _drawerEsc);
  }
}

export function trapFocus(container) {
  const focusable = container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  first.focus();
  container.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    if (e.shiftKey) {
      if (document.activeElement === first) { e.preventDefault(); last.focus(); }
    } else {
      if (document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
}

export function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatRelative(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(ts);
}

export function avatarHtml(person, agent, size = 'md') {
  if (!person && !agent) return `<div class="avatar avatar-${size}">?</div>`;
  if (agent) {
    const badgeHtml = size === 'sm' || size === 'xs' ? '' : `<span class="ai-badge">AI</span>`;
    return `<div class="avatar avatar-${size} avatar-agent" title="${escHtml(agent.name)}">${escHtml(agent.avatar)}${badgeHtml}</div>`;
  }
  return `<div class="avatar avatar-${size}" title="${escHtml(person.name)}">${escHtml(person.avatar)}</div>`;
}

export function priorityIcon(priority) {
  const icons = {
    urgent: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M6 1.5L10.5 10H1.5L6 1.5z" stroke="#dc2626" stroke-width="1.5" stroke-linejoin="round" fill="none"/><path d="M6 5v2.5" stroke="#dc2626" stroke-width="1.5" stroke-linecap="round"/><circle cx="6" cy="8.75" r="0.5" fill="#dc2626"/></svg>`,
    high: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M2.5 8.5l3.5-5 3.5 5" stroke="#d97706" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    medium: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M2.5 4.5h7M2.5 7.5h7" stroke="#6b7280" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    low: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M2.5 3.5l3.5 5 3.5-5" stroke="#9ca3af" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  };
  return `<span class="priority-icon" title="${escHtml(priority)}">${icons[priority] || ''}</span>`;
}

export function typeChip(type) {
  const cls = { Dashboard: 'chip-blue', 'Form app': 'chip-green', Pipeline: 'chip-purple', Report: 'chip-orange', Question: 'chip-grey' };
  return `<span class="chip ${cls[type] || 'chip-grey'}">${escHtml(type)}</span>`;
}

export function statusBadge(status) {
  const labels = { backlog: 'Backlog', ready: 'Ready', 'in-progress': 'In progress', blocked: 'Blocked', 'in-review': 'In review', done: 'Done' };
  return `<span class="status-badge status-${status}">${labels[status] || status}</span>`;
}

export function classificationBadge(cls) {
  const map = { Public: 'cls-public', Internal: 'cls-internal', Confidential: 'cls-confidential', PII: 'cls-pii' };
  return `<span class="classification-badge ${map[cls] || ''}">${escHtml(cls)}</span>`;
}

export function renderMarkdown(md) {
  if (!md) return '';
  let html = escHtml(md);
  html = html.replace(/^#{3} (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^#{2} (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  html = html.replace(/^\| (.+) \|$/gm, (_, row) => {
    const cells = row.split(' | ').map(c => `<td>${c.trim()}</td>`).join('');
    return `<tr>${cells}</tr>`;
  });
  html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
  html = html.replace(/(<tr>.*<\/tr>)/gs, '<table>$1</table>');
  html = html.replace(/\n\n/g, '</p><p>');
  html = `<p>${html}</p>`;
  html = html.replace(/<p>(<h[123]>)/g, '$1').replace(/(<\/h[123]>)<\/p>/g, '$1');
  html = html.replace(/<p>(<ul>)/g, '$1').replace(/(<\/ul>)<\/p>/g, '$1');
  html = html.replace(/<p>(<table>)/g, '$1').replace(/(<\/table>)<\/p>/g, '$1');
  return html;
}

let _paletteEl = null;
let _paletteOpen = false;

export function openPalette() {
  if (_paletteOpen) { closePalette(); return; }
  _paletteOpen = true;

  const overlay = document.createElement('div');
  overlay.className = 'palette-overlay';
  overlay.id = 'cmd-palette';

  overlay.innerHTML = `
    <div class="palette-box">
      <div class="palette-search-row">
        <span class="palette-search-icon">⌘</span>
        <input class="palette-input" type="text" placeholder="Search items, agents, pages, sources…" aria-label="Command palette search" autocomplete="off">
      </div>
      <div class="palette-results"></div>
    </div>`;

  document.body.appendChild(overlay);
  _paletteEl = overlay;

  const input = overlay.querySelector('.palette-input');
  const results = overlay.querySelector('.palette-results');

  input.focus();
  renderPaletteResults(results, '');

  input.addEventListener('input', () => renderPaletteResults(results, input.value));

  overlay.addEventListener('click', e => {
    if (e.target === overlay) closePalette();
  });

  document.addEventListener('keydown', _paletteEsc);

  results.addEventListener('click', e => {
    const btn = e.target.closest('[data-palette-action]');
    if (btn) {
      const action = btn.dataset.paletteAction;
      const val = btn.dataset.paletteValue;
      closePalette();
      if (action === 'nav') window.location.hash = val;
      else if (action === 'new-request') document.dispatchEvent(new CustomEvent('kc-action', { detail: { action: 'new-request' } }));
      else if (action === 'add-source') document.dispatchEvent(new CustomEvent('kc-action', { detail: { action: 'add-source' } }));
    }
  });
}

function _paletteEsc(e) {
  if (e.key === 'Escape') closePalette();
  if (e.key === 'ArrowDown' && _paletteEl) {
    const btns = Array.from(_paletteEl.querySelectorAll('[data-palette-action]'));
    const idx = btns.indexOf(document.activeElement);
    if (idx < btns.length - 1) btns[idx + 1].focus();
    else if (idx === -1 && btns.length) btns[0].focus();
  }
  if (e.key === 'ArrowUp' && _paletteEl) {
    const btns = Array.from(_paletteEl.querySelectorAll('[data-palette-action]'));
    const idx = btns.indexOf(document.activeElement);
    if (idx > 0) btns[idx - 1].focus();
  }
}

export function closePalette() {
  _paletteOpen = false;
  if (_paletteEl) { _paletteEl.remove(); _paletteEl = null; }
  document.removeEventListener('keydown', _paletteEsc);
}

function renderPaletteResults(container, query) {
  const { getState } = window.__kcStore;
  const state = getState();
  const q = query.toLowerCase().trim();

  const results = [];

  if (!q || 'new request'.includes(q)) {
    results.push({ label: 'New request', sub: 'Create a new work item', action: 'new-request', icon: '+' });
  }
  if (!q || 'add source'.includes(q)) {
    results.push({ label: 'Add source', sub: 'Connect a knowledge source', action: 'add-source', icon: '+' });
  }
  if (!q || 'new skill'.includes(q)) {
    results.push({ label: 'New skill', sub: 'Create a new skill', action: 'nav', value: '#/skills', icon: '★' });
  }
  if (!q || 'add mcp server'.includes(q) || 'mcp'.includes(q)) {
    results.push({ label: 'Add MCP server', sub: 'Connect an MCP server', action: 'nav', value: '#/mcp', icon: '⚙' });
  }

  for (const nav of ['Board', 'Inbox', 'My work', 'Agents', 'Knowledge', 'Runs', 'Settings', 'Skills', 'MCP servers']) {
    const hash = nav === 'MCP servers' ? '#/mcp' : `#/${nav.toLowerCase().replace(' ', '-')}`;
    if (!q || nav.toLowerCase().includes(q)) {
      results.push({ label: nav, sub: 'Navigate to', action: 'nav', value: hash, icon: '→' });
    }
  }

  for (const item of state.items) {
    if (!q || item.title.toLowerCase().includes(q) || item.key.toLowerCase().includes(q)) {
      results.push({ label: item.key + ' — ' + item.title, sub: item.type, action: 'nav', value: `#/item/${item.id}`, icon: '#' });
    }
  }

  for (const agent of state.agents) {
    if (!q || agent.name.toLowerCase().includes(q)) {
      results.push({ label: agent.name + ' agent', sub: agent.role, action: 'nav', value: `#/agents/${agent.id}`, icon: 'AI' });
    }
  }

  for (const page of state.knowledgePages) {
    if (!q || page.title.toLowerCase().includes(q)) {
      results.push({ label: page.title, sub: 'Knowledge page', action: 'nav', value: `#/knowledge/pages/${page.id}`, icon: 'P' });
    }
  }

  for (const sk of (state.skills || [])) {
    if (!q || sk.name.toLowerCase().includes(q)) {
      results.push({ label: sk.name, sub: 'Skill · ' + sk.version, action: 'nav', value: `#/skills/${sk.id}`, icon: '★' });
    }
  }

  for (const srv of (state.mcpServers || [])) {
    if (!q || srv.name.toLowerCase().includes(q)) {
      results.push({ label: srv.name, sub: 'MCP server · ' + srv.status, action: 'nav', value: `#/mcp/${srv.id}`, icon: '⚙' });
    }
  }

  const shown = results.slice(0, 12);

  if (!shown.length) {
    container.innerHTML = `<div class="palette-empty">No results for "${escHtml(query)}"</div>`;
    return;
  }

  container.innerHTML = shown.map(r => `
    <button class="palette-result" data-palette-action="${escHtml(r.action)}" data-palette-value="${escHtml(r.value || '')}">
      <span class="palette-result-icon">${r.icon}</span>
      <span class="palette-result-label">${escHtml(r.label)}</span>
      <span class="palette-result-sub">${escHtml(r.sub)}</span>
    </button>
  `).join('');
}
