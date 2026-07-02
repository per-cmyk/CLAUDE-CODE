# Executive OS

This folder is the persistent memory for Per's AI executive assistant. A single chat session has no memory once it ends — this repo is the substrate that lets understanding compound across sessions. Every session should read the relevant files here before acting, and update them with what it learns.

## Structure

- `executive-profile.md` — communication style, decision-making framework, priorities, expertise, objectives. Partly observed from real data, partly still open questions for Per.
- `relationship-intelligence.md` — the professional network: Bullhound team, portfolio founders, LPs/investors, banks, advisors, co-investors. Built from Affinity relationship-strength data, Fathom meetings, and Gmail.
- `operating-priorities.md` — active initiatives, deadlines, open action items, things needing attention.
- `portfolio-overview.md` — snapshot of portfolio companies and current status, built from meeting summaries.

## Sources connected

Affinity (CRM/relationships), Fathom (meeting transcripts/summaries), Gmail, Slack (public + private, with consent given), Google Calendar, Google Drive. PitchBook is connected but not yet authorized.

## Scope & exclusions (standing guardrail)

**Personal and family topics are out of scope entirely** and are not read into, summarized in, or referenced by this knowledge base. This was an explicit instruction from Per. In this first pass that meant excluding, in full:

- Personal tax residency planning (Sweden/Spain/Switzerland, EY personal correspondence, Roman Partners AB)
- Yacht purchase discussions (Pegasus 67, Swan 66 "Ganesh", Etchells GBR 1490, Amel 54, Solaris 64RS, Ikigai)
- GARM sailing team and family members (Cecilia, Christer, Eva, Liv, Moa Roman appear in Affinity/Gmail data with high interaction scores but are excluded as family)

Any future session should keep applying this filter by default. If Per wants a narrower or broader boundary, that supersedes this note — ask him.

## Status of this first pass (2026-07-02)

Built by mining Affinity (relationship strengths), Fathom (last ~50 meetings, mid-June to July 2026), and Gmail (last 30 days, business threads only) — per Per's explicit prioritization. Slack and the Google Drive "Final" folder have not been mined yet. The Executive Profile is the least complete section — it leans on inference from a few weeks of data and needs direct input from Per to be reliable. Treat inferred claims in that file as hypotheses, not facts, until confirmed.

## How to extend this

1. Read the relevant file(s) here first.
2. Pull fresh data from the connected sources (recent meetings, threads, CRM changes).
3. Update the markdown in place — don't just append; reconcile new information with what's already there and flag contradictions to Per rather than silently overwriting.
4. Commit with a message describing what changed and why.
