# Project Continuity Rules

These rules keep the project coherent across Codex tasks without carrying the full conversation history.

## Start of Every Task

Before proposing or changing project work:

1. Read `PROJECT.md` for durable context, scope, decisions, and quality rules.
2. Read `PROGRESS.md` for the current handoff, active work, risks, and next steps.
3. Check `git status --short` before editing.
4. Read files under `docs/progress/` only when historical detail is needed.

If either root context file is missing or stale, state that before relying on it.

## During Work

- Treat `PROJECT.md` as durable context, not a daily log.
- Treat `PROGRESS.md` as a concise, replaceable snapshot of current reality.
- Do not mark machine-extracted or partially checked content as verified.
- Preserve user changes and do not overwrite unrelated work.

## End of a Meaningful Work Session

When work materially changes implementation, decisions, verification, or next steps:

1. Update `PROGRESS.md` so a new task can continue without conversation history.
2. Append or create `docs/progress/YYYY-MM-DD.md` with decisions, completed work, verification, blockers, and handoff.
3. Update `PROJECT.md` only when durable scope, architecture, product rules, or confirmed decisions change.
4. Record the real Git state; never describe uncommitted work as committed.

Keep `PROGRESS.md` short enough to read at task start. Move historical detail into the dated log instead of letting the snapshot grow indefinitely.
