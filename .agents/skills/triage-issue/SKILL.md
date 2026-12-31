---
name: triage-issue
description: Work a GitHub issue for this repo using the local issue-tracker conventions, then implement/fix with appropriate validation.
---

## When to use
Use when the user asks to pick up, investigate, or implement a GitHub issue/bug/feature for `szaranger/isomorphic-react`.

## Read first
- `docs/agents/issue-tracker.md` (source of truth for issue workflow)
- `AGENTS.md` (repo commands/conventions)
- Relevant domain docs for the area (`GLOSSARY.md`, `docs/adr/`, `docs/usage.md`, architecture docs)

## Workflow
1. **Identify the issue**: get the issue number/URL from the user. Read it with `gh issue view <n> --json number,title,body,labels,comments`.
2. **Confirm repo target**: if ambiguous, run `gh repo view --json nameWithOwner` and ensure it is `szaranger/isomorphic-react` (do not file/work against the wrong repo).
3. **Understand scope**: restate the problem, acceptance criteria, and affected areas. Read the code/docs mentioned by the issue.
4. **Implement**: make the smallest correct change. Follow route/package conventions and glossary/ADR constraints.
5. **Validate**: run relevant checks; use `npm run check` for non-trivial changes.
6. **Report back**: summarize what changed, what was validated, and any follow-ups. If asked to comment/close, follow `docs/agents/issue-tracker.md`.

## Guardrails
- Do not close/comment on issues unless the user asked.
- Do not publish packages or push unless explicitly asked.
- If the issue conflicts with an ADR/glossary term, call it out explicitly.
