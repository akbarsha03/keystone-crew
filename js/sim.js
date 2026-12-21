import { getState, updateItem, addActivity, addInboxEvent, addRun, updateRun, emit } from './store.js';

let runCounter = 100;

const agentStepSets = [
  ['Reading item description and requirements', 'Searching Knowledge for relevant context', 'Identifying data sources from connected sources'],
  ['Used skill **Build Cube dashboard** v1.4 — loading metric schema', 'Bound `cube.query_metric` → `revenue_net` from Cube semantic layer', 'Configured chart layout and drill-down'],
  ['Generated initial layout draft via `keystone-builder.generate_layout`', 'Applied colour scheme and formatting', 'Opened preview v1 via `keystone-builder.push_preview`'],
  ['Attached preview to item', 'Updated checklist items', 'Moving to In review — ready for human approval'],
];

const TYPE_AGENT_MAP = {
  'Dashboard': 'agent-builder',
  'Report': 'agent-builder',
  'Pipeline': 'agent-pipeline',
  'Form app': 'agent-builder',
  'Question': 'agent-docs',
};

export function autoAssignAgent(item, agents) {
  const preferred = TYPE_AGENT_MAP[item.type];
  if (preferred) {
    const a = agents.find(ag => ag.id === preferred && !ag.paused);
    if (a) return a;
  }
  return agents.find(a => a.status === 'idle' && !a.paused) || agents.find(a => !a.paused) || agents[0];
}

export function runAgentSim(itemId, onStep) {
  const state = getState();
  const item = state.items.find(i => i.id === itemId);
  if (!item) return;

  const agents = state.agents.filter(a => !a.paused);
  const agent = agents.find(a => a.id === item.assigneeId) || autoAssignAgent(item, agents) || agents[0];
  if (!agent) return;

  const runId = `run-sim-${++runCounter}`;
  const started = Date.now();

  const autoDesc = !item.description?.trim()
    ? `Agent summary: This ${item.type.toLowerCase()} item has been analysed against the connected knowledge sources. The recommended approach is to source data from the available Databricks and Snowflake connections, following the metric definitions in Knowledge.`
    : item.description;

  const autoChecklist = item.checklist?.length
    ? item.checklist
    : [
        { id: `ac-${runCounter}-1`, text: 'Verify data source connections', done: false },
        { id: `ac-${runCounter}-2`, text: 'Generate initial output', done: false },
        { id: `ac-${runCounter}-3`, text: 'Human review and approval', done: false },
      ];

  const ksToAttach = item.knowledgeSources?.length
    ? item.knowledgeSources
    : state.knowledgeSources.filter(s => s.status === 'healthy').slice(0, 2).map(s => s.id);

  updateItem(itemId, {
    description: autoDesc,
    checklist: autoChecklist,
    knowledgeSources: ksToAttach,
    assigneeId: item.assigneeId || agent.id,
  });

  addRun({
    id: runId,
    agentId: agent.id,
    itemId,
    started,
    duration: null,
    tokens: 0,
    cost: 0,
    status: 'running',
    steps: [],
  });

  updateItem(itemId, { status: 'in-progress' });
  addActivity(itemId, {
    id: `sim-act-${runCounter}-0`,
    type: 'status-change',
    actorId: agent.id,
    timestamp: Date.now(),
    text: 'Moved to In progress — agent picked up work',
  });
  if (onStep) onStep('status', 'in-progress');
  emit('item-updated', { id: itemId });

  let stepIndex = 0;
  function doStep() {
    if (stepIndex >= agentStepSets.length) {
      const dur = Math.round((Date.now() - started) / 1000);
      const toks = 2400 + Math.floor(Math.random() * 3000);
      updateRun(runId, {
        status: 'completed',
        duration: dur,
        tokens: toks,
        cost: parseFloat((toks * 0.000003).toFixed(4)),
      });
      updateItem(itemId, { status: 'in-review', previewAttached: true });
      addActivity(itemId, {
        id: `sim-act-${runCounter}-done`,
        type: 'status-change',
        actorId: agent.id,
        timestamp: Date.now(),
        text: 'Moved to In review — preview attached, awaiting approval',
      });

      addInboxEvent({
        id: `ev-sim-${runCounter}`,
        type: 'review-requested',
        read: false,
        timestamp: Date.now(),
        actorId: agent.id,
        itemId,
        message: `Review requested: "${item.title}" is ready for your review. Used skill Build Cube dashboard v1.4 · called cube.query_metric and keystone-builder.push_preview.`,
      });

      if (onStep) onStep('done', 'in-review');
      emit('item-updated', { id: itemId });
      return;
    }

    const steps = agentStepSets[stepIndex];
    const stepText = steps[0];
    addActivity(itemId, {
      id: `sim-act-${runCounter}-${stepIndex}`,
      type: 'agent-step',
      actorId: agent.id,
      timestamp: Date.now(),
      text: stepText,
      steps,
    });

    const run = getState().runs.find(r => r.id === runId);
    if (run) {
      run.steps.push({ tool: `step_${stepIndex}`, args: stepText, result: 'ok', ts: Math.round((Date.now() - started) / 1000) });
    }

    if (onStep) onStep('step', stepText);
    emit('item-updated', { id: itemId });
    stepIndex++;
    setTimeout(doStep, 2000);
  }

  setTimeout(doStep, 1500);
  return runId;
}

