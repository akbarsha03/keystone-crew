import { getState, addSkill, updateSkill, removeSkill, getSkill, attachSkillToAgent, detachSkillFromAgent } from '../store.js';
import { escHtml, formatRelative, showToast, openModal, closeModal, renderMarkdown } from '../ui.js';

function scopeChip(scope) {
  const cls = scope === 'Workspace' ? 'chip-blue' : 'chip-purple';
  return `<span class="chip ${cls}">${escHtml(scope)}</span>`;
}

function statusChip(status) {
  const cls = { Active: 'chip-green', Draft: 'chip-orange', Disabled: 'chip-grey' };
  return `<span class="chip ${cls[status] || 'chip-grey'}">${escHtml(status)}</span>`;
}

function usedByCount(skillId, agents) {
  return agents.filter(a => (a.skillIds || []).includes(skillId)).length;
}

export function renderSkills(container, sub) {
  if (sub && sub.startsWith('/')) sub = sub.slice(1);
  if (sub) {
    renderSkillDetail(container, sub);
    return;
  }
  renderSkillLibrary(container);
}

let _skillSearch = '';
let _skillScope = '';
let _skillStatus = '';

function renderSkillLibrary(container) {
  const state = getState();
  let skills = state.skills || [];

  if (_skillSearch) {
    const q = _skillSearch.toLowerCase();
    skills = skills.filter(s => s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q));
  }
  if (_skillScope) skills = skills.filter(s => s.scope === _skillScope);
  if (_skillStatus) skills = skills.filter(s => s.status === _skillStatus);

  container.innerHTML = `
    <div class="view-header">
      <h1>Skills</h1>
      <div class="view-actions">
        <button class="btn btn-secondary" data-action="skill-import-git">Import from Git</button>
        <button class="btn btn-primary" data-action="skill-new">+ New skill</button>
      </div>
    </div>
    <div class="filter-bar" style="margin-bottom:16px">
      <input class="search-input" type="search" placeholder="Search skills…" value="${escHtml(_skillSearch)}" data-action="skill-search" aria-label="Search skills">
      <select class="select select-sm" data-action="skill-filter-scope" aria-label="Filter by scope">
        <option value="">All scopes</option>
        <option value="Workspace" ${_skillScope === 'Workspace' ? 'selected' : ''}>Workspace</option>
        <option value="Finance team" ${_skillScope === 'Finance team' ? 'selected' : ''}>Finance team</option>
      </select>
      <select class="select select-sm" data-action="skill-filter-status" aria-label="Filter by status">
        <option value="">All statuses</option>
        <option value="Active" ${_skillStatus === 'Active' ? 'selected' : ''}>Active</option>
        <option value="Draft" ${_skillStatus === 'Draft' ? 'selected' : ''}>Draft</option>
        <option value="Disabled" ${_skillStatus === 'Disabled' ? 'selected' : ''}>Disabled</option>
      </select>
    </div>
    <div class="skills-grid">
      ${skills.map(sk => {
        const owner = state.people.find(p => p.id === sk.ownerId);
        const usedBy = usedByCount(sk.id, state.agents);
        return `
          <div class="skill-card">
            <div class="skill-card-header">
              <span class="skill-icon">${skillIconSvg()}</span>
              <div class="skill-card-meta">
                ${scopeChip(sk.scope)}
                ${statusChip(sk.status)}
              </div>
            </div>
            <div class="skill-card-name">${escHtml(sk.name)}</div>
            <div class="skill-card-desc muted">${escHtml(sk.description)}</div>
            <div class="skill-card-footer">
              <span class="skill-version muted">${escHtml(sk.version)}</span>
              ${owner ? `<span class="muted">· ${escHtml(owner.name)}</span>` : ''}
              <span class="muted">· ${usedBy} agent${usedBy !== 1 ? 's' : ''}</span>
              <a href="#/skills/${sk.id}" class="btn btn-secondary btn-sm" style="margin-left:auto">View</a>
            </div>
          </div>`;
      }).join('')}
      ${skills.length === 0 ? '<div class="empty-state"><div class="empty-title">No skills match your filters.</div></div>' : ''}
    </div>`;
}

