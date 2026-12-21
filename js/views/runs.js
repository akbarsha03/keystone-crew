import { getState, addRun, updateRun } from '../store.js';
import { escHtml, formatRelative, showToast } from '../ui.js';

let runFilter = '';

export function renderRuns(container) {
  const state = getState();
  let runs = state.runs;
  if (runFilter) runs = runs.filter(r => r.agentId.includes(runFilter) || r.itemId.includes(runFilter) || r.status.includes(runFilter));

  container.innerHTML = `
    <div class="view-header">
      <h1>Runs</h1>
      <div class="view-actions">
        <input class="search-input" type="search" placeholder="Filter runs…" value="${escHtml(runFilter)}" data-action="runs-filter" aria-label="Filter runs">
      </div>
    </div>
    <div class="card">
      <table class="data-table">
        <thead>
          <tr><th>Run ID</th><th>Agent</th><th>Item</th><th>Started</th><th>Duration</th><th>Tokens</th><th>Cost</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          ${runs.map(r => {
            const agent = state.agents.find(a => a.id === r.agentId);
            return `<tr>
              <td><button class="link" data-action="runs-open-drawer" data-run-id="${escHtml(r.id)}">${escHtml(r.id)}</button></td>
              <td>${agent ? escHtml(agent.name) : escHtml(r.agentId)}</td>
              <td><a href="#/item/${r.itemId}" class="link">${escHtml(r.itemId)}</a></td>
              <td>${formatRelative(r.started)}</td>
              <td>${r.duration ? r.duration + 's' : r.status === 'running' ? '…' : '—'}</td>
              <td>${r.tokens.toLocaleString()}</td>
              <td>$${r.cost.toFixed(4)}</td>
              <td><span class="run-status run-${r.status}">${escHtml(r.status)}</span></td>
              <td><button class="btn btn-ghost btn-xs" data-action="run-rerun" data-run-id="${escHtml(r.id)}">Re-run</button></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

export function handleRunsAction(action, el) {
  const container = document.getElementById('view-content');
  const state = getState();

  if (action === 'runs-filter') {
    runFilter = el.value;
    renderRuns(container);
    return true;
  }

  if (action === 'runs-open-drawer') {
    const runId = el.dataset.runId;
    const run = state.runs.find(r => r.id === runId);
    if (!run) return true;
    const agent = state.agents.find(a => a.id === run.agentId);
    const { openDrawer } = window.__kcUI;
    const { drawer } = openDrawer(`
      <div class="drawer-header">
        <h2>${escHtml(run.id)}</h2>
        <button class="drawer-close" data-action="drawer-close" aria-label="Close">✕</button>
      </div>
      <div class="drawer-body">
        <div class="meta-group"><div class="meta-label">Agent</div>${agent ? escHtml(agent.name) : escHtml(run.agentId)}</div>
        <div class="meta-group"><div class="meta-label">Item</div><a href="#/item/${run.itemId}" class="link">${escHtml(run.itemId)}</a></div>
        <div class="meta-group"><div class="meta-label">Status</div><span class="run-status run-${run.status}">${escHtml(run.status)}</span></div>
        <div class="meta-group"><div class="meta-label">Started</div>${formatRelative(run.started)}</div>
        <div class="meta-group"><div class="meta-label">Duration</div>${run.duration ? run.duration + 's' : '—'}</div>
        <div class="meta-group"><div class="meta-label">Tokens</div>${run.tokens.toLocaleString()}</div>
        <div class="meta-group"><div class="meta-label">Cost</div>$${run.cost.toFixed(4)}</div>
        <div class="section-label" style="margin-top:16px">Step log</div>
        <div class="run-step-log">
          ${(run.steps || []).map(s => `
            <div class="run-step">
              <span class="run-step-ts">+${s.ts}s</span>
              <span class="run-step-tool">${escHtml(s.tool)}</span>
              <span class="run-step-args">${escHtml(s.args)}</span>
              <span class="run-step-result ${s.result?.includes('error') ? 'error' : ''}">${escHtml(s.result)}</span>
            </div>`).join('') || '<p class="muted">No steps recorded.</p>'}
        </div>
        <div style="margin-top:16px">
          <button class="btn btn-primary" data-action="run-rerun" data-run-id="${escHtml(run.id)}">Re-run</button>
        </div>
      </div>`, { label: `Run ${run.id}` });
    return true;
  }

  if (action === 'run-rerun') {
    const runId = el.dataset.runId;
    const run = state.runs.find(r => r.id === runId);
    if (!run) return true;
    const newId = 'run-rerun-' + Date.now();
    const started = Date.now();
    addRun({ ...run, id: newId, started, status: 'running', duration: null, tokens: 0, cost: 0 });
    renderRuns(container);
    showToast(`Re-run ${newId} started`, 'info');
    setTimeout(() => {
      const dur = run.duration || 60;
      const toks = 1500 + Math.floor(Math.random() * 2000);
      updateRun(newId, { status: 'completed', duration: dur, tokens: toks, cost: parseFloat((toks * 0.000003).toFixed(4)) });
      showToast(`Re-run ${newId} completed`, 'success');
      if (window.location.hash.includes('/runs')) renderRuns(container);
    }, 3000);
    return true;
  }

  if (action === 'drawer-close') {
    const { closeDrawer } = window.__kcUI;
    closeDrawer();
    return true;
  }

  return false;
}
