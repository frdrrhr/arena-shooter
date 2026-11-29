# Issue tracker: local Markdown

Publish each feature's spec at `.scratch/<feature>/spec.md`. Create one ticket per file at `.scratch/<feature>/issues/NN-<slug>.md`, numbering from `01`. Create directories as needed. Fetch a ticket by path, or by number within its feature.

Keep `Status:` near the top of each implementation ticket; use the values in [Triage labels](triage-labels.md). Append discussion under `## Comments`.

## Wayfinding

Keep Notes, Decisions-so-far, and Fog in `.scratch/<effort>/map.md`. Use the same numbered ticket layout for child questions. Record the question in the body and its `Type:` as `research`, `prototype`, `grilling`, or `task`.

List dependencies near the top as `Blocked by: NN, NN`. Pick the lowest-numbered open, unclaimed ticket whose dependencies are all resolved. Save `Status: claimed` before starting. On completion, append the answer under `## Answer`, set `Status: resolved`, and add a summary and ticket link to Decisions-so-far in the map.