function renderSkillDetail(container, skillId) {
  const state = getState();
  const sk = getSkill(skillId);
  if (!sk) {
    container.innerHTML = `<div class="empty-state"><div class="empty-title">Skill not found</div><a href="#/skills" class="btn btn-secondary">Back</a></div>`;
    return;
  }

  const owner = state.people.find(p => p.id === sk.ownerId);
  const attachedAgents = state.agents.filter(a => (a.skillIds || []).includes(skillId));
  const tab = window._skillTab || 'instructions';

  container.innerHTML = `
    <div class="view-header">
      <a href="#/skills" class="breadcrumb-link">Skills</a>
      <span class="breadcrumb-sep">›</span>
      <h1>${escHtml(sk.name)}</h1>
      <div class="view-actions">
        <label class="toggle" title="${sk.status === 'Active' ? 'Disable' : 'Enable'} skill">
          <input type="checkbox" data-action="skill-toggle-status" data-skill-id="${escHtml(sk.id)}" ${sk.status === 'Active' ? 'checked' : ''} aria-label="Enable or disable skill">
          <span class="toggle-track"></span>
        </label>
        <span class="muted" style="font-size:12px">${escHtml(sk.status)}</span>
        ${sk.status === 'Draft' ? `<button class="btn btn-primary btn-sm" data-action="skill-publish" data-skill-id="${escHtml(sk.id)}">Publish</button>` : ''}
        <button class="btn btn-secondary btn-sm" data-action="skill-duplicate" data-skill-id="${escHtml(sk.id)}">Duplicate</button>
        <button class="btn btn-ghost btn-sm btn-danger" data-action="skill-delete" data-skill-id="${escHtml(sk.id)}">Delete</button>
      </div>
    </div>
    <div class="skill-detail-meta muted" style="margin-bottom:16px;display:flex;gap:12px;flex-wrap:wrap">
      <span>${scopeChip(sk.scope)}</span>
      <span>${statusChip(sk.status)}</span>
      <span>${escHtml(sk.version)}</span>
      ${owner ? `<span>Owner: ${escHtml(owner.name)}</span>` : ''}
    </div>
    <div class="inbox-filter-tabs" style="margin-bottom:0">
      <button class="tab-btn ${tab === 'instructions' ? 'active' : ''}" data-action="skill-tab" data-tab="instructions" data-skill-id="${escHtml(sk.id)}">Instructions</button>
      <button class="tab-btn ${tab === 'files' ? 'active' : ''}" data-action="skill-tab" data-tab="files" data-skill-id="${escHtml(sk.id)}">Files</button>
      <button class="tab-btn ${tab === 'used-by' ? 'active' : ''}" data-action="skill-tab" data-tab="used-by" data-skill-id="${escHtml(sk.id)}">Used by (${attachedAgents.length})</button>
      <button class="tab-btn ${tab === 'versions' ? 'active' : ''}" data-action="skill-tab" data-tab="versions" data-skill-id="${escHtml(sk.id)}">Versions</button>
      <button class="tab-btn ${tab === 'evals' ? 'active' : ''}" data-action="skill-tab" data-tab="evals" data-skill-id="${escHtml(sk.id)}">Evals</button>
    </div>
    <div class="card" style="margin-top:0;border-top:none;border-top-left-radius:0;border-top-right-radius:0">
      ${renderSkillTab(sk, tab, attachedAgents, state)}
    </div>`;
}

