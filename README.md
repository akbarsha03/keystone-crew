# Keystone Crew

Keystone Crew is the AI-powered work board companion for [Keystone](https://akbarsha03.github.io/keystone/), an internal enterprise AI app builder. Business users file requests — "build a regional revenue dashboard", "add a claims form", "refresh the vendor pipeline" — as work items on a board. AI agents and people are both assignees. Agents pick items up, post step-by-step progress, raise blockers, and hand work back for human review and approval.

A Knowledge area holds the context agents use — documents, data schemas, metric definitions, and policies drawn from many enterprise sources (SharePoint, Confluence, Databricks, Snowflake, and more) with permissions mirrored from the source system. All agent routing respects data classification: Confidential and PII content is handled only on approved enterprise AI endpoints.

## Screens

| Screen | What it does |
|---|---|
| **Inbox** | Feed of events for the current user: review requests, agent questions, blockers, sync failures |
| **Board** | Kanban board with columns Backlog → Done; drag-and-drop cards, filters, list view, quick add |
| **Item detail** | Full item page with inline edit, checklist, activity timeline, agent-step log, and meta panel; working preview of the built app (form or chatbot) on a sandbox URL with one-click Publish; "Ask first" approval banner for MCP tool calls |
| **New request** | Modal to create a work item; a simulated agent run picks it up and carries it to In review |
| **My work** | Items assigned to me and items awaiting my review, with quick status changes |
| **Agents** | Grid of AI agents with status, stats, budget bar, skill/MCP counts; detail page with editable instructions, attached skills, MCP & tool policy overrides, and run history |
| **Knowledge › Sources** | Connected data sources with sync status, source gallery, 4-step connect wizard, real-time sync progress |
| **Knowledge › Pages** | Wiki-style page tree; native editable pages and read-only synced pages |
| **Runs** | Table of all agent runs with step-level log drawer (shows server.tool calls) and re-run |
| **Settings** | Workspace, members, model routing by classification, per-agent budgets, notifications |
| **Skills** | Library of reusable agent skills with filters, version history, file management, eval runner, Import from Git, attach/detach to agents |
| **MCP servers** | Connected MCP servers with per-tool Allow / Ask first / Block policies, activity log, test connection, custom server stepper (Pending security review flow), Approve button |

## Run locally

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/` in your browser.

To serve from a sub-path (matching GitHub Pages), run from the parent directory:

```bash
cd ..
python3 -m http.server 8000
# open http://localhost:8000/keystone-crew/
```

## Notes

This is a fully static demo with simulated data. All data is fictional and represents the fictitious firm "Northwind Advisory". There is no backend, no network calls, no build step, and no npm packages. State is kept in memory and `localStorage` (key `kc-state-v2`). Use **Reset demo data** in Settings or the sidebar footer pill to restore the original seed data.

The ⌘K / Ctrl+K command palette lets you jump to any item, agent, page, or source instantly.
