import { getItem, updateItem, addActivity, getCurrentUser } from '../store.js';
import { escHtml, showToast } from '../ui.js';

// What each ticket built. `fields` = form app, `qa` = chatbot. Field: [label, type, options | placeholder, optional?]
const APPS = {
  'KC-2': { submit: 'Submit claim', fields: [
    ['Employee ID', 'text', 'e.g. NW-10482'], ['Country', 'select', ['United Kingdom', 'Germany', 'France', 'UAE', 'South Africa']],
    ['Expense category', 'select', ['Travel', 'Meals', 'Accommodation', 'Client entertainment', 'Other']], ['Expense date', 'date'],
    ['Amount', 'number', '0.00'], ['Currency', 'select', ['GBP', 'EUR', 'AED', 'ZAR']],
    ['Business purpose', 'textarea', 'Who, what and why'], ['Receipt', 'file', '', true]] },
  'KC-4': { submit: 'Sign off step', fields: [
    ['Entity', 'select', ['Northwind UK', 'Northwind EU', 'Northwind US']], ['Period', 'month'],
    ['Close step', 'select', ['Bank reconciliation', 'Accruals posted', 'Intercompany agreed', 'Fixed assets rolled', 'Trial balance reviewed']],
    ['Owner', 'select', ['Mia L.', 'James T.', 'Priya S.']],
    ['Notes', 'textarea', 'Exceptions or open points', true], ['I confirm this step is complete', 'checkbox']] },
  'KC-11': { submit: 'Submit vendor', fields: [
    ['Legal entity name', 'text', 'As registered'], ['Tax / VAT number', 'text', 'e.g. GB123456789'],
    ['Country of registration', 'select', ['United Kingdom', 'Germany', 'United States', 'India']], ['Vendor category', 'select', ['Software', 'Professional services', 'Facilities', 'Hardware']],
    ['Contact email', 'email', 'accounts@vendor.example'], ['Expected annual spend (USD)', 'number', '0'],
    ['Why do we need this vendor?', 'textarea', 'Short justification'], ['Sanctions check completed', 'checkbox']] },
  'KC-24': { submit: 'Submit metrics', fields: [
    ['Business unit', 'select', ['Advisory', 'Operations', 'Technology', 'Corporate']], ['Reporting year', 'select', ['FY27', 'FY26']],
    ['Electricity used (kWh)', 'number', '0'], ['Business travel (km)', 'number', '0'],
    ['Women in leadership (%)', 'number', '0'], ['Volunteering hours', 'number', '0'],
    ['Evidence and assumptions', 'textarea', 'How the figures were measured'], ['Figures reviewed by unit head', 'checkbox']] },

  'KC-1': { qa: [
    ['How is each region tracking against plan?', 'AMER and LATAM are furthest behind plan for FY27 year to date.', [['Region', 'Actual', 'Plan'], ['EMEA', '$78M', '$85M'], ['APAC', '$92M', '$88M'], ['AMER', '$65M', '$80M'], ['LATAM', '$45M', '$50M']]],
    ['Which region is ahead of plan?', 'APAC only: $92M against a plan of $88M, up 4.5%.']] },
  'KC-3': { qa: [
    ['Which contracts renew in the next 90 days?', 'Three contracts are due for renewal.', [['Vendor', 'Renews in', 'Value'], ['Contoso Cloud', '21 days', '$420K'], ['Fabrikam Facilities', '48 days', '$135K'], ['Litware Print', '83 days', '$28K']]],
    ['Which renewal is most urgent?', 'Contoso Cloud: 21 days left, $420K a year, 30-day notice period already passed.']] },
  'KC-5': { qa: [
    ['Show AP ageing by bucket', 'Open payables by ageing bucket, from Snowflake.', [['Bucket', 'Open', 'Invoices'], ['Current', '$4.2M', '312'], ['1–30 days', '$1.1M', '96'], ['31–60 days', '$380K', '41'], ['61–90 days', '$145K', '17'], ['90+ days', '$62K', '9']]],
    ['What needs CFO escalation?', 'The 90+ days bucket: 9 invoices totalling $62K. Policy sends these to the CFO.']] },
  'KC-6': { qa: [
    ['Summarise Q3 against plan', 'Net revenue closed Q3 at 97% of plan. A slower AMER quarter drove the gap, partly offset by APAC. Q4 pipeline covers the shortfall.'],
    ['What are the main risks to call out?', 'Two: AMER deal slippage into Q4, and FX exposure on EUR contracts.']] },
  'KC-7': { qa: [
    ['Show headcount by department', 'Aggregated headcount. Individual records are never shown.', [['Department', 'Headcount', 'vs last week'], ['Advisory', '412', '+3'], ['Operations', '186', '0'], ['Technology', '148', '+2'], ['Finance', '64', '−1']]],
    ['Which department grew most?', 'Advisory, up 3 this week to 412.']] },
  'KC-8': { qa: [
    ['What is the 13-week cash forecast?', 'Cash stays above the $10M floor in every period.', [['Period', 'Closing cash'], ['Week 4', '$18.4M'], ['Week 8', '$14.9M'], ['Week 13', '$16.2M']]],
    ['When is cash lowest?', 'Week 8, at $14.9M, after the quarterly tax payment.']] },
  'KC-9': { qa: [
    ['Show open risks by business unit', 'Open compliance risks from the risk register, by severity.', [['Business unit', 'High', 'Medium', 'Low'], ['Advisory', '4', '7', '5'], ['Operations', '2', '9', '6'], ['Technology', '3', '4', '8'], ['Corporate', '0', '3', '4']]],
    ['Which risks need escalation?', 'Three score 15 or above, so they go to the Risk Committee: client data retention (20), third-party access reviews (16) and late KYC refresh (15).']] },
  'KC-10': { qa: [
    ['How are savings tracking by category?', 'Savings realised against target, year to date.', [['Category', 'Realised', 'Target'], ['Software', '$610K', '$750K'], ['Travel', '$240K', '$200K'], ['Facilities', '$180K', '$300K']]],
    ['Which category is behind target?', 'Facilities is furthest behind, at 60% of target.']] },
  'KC-12': { qa: [
    ['What is our exposure by currency pair?', 'Net exposure and hedge cover.', [['Pair', 'Exposure', 'Hedged'], ['EUR/USD', '$12.4M', '75%'], ['GBP/USD', '$8.1M', '80%'], ['USD/INR', '$3.6M', '40%']]],
    ['Which pair is least hedged?', 'USD/INR, at 40% cover on $3.6M.']] },
  'KC-13': { qa: [
    ['Show budget vs actual by cost centre', 'Month to date, by cost centre.', [['Cost centre', 'Budget', 'Actual'], ['CC-100 Advisory', '$2.40M', '$2.31M'], ['CC-200 Technology', '$1.10M', '$1.24M'], ['CC-300 Corporate', '$640K', '$622K']]],
    ['Who is over budget?', 'CC-200 Technology, by $140K (12.7%), mostly cloud spend.']] },
  'KC-14': { qa: [
    ['How many assets do we have?', '2,940 unique assets after removing 212 duplicates.', [['Type', 'Count'], ['Laptops', '1,480'], ['Monitors', '1,105'], ['Servers', '355']]],
    ['Which assets have no owner?', '64 laptops have no assigned owner and need follow-up before the audit.']] },
  'KC-15': { qa: [
    ['What changed in draft 2?', 'The headline now leads with the Q3 result, the cost section is shorter, and AMER commentary names the main driver.'],
    ['Is all CFO feedback applied?', 'Yes. All CFO changes on this ticket are applied.']] },
  'KC-16': { qa: [
    ['What is the overall engagement score?', '74 out of 100, up 3 points on last year. Teams under 5 people are hidden to protect anonymity.'],
    ['What are the lowest scoring themes?', 'Lowest themes across all teams.', [['Theme', 'Score'], ['Career growth', '61'], ['Workload', '64'], ['Internal tools', '66']]]] },
  'KC-17': { qa: [
    ['What is liquidity today?', 'Total available liquidity is $41.7M.', [['Source', 'Available'], ['Cash', '$16.7M'], ['Undrawn facility', '$25.0M']]],
    ['Are we within covenant?', 'Yes. Liquidity is $41.7M against a covenant minimum of $20M.']] },
  'KC-18': { qa: [
    ['Which tickets are close to breaching SLA?', 'Three tickets breach within 4 hours.', [['Ticket', 'Priority', 'Time left'], ['INC-4471', 'P1', '35m'], ['INC-4468', 'P2', '1h 50m'], ['INC-4459', 'P2', '3h 20m']]],
    ['Which category breaches most?', 'Access requests: 11 of the 19 breaches this month.']] },
  'KC-19': { qa: [
    ['Which intercompany balances do not match?', 'Two entity pairs are outside tolerance.', [['Pair', 'Difference'], ['UK ↔ EU', '$18,240'], ['US ↔ UK', '$4,905']]],
    ['What caused the differences?', 'UK ↔ EU is a timing difference on one invoice. US ↔ UK is still unexplained.']] },
  'KC-20': { qa: [
    ['Show the pipeline by stage', 'Open pipeline by stage.', [['Stage', 'Deals', 'Value'], ['Qualify', '48', '$9.2M'], ['Propose', '27', '$7.8M'], ['Negotiate', '11', '$4.1M']]],
    ['What is our win rate?', '31% over the last 90 days, up from 28%. Average cycle is 64 days.']] },
  'KC-21': { qa: [
    ['Which datasets are failing checks?', 'Two of 14 Finance datasets are failing.', [['Dataset', 'Check', 'Result'], ['fact_revenue', 'Freshness', '7h late'], ['dim_cost_centre', 'Null rate', '2.4%']]],
    ['Are all datasets fresh?', '13 of 14 meet the freshness SLA. fact_revenue is 7 hours late.']] },
  'KC-22': { qa: [
    ['What share of spend is with diverse suppliers?', '18% of addressable spend.', [['Certification', 'Suppliers', 'Spend'], ['Women-owned', '34', '$2.1M'], ['Minority-owned', '22', '$1.6M'], ['Small business', '61', '$1.9M']]],
    ['Which region is lowest?', 'APAC, at 11% of addressable spend.']] },
  'KC-23': { qa: [
    ['What is our working capital position?', 'Current position.', [['Metric', 'Today', 'Target'], ['DSO', '52 days', '45 days'], ['DPO', '38 days', '42 days']]],
    ['What if DSO drops by 5 days?', 'It releases about $6.8M in cash, assuming flat revenue and a 365-day year.']] },
};

