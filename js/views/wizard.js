import { getState, addSource, updateSource } from '../store.js';
import { escHtml, showToast } from '../ui.js';

const CONNECTORS = [
  { group: 'Documents', items: [
    { id: 'sharepoint', name: 'SharePoint', desc: 'Microsoft SharePoint sites and document libraries', mono: 'SP', color: '#0078d4' },
    { id: 'onedrive', name: 'OneDrive', desc: 'OneDrive for Business shared drives', mono: 'OD', color: '#0078d4' },
    { id: 'confluence', name: 'Confluence', desc: 'Atlassian Confluence spaces', mono: 'CF', color: '#0052cc' },
    { id: 'gdrive', name: 'Google Drive', desc: 'Google Drive shared drives and folders', mono: 'GD', color: '#4285f4' },
    { id: 'box', name: 'Box', desc: 'Box enterprise content management', mono: 'BX', color: '#0061d5' },
    { id: 'website', name: 'Website / URL', desc: 'Crawl a public or internal web URL', mono: 'WW', color: '#6b7280' },
    { id: 'fileupload', name: 'File upload', desc: 'Upload PDF, Word, Excel, or CSV files directly', mono: 'FU', color: '#ea580c' },
  ]},
  { group: 'Data platforms', items: [
    { id: 'databricks', name: 'Databricks Unity Catalog', desc: 'Tables, views, and metrics from Databricks', mono: 'DB', color: '#ff3621' },
    { id: 'snowflake', name: 'Snowflake', desc: 'Snowflake databases and schemas', mono: 'SF', color: '#29b5e8' },
    { id: 'msfabric', name: 'Microsoft Fabric', desc: 'Microsoft Fabric lakehouses and warehouses', mono: 'MF', color: '#0078d4' },
    { id: 'postgres', name: 'Postgres', desc: 'PostgreSQL databases via direct connection', mono: 'PG', color: '#336791' },
  ]},
  { group: 'Work & tickets', items: [
    { id: 'jira', name: 'Jira', desc: 'Atlassian Jira projects and issues', mono: 'JR', color: '#0052cc' },
    { id: 'servicenow', name: 'ServiceNow', desc: 'ServiceNow incidents, assets, and CMDB', mono: 'SN', color: '#62d84e' },
    { id: 'github', name: 'GitHub', desc: 'GitHub repositories and issues', mono: 'GH', color: '#24292e' },
    { id: 'azuredevops', name: 'Azure DevOps', desc: 'Azure Boards, Repos, and Pipelines', mono: 'AZ', color: '#0078d4' },
  ]},
  { group: 'Communication', items: [
    { id: 'teams', name: 'Microsoft Teams', desc: 'Teams channels and shared conversations', mono: 'MT', color: '#6264a7' },
    { id: 'outlook', name: 'Outlook shared mailbox', desc: 'Shared Outlook mailboxes and inboxes', mono: 'OL', color: '#0078d4' },
  ]},
];

let wizardState = {
  step: 1,
  connectorId: null,
  connectorName: null,
  authenticated: false,
  scopeLabel: '',
  scopeId: '',
  selectedChildren: [],
  classification: 'Internal',
  schedule: 'hourly',
  files: [],
};

const SCOPE_ITEMS = [
  { id: 'scope-finance', label: 'Finance', children: ['Finance › Policies', 'Finance › Reports', 'Finance › Data'] },
  { id: 'scope-hr', label: 'HR', children: ['HR › Policies', 'HR › Payroll'] },
  { id: 'scope-operations', label: 'Operations', children: ['Operations › Processes', 'Operations › Assets'] },
  { id: 'scope-engineering', label: 'Engineering', children: ['Engineering › Docs', 'Engineering › Runbooks'] },
];

