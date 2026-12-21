import { getState, resetToSeed } from '../store.js';
import { escHtml, showToast } from '../ui.js';

let activeTab = 'workspace';

const TABS = ['workspace', 'members', 'agents-models', 'budgets', 'notifications'];
const TAB_LABELS = { workspace: 'Workspace', members: 'Members', 'agents-models': 'Agents & models', budgets: 'Budgets', notifications: 'Notifications' };

export function renderSettings(container) {
  const state = getState();

  function tabContent() {
    if (activeTab === 'workspace') {
      return `
        <div class="settings-section">
          <h2>Workspace</h2>
          <div class="form-group"><label for="ws-name">Workspace name</label><input id="ws-name" class="input" type="text" value="Northwind · Finance"></div>
          <div class="form-group"><label for="ws-tz">Timezone</label>
            <select id="ws-tz" class="select">
              <option selected>Europe/London (UTC+0)</option>
              <option>America/New_York (UTC-5)</option>
              <option>America/Chicago (UTC-6)</option>
              <option>Asia/Singapore (UTC+8)</option>
            </select>
          </div>
          <button class="btn btn-primary" data-action="settings-save-workspace">Save</button>
        </div>
        <div class="settings-section danger-zone">
          <h2>Danger zone</h2>
          <div class="danger-zone-row">
            <div>
              <strong>Reset demo data</strong>
              <p class="muted">Clears all changes and resets to the original seed data. Cannot be undone.</p>
            </div>
            <button class="btn btn-danger" data-action="settings-reset-data">Reset demo data</button>
          </div>
        </div>`;
    }

    if (activeTab === 'members') {
      return `
        <div class="settings-section">
          <div class="section-header-row">
            <h2>Members</h2>
            <button class="btn btn-primary btn-sm" data-action="settings-invite-member">Invite member</button>
          </div>
          <table class="data-table">
            <thead><tr><th>Name</th><th>Role</th><th>Email</th><th>Actions</th></tr></thead>
            <tbody>
              ${state.people.map(p => `<tr>
                <td>${escHtml(p.name)} ${p.isCurrentUser ? '<span class="chip chip-green">You</span>' : ''}</td>
                <td>${escHtml(p.role)}</td>
                <td class="muted">${escHtml(p.email)}</td>
                <td>${!p.isCurrentUser ? `<button class="btn btn-ghost btn-xs btn-danger" data-action="settings-remove-member" data-member-id="${escHtml(p.id)}">Remove</button>` : '—'}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    }

    if (activeTab === 'agents-models') {
      return `
        <div class="settings-section">
          <h2>Agents & models</h2>
          <p class="muted">Model routing by classification. Confidential and PII content is restricted to approved enterprise AI endpoints.</p>
          <table class="data-table">
            <thead><tr><th>Classification</th><th>Allowed providers</th><th>Notes</th></tr></thead>
            <tbody>
              <tr><td>Public</td><td>Any approved model</td><td class="muted">Azure AI Foundry, AWS Bedrock, or other approved</td></tr>
              <tr><td>Internal</td><td>Any approved model</td><td class="muted">Same as Public; standard audit logging</td></tr>
              <tr><td>Confidential</td><td><strong>Azure AI Foundry · AWS Bedrock only</strong></td><td class="muted">No third-party models; all calls logged</td></tr>
              <tr><td>PII</td><td><strong>Azure AI Foundry · AWS Bedrock only</strong></td><td class="muted">Anonymised before model call; DPA required</td></tr>
            </tbody>
          </table>
        </div>`;
    }

    if (activeTab === 'budgets') {
      return `
        <div class="settings-section">
          <h2>Budgets</h2>
          <p class="muted">Set weekly AI spend budgets per agent. Agents pause automatically when the budget is reached.</p>
          ${state.agents.map(ag => {
            const pct = ag.budget > 0 ? Math.min(100, Math.round((ag.weeklySpend / ag.budget) * 100)) : 0;
            return `
              <div class="budget-row">
                <div class="budget-row-label">
                  <div class="avatar avatar-sm avatar-agent">${escHtml(ag.avatar)}<span class="ai-badge">AI</span></div>
                  ${escHtml(ag.name)}
                </div>
                <div class="budget-row-controls">
                  <input type="range" min="0" max="200" value="${ag.budget}" class="budget-slider" data-action="settings-budget-change" data-agent-id="${escHtml(ag.id)}" aria-label="${escHtml(ag.name)} budget">
                  <span class="budget-val" id="budget-val-${escHtml(ag.id)}">$${ag.budget}</span>
                  <span class="muted">(spent $${ag.weeklySpend})</span>
                </div>
              </div>`;
          }).join('')}
          <button class="btn btn-primary" style="margin-top:16px" data-action="settings-save-budgets">Save budgets</button>
        </div>`;
    }

    if (activeTab === 'notifications') {
      return `
        <div class="settings-section">
          <h2>Notifications</h2>
          ${[
            { id: 'notif-teams', label: 'Microsoft Teams', desc: 'Send notifications to your Teams channel' },
            { id: 'notif-email', label: 'Email', desc: 'Send digest emails for important events' },
            { id: 'notif-inapp', label: 'In-app notifications', desc: 'Show inbox events in Keystone Crew', checked: true },
            { id: 'notif-reviews', label: 'Review requests', desc: 'Notify when an item needs your review', checked: true },
            { id: 'notif-blockers', label: 'Blockers', desc: 'Notify when an agent raises a blocker', checked: true },
            { id: 'notif-done', label: 'Item completed', desc: 'Notify when a work item is marked Done' },
          ].map(n => `
            <div class="notif-row">
              <div>
                <div class="notif-label">${escHtml(n.label)}</div>
                <div class="notif-desc muted">${escHtml(n.desc)}</div>
              </div>
              <label class="toggle" aria-label="${escHtml(n.label)}">
                <input type="checkbox" ${n.checked ? 'checked' : ''} data-action="settings-notif-toggle" data-notif-id="${escHtml(n.id)}">
                <span class="toggle-track"></span>
              </label>
            </div>`).join('')}
          <button class="btn btn-primary" style="margin-top:16px" data-action="settings-save-notifications">Save</button>
        </div>`;
    }

    return '';
  }

  container.innerHTML = `
    <div class="view-header"><h1>Settings</h1></div>
    <div class="settings-layout">
      <nav class="settings-tabs">
        ${TABS.map(t => `<button class="settings-tab-btn ${activeTab === t ? 'active' : ''}" data-action="settings-tab" data-tab="${t}">${escHtml(TAB_LABELS[t])}</button>`).join('')}
      </nav>
      <div class="settings-content">
        ${tabContent()}
      </div>
    </div>`;
}