const GENERIC_FORM = { submit: 'Submit', fields: [
  ['Your name', 'text', 'Full name'], ['Department', 'select', ['Finance', 'Operations', 'HR', 'Technology']],
  ['Date', 'date'], ['Details', 'textarea', 'What should we know?']] };
const GENERIC_CHAT = { qa: [
  ['What can you help with?', 'I answer questions using the knowledge sources attached to this ticket.'],
  ['Where does the data come from?', 'Only from sources connected in Knowledge, with your own access permissions applied.']] };

const chats = new Map(); // itemId -> messages; outside the DOM because renderItem rebuilds the page

function appFor(item) {
  const wantsForm = item.type === 'Form app';
  const app = APPS[item.id];
  if (app && !!app.fields === wantsForm) return app;
  return wantsForm ? GENERIC_FORM : GENERIC_CHAT;
}

// Seeded tickets have a build; new requests get one when the agent pushes a preview.
const isBuilt = item => !!APPS[item.id] || item.previewAttached;
const isLive = item => !!item.published && item.status === 'done';

export function appUrl(item) {
  const slug = item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '') || item.id.toLowerCase();
  return isLive(item)
    ? `https://${slug}.apps.keystone.northwind.internal`
    : `https://${item.id.toLowerCase()}.sandbox.keystone.northwind.internal`;
}