export function simulateAgentReply(itemId, questionText, onReply) {
  const state = getState();
  const item = state.items.find(i => i.id === itemId);
  if (!item) return;
  const agent = state.agents.find(a => a.id === item.assigneeId) || state.agents[0];

  setTimeout(() => {
    const replies = [
      `I've looked into this. Based on the metric definitions in Knowledge, the recommended approach is to use the Databricks Unity Catalog as the source of truth for revenue metrics, with Snowflake for AP and working capital. I'll proceed with that unless you'd like a different approach.`,
      `Thanks for the question. I found relevant guidance in the **Agent Guidelines** page. I'll follow the prescribed approach and post an update once I've applied the change.`,
      `Understood. I'll check the **Metric Definitions** page and the **Data Dictionary** to confirm the correct field mapping before proceeding. I'll update the item once confirmed.`,
      `Good question. Looking at the Data Governance Charter, the classification for this output should be **Confidential** given the PII adjacent fields. I've updated the classification on the item accordingly.`,
    ];
    const reply = replies[Math.floor(Math.random() * replies.length)];
    addActivity(itemId, {
      id: `ask-reply-${Date.now()}`,
      type: 'agent-step',
      actorId: agent.id,
      timestamp: Date.now(),
      text: reply,
      steps: ['Reviewed question', 'Checked Knowledge pages', 'Formulated response'],
    });
    if (onReply) onReply(reply);
    emit('item-updated', { id: itemId });
  }, 2500);
}

export function simulateRequestChanges(itemId, reason, onDone) {
  const state = getState();
  const item = state.items.find(i => i.id === itemId);
  if (!item) return;
  const agent = state.agents.find(a => a.id === item.assigneeId) || state.agents[0];

  updateItem(itemId, { status: 'in-progress' });
  addActivity(itemId, {
    id: `chg-req-${Date.now()}`,
    type: 'status-change',
    actorId: 'user-akbar',
    timestamp: Date.now(),
    text: `Requested changes: "${reason}"`,
  });

  setTimeout(() => {
    addActivity(itemId, {
      id: `chg-ack-${Date.now()}`,
      type: 'agent-step',
      actorId: agent.id,
      timestamp: Date.now(),
      text: `Acknowledged changes request. I'll address the feedback and resubmit for review.`,
      steps: ['Read change request', 'Prioritised items to fix', 'Starting revision'],
    });
    if (onDone) onDone();
    emit('item-updated', { id: itemId });
  }, 2000);
}
