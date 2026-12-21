import { getState, addSource, updateSource, removeSource, addPage, updatePage, removePage } from '../store.js';
import { escHtml, formatRelative, classificationBadge, showToast, renderMarkdown } from '../ui.js';
import { openAddSourceWizard } from './wizard.js';

let activeKnowledgeTab = 'sources';
let viewAsUser = 'me';
let searchQuery = '';
let editingPageId = null;

function syncProgressBar(src) {
  if (src.status !== 'syncing' || src.syncProgress == null) return '';
  return `<div class="sync-progress-wrap"><div class="sync-progress-bar" style="width:${src.syncProgress}%"></div><span class="sync-pct">${src.syncProgress}%</span></div>`;
}

function sourceStatusBadge(src) {
  if (src.status === 'healthy') return `<span class="src-status src-healthy">● Healthy</span>`;
  if (src.status === 'syncing') return `<span class="src-status src-syncing">↻ Syncing</span>`;
  if (src.status === 'error') return `<span class="src-status src-error">✕ Error</span>`;
  if (src.status === 'paused') return `<span class="src-status src-paused">‖ Paused</span>`;
  return `<span class="src-status">${escHtml(src.status)}</span>`;
}

export function renderKnowledge(container, subPath) {
  if (subPath?.startsWith('/pages/')) {
    renderPages(container, subPath.replace('/pages/', ''));
    return;
  }
  if (!subPath || subPath === '/sources' || subPath === '') {
    renderSources(container);
    return;
  }
  renderSources(container);
}