export function handleSettingsAction(action, el) {
  const container = document.getElementById('view-content');

  if (action === 'settings-tab') {
    activeTab = el.dataset.tab;
    renderSettings(container);
    return true;
  }

  if (action === 'settings-save-workspace') {
    showToast('Workspace settings saved', 'success');
    return true;
  }

  if (action === 'settings-reset-data') {
    const { openModal, closeModal } = window.__kcUI;
    openModal(`
      <div class="modal-header"><h2>Reset demo data</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body"><p>This will discard all your changes and restore the original seed data. Are you sure?</p></div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-danger" id="reset-confirm">Reset data</button>
      </div>`, { label: 'Reset demo data' });
    document.getElementById('reset-confirm').addEventListener('click', () => {
      resetToSeed();
      closeModal();
      showToast('Demo data reset to seed', 'success');
      window.location.hash = '#/board';
    });
    return true;
  }

  if (action === 'settings-invite-member') {
    const { openModal, closeModal } = window.__kcUI;
    openModal(`
      <div class="modal-header"><h2>Invite member</h2><button class="modal-close" data-action="modal-close" aria-label="Close">✕</button></div>
      <div class="modal-body">
        <p class="muted">Member invitations are managed through your firm's identity provider in production. This is a demo environment.</p>
        <div class="form-group"><label for="invite-email">Email address</label><input id="invite-email" class="input" type="email" placeholder="name@northwind.example"></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="modal-close">Cancel</button>
        <button class="btn btn-primary" id="invite-send">Send invite (demo)</button>
      </div>`, { label: 'Invite member' });
    document.getElementById('invite-send').addEventListener('click', () => {
      closeModal();
      showToast('Invite sent — in production this would use SSO', 'info', 5000);
    });
    return true;
  }

  if (action === 'settings-remove-member') {
    showToast('Member management is handled by your firm\'s SSO in production.', 'info', 5000);
    return true;
  }

  if (action === 'settings-budget-change') {
    const agentId = el.dataset.agentId;
    const val = el.value;
    const valEl = document.getElementById(`budget-val-${agentId}`);
    if (valEl) valEl.textContent = '$' + val;
    return true;
  }

  if (action === 'settings-save-budgets') {
    const sliders = document.querySelectorAll('.budget-slider');
    const { updateAgent } = window.__kcStore;
    sliders.forEach(s => { if (s.dataset.agentId) updateAgent(s.dataset.agentId, { budget: parseInt(s.value) }); });
    showToast('Budgets saved', 'success');
    return true;
  }

  if (action === 'settings-notif-toggle') {
    return true;
  }

  if (action === 'settings-save-notifications') {
    showToast('Notification preferences saved', 'success');
    return true;
  }

  return false;
}