function capitalise(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function getScopeDisplay() {
  if (wizardState.selectedChildren.length) return wizardState.selectedChildren.join(', ');
  if (wizardState.scopeLabel) {
    const item = SCOPE_ITEMS.find(s => s.id === wizardState.scopeId);
    return item ? item.children.join(', ') : wizardState.scopeLabel;
  }
  return 'Finance › Policies, Finance › Reports';
}

export function openAddSourceWizard(container) {
  wizardState = {
    step: 1,
    connectorId: null,
    connectorName: null,
    authenticated: false,
    scopeLabel: '',
    scopeId: '',
    selectedChildren: [],
    classification: 'Internal',
    schedule: 'hourly',
    files: [],
  };
  const { openModal, closeModal } = window.__kcUI;
  renderWizardModal(container, openModal, closeModal);
}

function renderWizardModal(container, openModal, closeModal) {
  const { step } = wizardState;
  const stepLabels = ['Authenticate', 'Choose scope', 'Permissions', 'Review'];

  const stepperHtml = `
    <div class="wizard-stepper">
      ${stepLabels.map((label, i) => `
        <div class="stepper-step ${step === i + 1 ? 'active' : step > i + 1 ? 'done' : ''}">
          <div class="stepper-num">${step > i + 1 ? '✓' : i + 1}</div>
          <div class="stepper-label">${label}</div>
        </div>
        ${i < stepLabels.length - 1 ? '<div class="stepper-line"></div>' : ''}`).join('')}
    </div>`;

  let bodyHtml = '';
  let footerHtml = '';

  if (step === 1) {
    if (!wizardState.connectorId) {
      bodyHtml = `
        <h3 style="margin:0 0 16px">Choose connector</h3>
        ${CONNECTORS.map(group => `
          <div class="connector-group">
            <div class="connector-group-label">${escHtml(group.group)}</div>
            <div class="connector-gallery">
              ${group.items.map(c => `
                <button class="connector-tile" data-action="wizard-select-connector" data-connector-id="${escHtml(c.id)}" data-connector-name="${escHtml(c.name)}">
                  <div class="connector-icon" style="background:${c.color}">${escHtml(c.mono)}</div>
                  <div class="connector-tile-name">${escHtml(c.name)}</div>
                  <div class="connector-tile-desc">${escHtml(c.desc)}</div>
                </button>`).join('')}
            </div>
          </div>`).join('')}`;
      footerHtml = `<button class="btn btn-secondary" data-action="modal-close">Cancel</button>`;
    } else {
      const isFileUpload = wizardState.connectorId === 'fileupload';
      bodyHtml = `
        <h3 style="margin:0 0 16px">Authenticate — ${escHtml(wizardState.connectorName)}</h3>
        ${isFileUpload ? `
          <div class="form-group">
            <label for="wizard-file-input">Choose files (PDF, Word, Excel, CSV)</label>
            <input type="file" id="wizard-file-input" class="input" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.csv" data-action="wizard-file-chosen" aria-label="Choose files to upload">
          </div>
          <div id="wizard-file-list" class="file-list"></div>
        ` : `
          <p>Connect your account to <strong>${escHtml(wizardState.connectorName)}</strong> to allow Keystone Crew to index content.</p>
          <div id="wizard-auth-area">
            <button class="btn btn-primary" data-action="wizard-sso-connect">Connect with SSO</button>
          </div>
        `}`;
      footerHtml = `
        <button class="btn btn-secondary" data-action="wizard-back">← Back</button>
        <button class="btn btn-primary" id="wizard-next-1" ${!wizardState.authenticated && !isFileUpload ? 'disabled' : ''} data-action="wizard-next-step">Next →</button>`;
    }
  }

  if (step === 2) {
    bodyHtml = `
      <h3 style="margin:0 0 16px">Choose scope</h3>
      <p class="muted">Select the folders, sites, or schemas to index from <strong>${escHtml(wizardState.connectorName)}</strong>.</p>
      <div class="scope-tree">
        ${SCOPE_ITEMS.map(item => `
          <div class="scope-tree-item">
            <label class="scope-label">
              <input type="checkbox" class="scope-check" data-scope-id="${escHtml(item.id)}" data-scope-label="${escHtml(item.label)}" ${wizardState.scopeId === item.id ? 'checked' : ''} data-action="wizard-scope-toggle" aria-label="${escHtml(item.label)}">
              <strong>${escHtml(item.label)}</strong>
            </label>
            <div class="scope-children">
              ${item.children.map(c => `
                <label class="scope-child-label">
                  <input type="checkbox" data-scope-child="${escHtml(c)}" data-action="wizard-scope-child-toggle" ${wizardState.selectedChildren.includes(c) ? 'checked' : ''} aria-label="${escHtml(c)}">
                  ${escHtml(c)}
                </label>`).join('')}
            </div>
          </div>`).join('')}
      </div>`;
    footerHtml = `
      <button class="btn btn-secondary" data-action="wizard-back">← Back</button>
      <button class="btn btn-primary" data-action="wizard-next-step">Next →</button>`;
  }

  if (step === 3) {
    bodyHtml = `
      <h3 style="margin:0 0 16px">Permissions & classification</h3>
      <div class="form-group">
        <label>Permission mode</label>
        <div class="radio-group">
          <label class="radio-label"><input type="radio" name="perm-mode" value="mirror" checked data-action="wizard-perm-mode" aria-label="Mirror source permissions (recommended)"> Mirror source permissions <strong>(recommended)</strong></label>
          <label class="radio-label"><input type="radio" name="perm-mode" value="groups" data-action="wizard-perm-mode" aria-label="Restrict to groups"> Restrict to groups <span class="muted">(group picker in production)</span></label>
        </div>
      </div>
      <div class="form-group">
        <label for="wizard-cls">Classification</label>
        <select id="wizard-cls" class="select" data-action="wizard-classification" aria-label="Classification">
          ${['Public','Internal','Confidential','PII'].map(c => `<option value="${c}" ${wizardState.classification === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label for="wizard-schedule">Sync schedule</label>
        <select id="wizard-schedule" class="select" data-action="wizard-schedule" aria-label="Sync schedule">
          ${[['realtime','Real-time'],['hourly','Hourly'],['daily','Daily'],['weekly','Weekly']].map(([v,l]) => `<option value="${v}" ${wizardState.schedule === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="checkbox-label disabled" title="Restricted files are always excluded per data governance policy">
          <input type="checkbox" checked disabled aria-label="Exclude sensitivity-labelled Restricted files">
          Exclude sensitivity-labelled "Restricted" files
          <span class="tooltip-trigger" data-tooltip="This setting is enforced by data governance policy and cannot be changed.">ⓘ</span>
        </label>
      </div>`;
    footerHtml = `
      <button class="btn btn-secondary" data-action="wizard-back">← Back</button>
      <button class="btn btn-primary" data-action="wizard-next-step">Review →</button>`;
  }

  if (step === 4) {
    const scopeDisplay = getScopeDisplay();
    const scheduleDisplay = capitalise(wizardState.schedule);
    bodyHtml = `
      <h3 style="margin:0 0 16px">Review & connect</h3>
      <div class="review-summary">
        <div class="review-row"><span>Connector</span><strong>${escHtml(wizardState.connectorName)}</strong></div>
        <div class="review-row"><span>Scope</span><strong>${escHtml(scopeDisplay)}</strong></div>
        <div class="review-row"><span>Permission mode</span><strong>Mirror source permissions</strong></div>
        <div class="review-row"><span>Classification</span><strong>${escHtml(wizardState.classification)}</strong></div>
        <div class="review-row"><span>Sync schedule</span><strong>${escHtml(scheduleDisplay)}</strong></div>
        ${wizardState.files.length ? `<div class="review-row"><span>Files</span><strong>${escHtml(wizardState.files.join(', '))}</strong></div>` : ''}
      </div>
      <p class="muted">On connect, the source will begin indexing. Depending on the size, initial sync may take a few minutes.</p>`;
    footerHtml = `
      <button class="btn btn-secondary" data-action="wizard-back">← Back</button>
      <button class="btn btn-primary" data-action="wizard-finish">Connect source</button>`;
  }

  const { overlay, box } = openModal(`
    <div class="modal-header"><h2>Add source</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
    <div class="modal-body wizard-body">
      ${stepperHtml}
      ${bodyHtml}
    </div>
    <div class="modal-footer">${footerHtml}</div>
  `, { label: 'Add source', wide: true });

  box.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'wizard-select-connector') {
      wizardState.connectorId = btn.dataset.connectorId;
      wizardState.connectorName = btn.dataset.connectorName;
      closeModal();
      renderWizardModal(container, openModal, closeModal);
    }
    if (action === 'wizard-sso-connect') {
      btn.textContent = 'Connecting…';
      btn.disabled = true;
      setTimeout(() => {
        const area = document.getElementById('wizard-auth-area');
        if (area) area.innerHTML = `<div class="auth-success">✓ Connected as svc-keystone-crew</div>`;
        wizardState.authenticated = true;
        const nextBtn = document.getElementById('wizard-next-1');
        if (nextBtn) nextBtn.disabled = false;
      }, 1500);
    }
    if (action === 'wizard-next-step') {
      wizardState.step++;
      closeModal();
      renderWizardModal(container, openModal, closeModal);
    }
    if (action === 'wizard-back') {
      if (wizardState.step === 1 && wizardState.connectorId) {
        wizardState.connectorId = null;
        wizardState.connectorName = null;
        wizardState.authenticated = false;
      } else {
        wizardState.step--;
      }
      closeModal();
      renderWizardModal(container, openModal, closeModal);
    }
    if (action === 'wizard-classification') {
      wizardState.classification = btn.value;
    }
    if (action === 'wizard-schedule') {
      wizardState.schedule = btn.value;
    }
    if (action === 'wizard-scope-toggle') {
      if (btn.checked) {
        wizardState.scopeId = btn.dataset.scopeId;
        wizardState.scopeLabel = btn.dataset.scopeLabel;
        wizardState.selectedChildren = [];
      } else if (wizardState.scopeId === btn.dataset.scopeId) {
        wizardState.scopeId = '';
        wizardState.scopeLabel = '';
      }
    }
    if (action === 'wizard-scope-child-toggle') {
      const child = btn.dataset.scopeChild;
      if (btn.checked) {
        if (!wizardState.selectedChildren.includes(child)) wizardState.selectedChildren.push(child);
      } else {
        wizardState.selectedChildren = wizardState.selectedChildren.filter(c => c !== child);
      }
    }
    if (action === 'wizard-finish') {
      const scopeDisplay = getScopeDisplay();
      const firstScope = wizardState.selectedChildren[0] || (wizardState.scopeLabel ? SCOPE_ITEMS.find(s => s.id === wizardState.scopeId)?.children[0] : null) || 'Finance › Policies';
      const srcName = `${wizardState.connectorName} · ${firstScope}`;
      const srcId = 'src-new-' + Date.now();
      addSource({
        id: srcId,
        name: srcName,
        connector: wizardState.connectorName,
        scope: scopeDisplay,
        docs: 0,
        chunks: 0,
        classification: wizardState.classification,
        owner: 'user-akbar',
        status: 'syncing',
        lastSync: null,
        syncProgress: 0,
        error: null,
      });
      closeModal();
      showToast('Source connected — indexing started', 'success');
      import('./knowledge.js').then(m => {
        const kcContainer = document.getElementById('view-content');
        if (kcContainer && window.location.hash.includes('knowledge')) m.renderKnowledge(kcContainer, '');
        animateNewSourceSync(srcId, container);
      });
    }
  });

  box.addEventListener('change', e => {
    if (e.target.id === 'wizard-file-input') {
      wizardState.files = Array.from(e.target.files).map(f => f.name);
      const fileList = box.querySelector('#wizard-file-list');
      if (fileList) {
        fileList.innerHTML = wizardState.files.map(f => `<div class="file-list-item">${escHtml(f)}</div>`).join('');
      }
      wizardState.authenticated = true;
      const nextBtn = document.getElementById('wizard-next-1');
      if (nextBtn) nextBtn.disabled = false;
    }
    if (e.target.id === 'wizard-cls') wizardState.classification = e.target.value;
    if (e.target.id === 'wizard-schedule') wizardState.schedule = e.target.value;
  });
}

function animateNewSourceSync(srcId, container) {
  let progress = 0;
  const interval = setInterval(() => {
    progress += Math.floor(Math.random() * 15) + 5;
    if (progress >= 100) {
      clearInterval(interval);
      updateSource(srcId, { status: 'healthy', syncProgress: null, lastSync: Date.now(), docs: Math.floor(Math.random() * 500) + 100, chunks: Math.floor(Math.random() * 5000) + 1000 });
      showToast('Initial sync complete', 'success');
    } else {
      updateSource(srcId, { syncProgress: progress });
    }
    if (window.location.hash.includes('knowledge')) {
      import('./knowledge.js').then(m => {
        const c = document.getElementById('view-content');
        if (c) m.renderKnowledge(c, '');
      });
    }
  }, 600);
}