function renderSources(container) {
  const state = getState();
  const totalDocs = state.knowledgeSources.reduce((s, src) => s + src.docs, 0);
  const totalChunks = state.knowledgeSources.reduce((s, src) => s + src.chunks, 0);
  const lastSync = state.knowledgeSources.reduce((m, src) => Math.max(m, src.lastSync || 0), 0);
  const errorCount = state.knowledgeSources.filter(s => s.status === 'error').length;

  container.innerHTML = `
    <div class="view-header">
      <h1>Knowledge</h1>
      <div class="view-actions">
        <input class="search-input" type="search" placeholder="Search knowledge…" value="${escHtml(searchQuery)}" data-action="knowledge-search" aria-label="Search knowledge">
        <select class="select select-sm" data-action="knowledge-view-as" aria-label="View as">
          <option value="me" ${viewAsUser === 'me' ? 'selected' : ''}>Me (Akbar S.)</option>
          ${state.people.filter(p => !p.isCurrentUser).map(p => `<option value="${p.id}" ${viewAsUser === p.id ? 'selected' : ''}>${escHtml(p.name)} (${escHtml(p.role)})</option>`).join('')}
          <option value="external" ${viewAsUser === 'external' ? 'selected' : ''}>External auditor</option>
        </select>
        <button class="btn btn-primary" data-action="add-source">+ Add source</button>
      </div>
    </div>
    <div class="knowledge-tabs">
      <button class="tab-btn active" data-action="knowledge-tab" data-tab="sources">Sources</button>
      <button class="tab-btn" data-action="knowledge-tab" data-tab="pages">Pages</button>
    </div>

    ${searchQuery ? renderSearchResults(state) : `
    <div class="sources-summary-strip">
      <div class="summary-stat"><div class="summary-val">${state.knowledgeSources.length}</div><div class="summary-lbl">Sources connected</div></div>
      <div class="summary-stat"><div class="summary-val">${totalDocs.toLocaleString()}</div><div class="summary-lbl">Documents indexed</div></div>
      <div class="summary-stat"><div class="summary-val">${totalChunks.toLocaleString()}</div><div class="summary-lbl">Chunks</div></div>
      <div class="summary-stat"><div class="summary-val">${formatRelative(lastSync)}</div><div class="summary-lbl">Last sync</div></div>
      <div class="summary-stat"><div class="summary-val">Mirrors source permissions</div><div class="summary-lbl">Permission mode</div></div>
      ${errorCount ? `<div class="summary-stat error-stat"><div class="summary-val">${errorCount}</div><div class="summary-lbl">Source error(s)</div></div>` : ''}
    </div>
    <div class="card">
      <table class="data-table sources-table">
        <thead>
          <tr><th>Source</th><th>Connector</th><th>Scope</th><th>Docs</th><th>Classification</th><th>Sync status</th><th>Last sync</th><th>Actions</th></tr>
        </thead>
        <tbody>
          ${state.knowledgeSources.map(src => `
            <tr>
              <td><strong>${escHtml(src.name)}</strong></td>
              <td>${escHtml(src.connector)}</td>
              <td class="muted">${escHtml(src.scope)}</td>
              <td>${src.docs.toLocaleString()}</td>
              <td>${classificationBadge(src.classification)}</td>
              <td>
                ${sourceStatusBadge(src)}
                ${syncProgressBar(src)}
                ${src.status === 'error' ? `<div class="error-row-btns"><button class="btn btn-ghost btn-xs" data-action="source-view-error" data-source-id="${escHtml(src.id)}">View error</button><button class="btn btn-ghost btn-xs" data-action="source-retry" data-source-id="${escHtml(src.id)}">Retry</button></div>` : ''}
              </td>
              <td class="muted">${formatRelative(src.lastSync)}</td>
              <td class="sources-actions">
                <button class="btn btn-ghost btn-xs" data-action="source-sync-now" data-source-id="${escHtml(src.id)}" ${src.status === 'syncing' || src.status === 'paused' ? 'disabled' : ''}>Sync now</button>
                ${src.status !== 'paused' ? `<button class="btn btn-ghost btn-xs" data-action="source-pause" data-source-id="${escHtml(src.id)}">Pause</button>` : `<button class="btn btn-ghost btn-xs" data-action="source-resume" data-source-id="${escHtml(src.id)}">Resume</button>`}
                <button class="btn btn-ghost btn-xs" data-action="source-edit-scope" data-source-id="${escHtml(src.id)}">Edit scope</button>
                <button class="btn btn-ghost btn-xs btn-danger" data-action="source-disconnect" data-source-id="${escHtml(src.id)}">Disconnect</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`}`;
}

function renderSearchResults(state) {
  const q = searchQuery.toLowerCase();
  const allResults = [];

  for (const page of state.knowledgePages) {
    if (page.content && (page.content.toLowerCase().includes(q) || page.title.toLowerCase().includes(q))) {
      const idx = page.content.toLowerCase().indexOf(q);
      const snippet = idx >= 0 ? '…' + page.content.slice(Math.max(0, idx - 40), idx + 100) + '…' : page.content.slice(0, 140) + '…';
      allResults.push({ title: page.title, source: page.syncSource || 'Knowledge pages', snippet, classification: page.classification, hidden: false });
    }
  }

  for (const src of state.knowledgeSources) {
    if (src.name.toLowerCase().includes(q) || src.scope.toLowerCase().includes(q)) {
      allResults.push({ title: src.name, source: src.connector, snippet: `Scope: ${src.scope}. ${src.docs.toLocaleString()} documents, ${src.chunks.toLocaleString()} chunks.`, classification: src.classification, hidden: false });
    }
  }

  let hiddenCount = 0;
  const viewPerson = viewAsUser !== 'me' && viewAsUser !== 'external' ? state.people.find(p => p.id === viewAsUser) : null;
  const isExternal = viewAsUser === 'external';

  const filtered = allResults.map(r => {
    if (isExternal && (r.classification === 'Confidential' || r.classification === 'PII')) {
      hiddenCount++;
      return null;
    }
    if (viewPerson && r.classification === 'PII' && viewPerson.role !== 'IT Security' && viewPerson.role !== 'Compliance Officer') {
      hiddenCount++;
      return null;
    }
    return r;
  }).filter(Boolean);

  if (!filtered.length && !hiddenCount) {
    return `<div class="search-results"><div class="empty-state"><div class="empty-title">No results</div><p>No knowledge matched "${escHtml(searchQuery)}"</p></div></div>`;
  }

  return `
    <div class="search-results">
          ${hiddenCount > 0 ? `<div class="hidden-results-notice">${hiddenCount} result${hiddenCount > 1 ? 's' : ''} hidden — you don't have access in the source system</div>` : ''}
      ${filtered.map(r => `
        <div class="search-result-item">
          <div class="search-result-header">
            <span class="chip chip-grey">${escHtml(r.source)}</span>
            ${classificationBadge(r.classification)}
            <span class="search-result-title">${escHtml(r.title)}</span>
          </div>
          <div class="search-result-snippet">${escHtml(r.snippet).replace(new RegExp(escHtml(searchQuery), 'gi'), m => `<mark>${m}</mark>`)}</div>
        </div>`).join('')}
    </div>`;
}

function renderPages(container, pageId) {
  const state = getState();
  const selectedPage = pageId ? state.knowledgePages.find(p => p.id === pageId) : null;
  const topLevelPages = state.knowledgePages.filter(p => !p.parentId);

  function pageTreeItem(page, level = 0) {
    const children = state.knowledgePages.filter(p => p.parentId === page.id);
    const isSelected = selectedPage?.id === page.id;
    return `
      <div class="page-tree-item ${isSelected ? 'selected' : ''}" style="padding-left:${level * 16 + 8}px">
        <a href="#/knowledge/pages/${page.id}" class="page-tree-link ${isSelected ? 'active' : ''}" data-action="knowledge-open-page" data-page-id="${escHtml(page.id)}">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;vertical-align:middle" aria-hidden="true"><rect x="1.5" y="1" width="7" height="10" rx="1" stroke="currentColor" stroke-width="1.5"/><path d="M3.5 4h4M3.5 6h4M3.5 8h2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          ${escHtml(page.title)}
        </a>
        <div class="page-tree-actions">
          <button class="icon-btn" data-action="page-menu" data-page-id="${escHtml(page.id)}" aria-label="Page menu">⋯</button>
        </div>
      </div>
      ${children.map(c => pageTreeItem(c, level + 1)).join('')}`;
  }

  container.innerHTML = `
    <div class="view-header">
      <h1>Knowledge</h1>
      <div class="view-actions">
        <input class="search-input" type="search" placeholder="Search knowledge…" value="${escHtml(searchQuery)}" data-action="knowledge-search" aria-label="Search knowledge">
        <button class="btn btn-secondary" data-action="new-page">+ New page</button>
      </div>
    </div>
    <div class="knowledge-tabs">
      <button class="tab-btn" data-action="knowledge-tab" data-tab="sources">Sources</button>
      <button class="tab-btn active" data-action="knowledge-tab" data-tab="pages">Pages</button>
    </div>
    <div class="knowledge-pages-layout">
      <aside class="pages-tree">
        ${topLevelPages.map(p => pageTreeItem(p, 0)).join('')}
      </aside>
      <div class="pages-content">
        ${selectedPage ? renderPageContent(selectedPage) : `<div class="empty-state"><div class="empty-title">Select a page</div><p>Choose a page from the tree to view or edit it.</p></div>`}
      </div>
    </div>`;
}

function renderPageContent(page) {
  if (editingPageId === page.id && page.type !== 'synced') {
    return `
      <div class="page-edit-view">
        <div class="page-edit-header">
          <input class="input page-title-edit" id="page-title-input" type="text" value="${escHtml(page.title)}" aria-label="Page title">
        </div>
        <textarea class="input page-content-edit" id="page-content-input" rows="20" aria-label="Page content">${escHtml(page.content)}</textarea>
        <div class="page-edit-footer">
          <button class="btn btn-primary" data-action="page-save" data-page-id="${escHtml(page.id)}">Save</button>
          <button class="btn btn-secondary" data-action="page-cancel-edit" data-page-id="${escHtml(page.id)}">Cancel</button>
        </div>
      </div>`;
  }

  return `
    <div class="page-view">
      <div class="page-view-header">
        <h1 class="page-view-title">${escHtml(page.title)}</h1>
        ${page.type === 'synced' ? `
          <div class="synced-badge">
            <span>Synced from ${escHtml(page.syncSource)} · ${formatRelative(page.syncedAt)}</span>
            <button class="btn btn-ghost btn-sm" data-action="page-open-source" data-page-id="${escHtml(page.id)}">Open in source</button>
          </div>` : `
          <button class="btn btn-secondary btn-sm" data-action="page-edit" data-page-id="${escHtml(page.id)}">✎ Edit</button>`}
      </div>
      <div class="page-body">
        ${renderMarkdown(page.content)}
      </div>
    </div>`;
}

export function handleKnowledgeAction(action, el) {
  const container = document.getElementById('view-content');
  const hash = window.location.hash;

  if (action === 'knowledge-tab') {
    const tab = el.dataset.tab;
    if (tab === 'sources') window.location.hash = '#/knowledge';
    else window.location.hash = '#/knowledge/pages';
    return true;
  }

  if (action === 'knowledge-search') {
    searchQuery = el.value;
    renderSources(container);
    return true;
  }

  if (action === 'knowledge-view-as') {
    viewAsUser = el.value;
    renderSources(container);
    return true;
  }

  if (action === 'add-source') {
    openAddSourceWizard(container);
    return true;
  }

  if (action === 'source-sync-now') {
    const srcId = el.dataset.sourceId;
    const src = getState().knowledgeSources.find(s => s.id === srcId);
    if (!src || src.status === 'syncing') return true;
    updateSource(srcId, { status: 'syncing', syncProgress: 0 });
    renderSources(container);
    animateSyncProgress(srcId, container);
    return true;
  }

  if (action === 'source-pause') {
    const srcId = el.dataset.sourceId;
    updateSource(srcId, { status: 'paused' });
    showToast('Source paused', 'info');
    renderSources(container);
    return true;
  }

  if (action === 'source-resume') {
    const srcId = el.dataset.sourceId;
    updateSource(srcId, { status: 'healthy' });
    showToast('Source resumed', 'success');
    renderSources(container);
    return true;
  }

  if (action === 'source-view-error') {
    const srcId = el.dataset.sourceId;
    const src = getState().knowledgeSources.find(s => s.id === srcId);
    if (!src) return true;
    const { openModal } = window.__kcUI;
    openModal(`
      <div class="modal-header"><h2>Sync error — ${escHtml(src.name)}</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body">
        <div class="error-details">${escHtml(src.error || 'Unknown error')}</div>
        <p class="muted" style="margin-top:12px">Re-authenticate to restore sync for this source.</p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Close</button>
        <button class="btn btn-primary" data-action="source-retry" data-source-id="${escHtml(srcId)}">Retry connection</button>
      </div>`, { label: 'View error' });
    return true;
  }

  if (action === 'source-retry') {
    const srcId = el.dataset.sourceId;
    const { closeModal } = window.__kcUI;
    closeModal();
    updateSource(srcId, { status: 'syncing', syncProgress: 0, error: null });
    renderSources(container);
    animateSyncProgress(srcId, container);
    showToast('Retrying connection…', 'info');
    return true;
  }

  if (action === 'source-edit-scope') {
    const srcId = el.dataset.sourceId;
    const src = getState().knowledgeSources.find(s => s.id === srcId);
    if (!src) return true;
    const { openModal, closeModal } = window.__kcUI;
    openModal(`
      <div class="modal-header"><h2>Edit scope — ${escHtml(src.name)}</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body">
        <div class="form-group"><label for="edit-scope">Scope</label><input id="edit-scope" class="input" type="text" value="${escHtml(src.scope)}"></div>
        <div class="form-group"><label for="edit-cls">Classification</label>
          <select id="edit-cls" class="select">
            ${['Public','Internal','Confidential','PII'].map(c => `<option ${src.classification === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-primary" id="edit-scope-save">Save</button>
      </div>`, { label: 'Edit scope' });
    document.getElementById('edit-scope-save').addEventListener('click', () => {
      updateSource(srcId, { scope: document.getElementById('edit-scope').value, classification: document.getElementById('edit-cls').value });
      closeModal();
      showToast('Scope updated', 'success');
      renderSources(container);
    });
    return true;
  }

  if (action === 'source-disconnect') {
    const srcId = el.dataset.sourceId;
    const src = getState().knowledgeSources.find(s => s.id === srcId);
    if (!src) return true;
    const { openModal, closeModal } = window.__kcUI;
    openModal(`
      <div class="modal-header"><h2>Disconnect source</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body"><p>Disconnect <strong>${escHtml(src.name)}</strong>? All indexed documents will be removed from the knowledge base.</p></div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-danger" id="disconnect-confirm">Disconnect</button>
      </div>`, { label: 'Disconnect source' });
    document.getElementById('disconnect-confirm').addEventListener('click', () => {
      removeSource(srcId);
      closeModal();
      showToast('Source disconnected', 'info');
      renderSources(container);
    });
    return true;
  }

  if (action === 'knowledge-open-page') {
    return false;
  }

  if (action === 'page-menu') {
    const pageId = el.dataset.pageId;
    openPageMenu(el, pageId, container);
    return true;
  }

  if (action === 'page-edit') {
    editingPageId = el.dataset.pageId;
    const pageId = el.dataset.pageId;
    renderPages(container, pageId);
    return true;
  }

  if (action === 'page-save') {
    const pageId = el.dataset.pageId;
    const title = document.getElementById('page-title-input')?.value?.trim();
    const content = document.getElementById('page-content-input')?.value || '';
    if (title) updatePage(pageId, { title, content });
    editingPageId = null;
    renderPages(container, pageId);
    showToast('Page saved', 'success');
    return true;
  }

  if (action === 'page-cancel-edit') {
    editingPageId = null;
    renderPages(container, el.dataset.pageId);
    return true;
  }

  if (action === 'page-open-source') {
    showToast('Opening in source system is handled by the source connector in production.', 'info', 5000);
    return true;
  }

  if (action === 'new-page') {
    const { openModal, closeModal } = window.__kcUI;
    openModal(`
      <div class="modal-header"><h2>New page</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body">
        <div class="form-group"><label for="np-title">Title</label><input id="np-title" class="input" type="text" placeholder="Page title"></div>
        <div class="form-group"><label for="np-parent">Parent</label>
          <select id="np-parent" class="select">
            <option value="">None (top level)</option>
            ${getState().knowledgePages.map(p => `<option value="${p.id}">${escHtml(p.title)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-primary" id="np-create">Create</button>
      </div>`, { label: 'New page' });
    document.getElementById('np-create').addEventListener('click', () => {
      const title = document.getElementById('np-title').value.trim();
      if (!title) return;
      const parentId = document.getElementById('np-parent').value || null;
      const id = 'page-' + Date.now();
      addPage({ id, title, parentId, type: 'native', classification: 'Internal', content: `# ${title}\n\n` });
      closeModal();
      showToast('Page created', 'success');
      renderPages(container, id);
    });
    return true;
  }

  return false;
}

function openPageMenu(btn, pageId, container) {
  const existing = document.querySelector('.page-menu-popup');
  if (existing) existing.remove();
  const page = getState().knowledgePages.find(p => p.id === pageId);
  if (!page) return;

  const menu = document.createElement('div');
  menu.className = 'page-menu-popup popup-menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = `
    ${page.type !== 'synced' ? `<button class="popup-menu-item" data-action="page-edit" data-page-id="${escHtml(pageId)}" role="menuitem">Edit</button>` : ''}
    <button class="popup-menu-item" data-action="page-rename" data-page-id="${escHtml(pageId)}" role="menuitem">Rename</button>
    <button class="popup-menu-item popup-menu-danger" data-action="page-delete" data-page-id="${escHtml(pageId)}" role="menuitem">Delete</button>`;

  const rect = btn.getBoundingClientRect();
  menu.style.top = (rect.bottom + 4 + window.scrollY) + 'px';
  menu.style.left = (rect.left + window.scrollX) + 'px';
  document.body.appendChild(menu);

  menu.addEventListener('click', e => {
    const item = e.target.closest('[data-action]');
    if (!item) return;
    menu.remove();
    const a = item.dataset.action;
    const pid = item.dataset.pageId;

    if (a === 'page-rename') {
      const pg = getState().knowledgePages.find(p => p.id === pid);
      if (!pg) return;
      const name = prompt('New name:', pg.title);
      if (name && name.trim()) {
        updatePage(pid, { title: name.trim() });
        renderPages(container, pid);
        showToast('Page renamed', 'success');
      }
    }
    if (a === 'page-delete') {
      const { openModal, closeModal } = window.__kcUI;
      openModal(`
        <div class="modal-header"><h2>Delete page</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
        <div class="modal-body"><p>Delete this page? This cannot be undone.</p></div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
          <button class="btn btn-danger" id="delete-page-confirm">Delete</button>
        </div>`, { label: 'Delete page' });
      document.getElementById('delete-page-confirm').addEventListener('click', () => {
        removePage(pid);
        closeModal();
        showToast('Page deleted', 'info');
        renderPages(container, null);
      });
    }
    if (a === 'page-edit') {
      editingPageId = pid;
      renderPages(container, pid);
    }
  });

  setTimeout(() => {
    document.addEventListener('click', function dismiss(e) {
      if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', dismiss); }
    });
  }, 10);
}

function animateSyncProgress(srcId, container) {
  let progress = 0;
  const interval = setInterval(() => {
    progress += Math.floor(Math.random() * 15) + 5;
    if (progress >= 100) {
      clearInterval(interval);
      const src = getState().knowledgeSources.find(s => s.id === srcId);
      const newDocs = src ? src.docs + Math.floor(Math.random() * 50) + 10 : 0;
      updateSource(srcId, { status: 'healthy', syncProgress: null, lastSync: Date.now(), docs: newDocs });
      showToast('Sync complete', 'success');
    } else {
      updateSource(srcId, { syncProgress: progress });
    }
    if (window.location.hash.includes('knowledge')) renderSources(container);
  }, 600);
}