function fieldHtml([label, type, extra, optional]) {
  const req = optional ? '' : 'required';
  const name = escHtml(label);
  if (type === 'checkbox') return `<label class="app-field app-field-wide app-check"><input type="checkbox" ${req}> ${name}</label>`;
  const control = type === 'select'
    ? `<select class="select" ${req}><option value="">Select…</option>${extra.map(o => `<option>${escHtml(o)}</option>`).join('')}</select>`
    : type === 'textarea'
      ? `<textarea class="input" rows="3" placeholder="${escHtml(extra)}" ${req}></textarea>`
      : `<input class="input" type="${type}" placeholder="${escHtml(extra)}" ${type === 'number' ? 'min="0" step="any"' : ''} ${req}>`;
  return `<label class="app-field ${type === 'textarea' || type === 'file' ? 'app-field-wide' : ''}"><span>${name}${optional ? ' <em class="muted">(optional)</em>' : ''}</span>${control}</label>`;
}

function messageHtml(m) {
  if (m.typing) return `<div class="chat-msg chat-bot"><span class="typing-dots" aria-label="Typing"><span>.</span><span>.</span><span>.</span></span></div>`;
  const table = m.table ? `<table class="chat-table"><thead><tr>${m.table[0].map(c => `<th>${escHtml(c)}</th>`).join('')}</tr></thead><tbody>${m.table.slice(1).map(r => `<tr>${r.map(c => `<td>${escHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
  return `<div class="chat-msg ${m.user ? 'chat-user' : 'chat-bot'}">${escHtml(m.text)}${table}</div>`;
}

function chatLogHtml(item) {
  const greeting = { text: `Hi, I'm the assistant for “${item.title}”. Ask me a question or pick one below.` };
  return [greeting, ...(chats.get(item.id) || [])].map(messageHtml).join('');
}

export function appBodyHtml(item) {
  const app = appFor(item);
  const id = escHtml(item.id);
  if (app.fields) {
    return `<form class="app-form" data-preview-form="${id}">
      <h3 class="app-field-wide">${escHtml(item.title)}</h3>
      ${app.fields.map(fieldHtml).join('')}
      <div class="app-field-wide"><button type="submit" class="btn btn-primary">${escHtml(app.submit)}</button></div>
    </form>`;
  }
  return `<div class="app-chat">
    <div class="chat-log" data-chat-log="${id}" role="log" aria-label="Chat">${chatLogHtml(item)}</div>
    <div class="chat-suggestions">${app.qa.map(([q]) => `<button type="button" class="btn btn-secondary btn-sm" data-action="preview-ask" data-item-id="${id}" data-question="${escHtml(q)}">${escHtml(q)}</button>`).join('')}</div>
    <form class="chat-input" data-preview-chat="${id}">
      <input class="input" name="question" placeholder="Ask a question…" aria-label="Ask a question" autocomplete="off" required>
      <button type="submit" class="btn btn-secondary">Send</button>
    </form>
  </div>`;
}

export function previewSectionHtml(item) {
  const id = escHtml(item.id);
  if (!isBuilt(item)) {
    return `<div class="item-section"><div class="section-label">Preview</div><div class="app-pending muted">The app appears here once an agent pushes a build to the sandbox.</div></div>`;
  }
  const live = isLive(item);
  const url = appUrl(item);
  const blocked = !!item.askFirstPending;
  return `
    <div class="item-section">
      <div class="section-label">Preview</div>
      <div class="app-preview">
        <div class="app-bar">
          <span class="chip ${live ? 'chip-green' : 'chip-orange'}">${live ? 'Live' : 'Sandbox'}</span>
          <span class="app-url" title="${escHtml(url)}">${escHtml(url)}</span>
          <button class="btn btn-ghost btn-sm" data-action="preview-copy-url" data-item-id="${id}">Copy URL</button>
          <button class="btn btn-ghost btn-sm" data-action="item-open-preview" data-item-id="${id}">Expand</button>
          ${live ? '' : `<button class="btn btn-primary btn-sm" data-action="preview-publish" data-item-id="${id}" ${blocked ? 'disabled' : ''}>${item.published ? 'Publish update' : 'Publish'}</button>`}
        </div>
        <div class="app-body">${appBodyHtml(item)}</div>
        <div class="app-note muted">${live
          ? `Published to tier ${escHtml(item.publishTier)}. Anyone with access can use it.`
          : blocked ? 'Resolve the pending approval above before publishing.' : 'Running in a sandbox. Only people on this ticket can see it until you publish.'}</div>
      </div>
    </div>`;
}

const words = s => new Set(s.toLowerCase().match(/[a-z0-9]{3,}/g) || []);
const STOP = words('the and are our what which how who show does with for that this from can you');

// ponytail: keyword overlap against canned answers; swap for a model call if this demo ever gets a backend.
export function answerFor(item, question) {
  const asked = [...words(question)].filter(w => !STOP.has(w));
  let best = null, bestScore = 0;
  for (const [q, text, table] of appFor(item).qa || []) {
    const known = words(`${q} ${text} ${(table || []).flat().join(' ')}`);
    const score = (q === question ? 100 : 0) + asked.filter(w => known.has(w)).length;
    if (score > bestScore) { best = { text, table }; bestScore = score; }
  }
  return best || { text: 'I can’t find that in the sources connected to this ticket. Try one of the suggested questions.' };
}

function refreshChat(item) {
  document.querySelectorAll(`[data-chat-log="${CSS.escape(item.id)}"]`).forEach(log => {
    log.innerHTML = chatLogHtml(item);
    log.scrollTop = log.scrollHeight;
  });
}

function ask(item, question) {
  const log = chats.get(item.id) || [];
  chats.set(item.id, log);
  const reply = { typing: true };
  log.push({ user: true, text: question }, reply);
  refreshChat(item);
  setTimeout(() => {
    Object.assign(reply, { typing: false }, answerFor(item, question));
    refreshChat(item);
  }, 700);
}

export function handlePreviewSubmit(form) {
  const chatItem = form.dataset.previewChat && getItem(form.dataset.previewChat);
  if (chatItem) {
    const question = form.elements.question.value.trim();
    if (question) ask(chatItem, question);
    form.reset();
    return true;
  }
  const formItem = form.dataset.previewForm && getItem(form.dataset.previewForm);
  if (formItem) {
    form.reset();
    showToast(isLive(formItem) ? 'Submitted (demo, nothing is stored)' : 'Test submission accepted. Sandbox data is not saved.', 'success');
    return true;
  }
  return false;
}

export function handlePreviewAction(action, el, rerender) {
  const item = el.dataset.itemId ? getItem(el.dataset.itemId) : null;
  if (!item) return false;

  if (action === 'preview-ask') {
    ask(item, el.dataset.question);
    return true;
  }

  if (action === 'preview-copy-url') {
    const copied = navigator.clipboard?.writeText(appUrl(item)) || Promise.reject();
    copied.then(() => showToast('URL copied', 'success'), () => showToast('Could not copy the URL', 'error'));
    return true;
  }

  if (action === 'preview-publish') {
    if (item.askFirstPending) return true;
    el.disabled = true;
    el.textContent = 'Publishing…';
    setTimeout(() => {
      updateItem(item.id, { published: true, status: 'done' });
      addActivity(item.id, { id: `pub-${Date.now()}`, type: 'status-change', actorId: getCurrentUser()?.id, timestamp: Date.now(), text: `Published from sandbox to \`${appUrl(item)}\` and moved to Done` });
      showToast(`${item.key} is live`, 'success');
      if (window.location.hash === `#/item/${item.id}`) rerender();
    }, 1200);
    return true;
  }

  return false;
}