function renderSkillTab(sk, tab, attachedAgents, state) {
  if (tab === 'instructions') {
    return `
      <div id="skill-instructions-view">
        <div style="display:flex;justify-content:flex-end;margin-bottom:12px">
          <button class="btn btn-secondary btn-sm" data-action="skill-edit-instructions" data-skill-id="${escHtml(sk.id)}">Edit</button>
        </div>
        <div class="page-body">${renderMarkdown(sk.instructions)}</div>
      </div>`;
  }

  if (tab === 'files') {
    return `
      <div>
        <div class="file-list">
          ${(sk.files || []).map(f => `
            <div class="file-list-item" style="display:flex;align-items:center;justify-content:space-between">
              <span>${escHtml(f.name)}</span>
              <span class="muted">${escHtml(f.size)}</span>
            </div>`).join('')}
        </div>
        <div style="margin-top:12px">
          <label class="btn btn-ghost btn-sm" style="cursor:pointer">
            + Add file
            <input type="file" style="display:none" data-action="skill-file-upload" data-skill-id="${escHtml(sk.id)}">
          </label>
        </div>
      </div>`;
  }

  if (tab === 'used-by') {
    return `
      <div>
        ${attachedAgents.length === 0 ? '<p class="muted">No agents have this skill attached.</p>' : `
          <table class="data-table">
            <thead><tr><th>Agent</th><th>Role</th><th>Version</th><th></th></tr></thead>
            <tbody>
              ${attachedAgents.map(ag => `
                <tr>
                  <td><a href="#/agents/${ag.id}" class="link">${escHtml(ag.name)}</a></td>
                  <td class="muted">${escHtml(ag.role)}</td>
                  <td>${escHtml(sk.version)}</td>
                  <td><button class="btn btn-ghost btn-xs" data-action="skill-detach-agent" data-skill-id="${escHtml(sk.id)}" data-agent-id="${escHtml(ag.id)}">Detach</button></td>
                </tr>`).join('')}
            </tbody>
          </table>`}
        <button class="btn btn-secondary btn-sm" style="margin-top:12px" data-action="skill-attach-agent-modal" data-skill-id="${escHtml(sk.id)}">+ Attach to agent</button>
      </div>`;
  }

  if (tab === 'versions') {
    return `
      <table class="data-table">
        <thead><tr><th>Version</th><th>Author</th><th>Date</th><th>Note</th><th></th></tr></thead>
        <tbody>
          ${(sk.versions || []).slice().reverse().map(v => {
            const author = state.people.find(p => p.id === v.authorId);
            return `<tr>
              <td><strong>${escHtml(v.version)}</strong></td>
              <td>${author ? escHtml(author.name) : escHtml(v.authorId)}</td>
              <td>${formatRelative(v.date)}</td>
              <td class="muted">${escHtml(v.note)}</td>
              <td>${v.version !== sk.version ? `<button class="btn btn-ghost btn-xs" data-action="skill-restore-version" data-skill-id="${escHtml(sk.id)}" data-version="${escHtml(v.version)}">Restore</button>` : '<span class="chip chip-green" style="font-size:10px">Current</span>'}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  }

  if (tab === 'evals') {
    const passCount = (sk.evals || []).filter(e => e.result === 'pass').length;
    const totalCount = (sk.evals || []).length;
    return `
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
          <span class="muted">${passCount}/${totalCount} passing</span>
          <button class="btn btn-secondary btn-sm" data-action="skill-run-evals" data-skill-id="${escHtml(sk.id)}">Run evals</button>
        </div>
        <table class="data-table">
          <thead><tr><th>Test case</th><th>Result</th><th>Last run</th></tr></thead>
          <tbody>
            ${(sk.evals || []).map(ev => `
              <tr>
                <td>${escHtml(ev.name)}</td>
                <td><span class="chip ${ev.result === 'pass' ? 'chip-green' : 'chip-orange'}">${escHtml(ev.result)}</span></td>
                <td class="muted">${formatRelative(ev.lastRun)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  return '';
}

export function handleSkillsAction(action, el) {
  const container = document.getElementById('view-content');
  const state = getState();
  const skillId = el.dataset.skillId;

  if (action === 'skill-search') {
    _skillSearch = el.value;
    renderSkillLibrary(container);
    return true;
  }

  if (action === 'skill-filter-scope') {
    _skillScope = el.value;
    renderSkillLibrary(container);
    return true;
  }

  if (action === 'skill-filter-status') {
    _skillStatus = el.value;
    renderSkillLibrary(container);
    return true;
  }

  if (action === 'skill-tab') {
    window._skillTab = el.dataset.tab;
    renderSkillDetail(container, skillId);
    return true;
  }

  if (action === 'skill-toggle-status') {
    const sk = getSkill(skillId);
    if (!sk) return true;
    const newStatus = el.checked ? 'Active' : 'Disabled';
    updateSkill(skillId, { status: newStatus });
    showToast(`Skill ${newStatus === 'Active' ? 'enabled' : 'disabled'}`, 'success');
    renderSkillDetail(container, skillId);
    return true;
  }

  if (action === 'skill-publish') {
    const sk = getSkill(skillId);
    if (!sk) return true;
    updateSkill(skillId, { status: 'Active' });
    showToast('Reviewed by CoE — published v1.0', 'success');
    renderSkillDetail(container, skillId);
    return true;
  }

  if (action === 'skill-edit-instructions') {
    const sk = getSkill(skillId);
    if (!sk) return true;
    const view = document.getElementById('skill-instructions-view');
    if (!view) return true;
    view.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span class="muted" style="font-size:12px">Editing instructions — save bumps version</span>
        <div style="display:flex;gap:6px">
          <button class="btn btn-secondary btn-sm" data-action="skill-cancel-edit" data-skill-id="${escHtml(sk.id)}">Cancel</button>
          <button class="btn btn-primary btn-sm" data-action="skill-save-instructions" data-skill-id="${escHtml(sk.id)}">Save</button>
        </div>
      </div>
      <textarea class="input" id="skill-instr-edit" rows="16" style="font-family:var(--font-mono);font-size:13px" aria-label="Edit instructions">${escHtml(sk.instructions)}</textarea>`;
    return true;
  }

  if (action === 'skill-cancel-edit') {
    window._skillTab = 'instructions';
    renderSkillDetail(container, skillId);
    return true;
  }

  if (action === 'skill-save-instructions') {
    const ta = document.getElementById('skill-instr-edit');
    if (!ta) return true;
    const sk = getSkill(skillId);
    if (!sk) return true;
    const parts = sk.version.match(/^v(\d+)\.(\d+)$/);
    const newVersion = parts ? `v${parts[1]}.${parseInt(parts[2]) + 1}` : sk.version;
    const user = state.people.find(p => p.isCurrentUser);
    const newVersionEntry = { version: newVersion, authorId: user?.id || 'user-akbar', date: Date.now(), note: 'Instructions updated' };
    updateSkill(skillId, {
      instructions: ta.value,
      version: newVersion,
      versions: [...(sk.versions || []), newVersionEntry],
    });
    showToast(`Instructions saved — bumped to ${newVersion}`, 'success');
    window._skillTab = 'instructions';
    renderSkillDetail(container, skillId);
    return true;
  }

  if (action === 'skill-restore-version') {
    const sk = getSkill(skillId);
    if (!sk) return true;
    const targetVersion = el.dataset.version;
    const user = state.people.find(p => p.isCurrentUser);
    const parts = sk.version.match(/^v(\d+)\.(\d+)$/);
    const newVersion = parts ? `v${parts[1]}.${parseInt(parts[2]) + 1}` : sk.version;
    const newVersionEntry = { version: newVersion, authorId: user?.id || 'user-akbar', date: Date.now(), note: `Restored from ${targetVersion}` };
    updateSkill(skillId, {
      version: newVersion,
      versions: [...(sk.versions || []), newVersionEntry],
    });
    showToast(`Restored ${targetVersion} as ${newVersion}`, 'success');
    window._skillTab = 'versions';
    renderSkillDetail(container, skillId);
    return true;
  }

  if (action === 'skill-detach-agent') {
    const agentId = el.dataset.agentId;
    detachSkillFromAgent(agentId, skillId);
    showToast('Skill detached from agent', 'info');
    window._skillTab = 'used-by';
    renderSkillDetail(container, skillId);
    return true;
  }

  if (action === 'skill-attach-agent-modal') {
    const sk = getSkill(skillId);
    if (!sk) return true;
    const unattached = state.agents.filter(a => !(a.skillIds || []).includes(skillId));
    openModal(`
      <div class="modal-header"><h2>Attach to agent</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body">
        ${unattached.length === 0 ? '<p class="muted">All agents already have this skill attached.</p>' : `
          <div class="form-group">
            <label for="attach-agent-sel">Select agent</label>
            <select id="attach-agent-sel" class="select">
              ${unattached.map(a => `<option value="${escHtml(a.id)}">${escHtml(a.name)} — ${escHtml(a.role)}</option>`).join('')}
            </select>
          </div>`}
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        ${unattached.length > 0 ? `<button class="btn btn-primary" id="do-attach-skill-agent">Attach</button>` : ''}
      </div>`, { label: 'Attach skill to agent' });
    const btn = document.getElementById('do-attach-skill-agent');
    if (btn) btn.addEventListener('click', () => {
      const agId = document.getElementById('attach-agent-sel').value;
      attachSkillToAgent(agId, skillId);
      closeModal();
      showToast('Skill attached', 'success');
      window._skillTab = 'used-by';
      renderSkillDetail(container, skillId);
    });
    return true;
  }

  if (action === 'skill-run-evals') {
    const sk = getSkill(skillId);
    if (!sk) return true;
    const btn = el;
    btn.disabled = true;
    btn.textContent = 'Running…';
    let progress = 0;
    const total = (sk.evals || []).length;
    const interval = setInterval(() => {
      progress++;
      btn.textContent = `Running ${progress}/${total}…`;
      if (progress >= total) {
        clearInterval(interval);
        btn.disabled = false;
        btn.textContent = 'Run evals';
        const updated = (sk.evals || []).map(e => ({ ...e, result: Math.random() > 0.15 ? 'pass' : 'fail', lastRun: Date.now() }));
        updateSkill(skillId, { evals: updated });
        const passed = updated.filter(e => e.result === 'pass').length;
        showToast(`Evals complete: ${passed}/${total} passed`, passed === total ? 'success' : 'warning');
        window._skillTab = 'evals';
        renderSkillDetail(container, skillId);
      }
    }, 600);
    return true;
  }

  if (action === 'skill-duplicate') {
    const sk = getSkill(skillId);
    if (!sk) return true;
    const newId = 'skill-' + Date.now();
    const user = state.people.find(p => p.isCurrentUser);
    addSkill({
      ...JSON.parse(JSON.stringify(sk)),
      id: newId,
      name: sk.name + ' (copy)',
      status: 'Draft',
      version: 'v1.0',
      ownerId: user?.id || 'user-akbar',
      versions: [{ version: 'v1.0', authorId: user?.id || 'user-akbar', date: Date.now(), note: `Duplicated from ${sk.version}` }],
    });
    showToast('Skill duplicated as Draft', 'success');
    window.location.hash = `#/skills/${newId}`;
    return true;
  }

  if (action === 'skill-delete') {
    const sk = getSkill(skillId);
    if (!sk) return true;
    openModal(`
      <div class="modal-header"><h2>Delete skill</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body"><p>Delete <strong>${escHtml(sk.name)}</strong>? It will be detached from all agents and cannot be recovered.</p></div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-danger" id="confirm-skill-delete">Delete</button>
      </div>`, { label: 'Delete skill' });
    document.getElementById('confirm-skill-delete').addEventListener('click', () => {
      removeSkill(skillId);
      closeModal();
      showToast('Skill deleted', 'info');
      window._skillTab = null;
      window.location.hash = '#/skills';
    });
    return true;
  }

  if (action === 'skill-new') {
    openNewSkillModal(container, state);
    return true;
  }

  if (action === 'skill-import-git') {
    openImportGitModal(container, state);
    return true;
  }

  if (action === 'skill-file-upload') {
    const files = el.files;
    if (!files || !files.length) return true;
    const sk = getSkill(skillId);
    if (!sk) return true;
    const added = Array.from(files).map(f => ({ name: f.name, size: f.size > 1024 ? (f.size / 1024).toFixed(1) + ' KB' : f.size + ' B' }));
    updateSkill(skillId, { files: [...(sk.files || []), ...added] });
    showToast(`${added.length} file${added.length !== 1 ? 's' : ''} added`, 'success');
    window._skillTab = 'files';
    renderSkillDetail(container, skillId);
    return true;
  }

  return false;
}

function openNewSkillModal(container, state) {
  openModal(`
    <div class="modal-header"><h2>New skill</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
    <div class="modal-body">
      <div class="form-group"><label for="ns-name">Name <span class="required">*</span></label><input id="ns-name" class="input" type="text" placeholder="e.g. AP reconciliation"></div>
      <div class="form-group"><label for="ns-desc">Description</label><input id="ns-desc" class="input" type="text" placeholder="One-line description"></div>
      <div class="form-row">
        <div class="form-group">
          <label for="ns-scope">Scope</label>
          <select id="ns-scope" class="select">
            <option value="Workspace">Workspace</option>
            <option value="Finance team">Finance team</option>
          </select>
        </div>
      </div>
      <div class="form-group"><label for="ns-trigger">Trigger hint (Use when…)</label><input id="ns-trigger" class="input" type="text" placeholder="Use when…"></div>
      <div class="form-group"><label for="ns-instr">Instructions</label><textarea id="ns-instr" class="input" rows="6" placeholder="Markdown instructions for the agent…"></textarea></div>
      <div class="form-group">
        <label>Attach to agents</label>
        <div class="ks-multiselect">
          ${state.agents.map(a => `<label class="ks-check-label"><input type="checkbox" class="ns-agent-check" value="${escHtml(a.id)}"> ${escHtml(a.name)}</label>`).join('')}
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
      <button class="btn btn-primary" id="ns-submit">Create skill</button>
    </div>`, { label: 'New skill', wide: true });

  document.getElementById('ns-submit').addEventListener('click', () => {
    const name = document.getElementById('ns-name').value.trim();
    if (!name) return;
    const user = state.people.find(p => p.isCurrentUser);
    const id = 'skill-' + Date.now();
    const agentIds = Array.from(document.querySelectorAll('.ns-agent-check:checked')).map(el => el.value);
    addSkill({
      id,
      name,
      description: document.getElementById('ns-desc').value.trim(),
      version: 'v1.0',
      ownerId: user?.id || 'user-akbar',
      scope: document.getElementById('ns-scope').value,
      status: 'Draft',
      triggerHint: document.getElementById('ns-trigger').value.trim(),
      instructions: document.getElementById('ns-instr').value.trim() || `# ${name}\n\nAdd instructions here.`,
      files: [],
      versions: [{ version: 'v1.0', authorId: user?.id || 'user-akbar', date: Date.now(), note: 'Initial' }],
      evals: [],
    });
    agentIds.forEach(agId => attachSkillToAgent(agId, id));
    closeModal();
    showToast(`Skill "${name}" created as Draft`, 'success');
    window._skillTab = 'instructions';
    window.location.hash = `#/skills/${id}`;
  });
}

function openImportGitModal(container, state) {
  openModal(`
    <div class="modal-header"><h2>Import skill from Git</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
    <div class="modal-body" id="git-import-body">
      <div class="form-group"><label for="git-url">Repository URL</label><input id="git-url" class="input" type="text" placeholder="https://github.com/org/repo"></div>
      <div class="form-group"><label for="git-path">Path to SKILL.md</label><input id="git-path" class="input" type="text" placeholder="skills/my-skill/SKILL.md"></div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
      <button class="btn btn-primary" id="git-fetch-btn">Fetch</button>
    </div>`, { label: 'Import from Git' });

  document.getElementById('git-fetch-btn').addEventListener('click', () => {
    const url = document.getElementById('git-url').value.trim();
    if (!url) return;
    const body = document.getElementById('git-import-body');
    body.innerHTML = `<div style="text-align:center;padding:20px"><div class="typing-dots"><span>.</span><span>.</span><span>.</span></div><p class="muted" style="margin-top:8px">Fetching SKILL.md from repository…</p></div>`;
    document.getElementById('git-fetch-btn').disabled = true;
    setTimeout(() => {
      body.innerHTML = `
        <p class="muted" style="margin-bottom:12px">Found <strong>SKILL.md</strong> — preview:</p>
        <div class="page-body" style="border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;max-height:200px;overflow-y:auto;font-size:12px">
          <h2>Imported Skill</h2>
          <p>This skill was found at the specified path. It will be imported as a Draft pending CoE review.</p>
          <ul><li>Version: v1.0</li><li>Scope: Workspace</li></ul>
        </div>`;
      const footer = document.querySelector('.modal-footer');
      footer.innerHTML = `
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-primary" id="git-import-confirm">Import</button>`;
      document.getElementById('git-import-confirm').addEventListener('click', () => {
        const user = state.people.find(p => p.isCurrentUser);
        const id = 'skill-git-' + Date.now();
        addSkill({
          id,
          name: 'Imported skill (Pending review)',
          description: 'Imported from Git — awaiting CoE review.',
          version: 'v1.0',
          ownerId: user?.id || 'user-akbar',
          scope: 'Workspace',
          status: 'Draft',
          triggerHint: '',
          instructions: '# Imported Skill\n\nThis skill was imported from Git and is pending CoE review.',
          files: [{ name: 'SKILL.md', size: '1.2 KB' }],
          versions: [{ version: 'v1.0', authorId: user?.id || 'user-akbar', date: Date.now(), note: 'Imported from Git' }],
          evals: [],
        });
        closeModal();
        showToast('Skill imported as Draft — Pending review', 'info');
        window._skillTab = 'instructions';
        window.location.hash = `#/skills/${id}`;
      });
    }, 2000);
  });
}

function skillIconSvg() {
  return `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M10 2.5L12.5 7.5H17.5L13.5 11L15 16L10 13L5 16L6.5 11L2.5 7.5H7.5L10 2.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
}
