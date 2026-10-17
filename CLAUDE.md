# graphify — Code Intelligence

This project uses the `graphify` CLI for a code graph (AST-only, no LLM, free). The graph lives in
`graphify-out/graph.json` (gitignored) and is kept fresh by git hooks (`graphify hook install`).

> Graph missing or stale? Run `graphify extract . --code-only` from the project root. Always pass
> `--code-only`: without it, non-code assets go through LLM extraction and cost tokens.

## Always Do

- **Before editing or deleting a function, hook, component or repo method**, run
  `graphify affected "<symbol>" --depth 2` and report the blast radius (direct callers, affected
  features) to the user. Warn before proceeding if it reaches many features or core providers.
- Before committing, check the scope of the change with `git diff --stat` plus `graphify affected`
  on the changed symbols.
- On an unfamiliar area, prefer one bounded `graphify query "<concept>"` over grepping several trees.
  Use `graphify path "A" "B"` to see how two symbols connect.

## Never Do

- Don't trust an empty or thin graphify result. Its matcher is literal-substring, so fall back to
  `grep -rn` to confirm.
- Never rename symbols with blind find-and-replace. Run `affected` first and update every caller.
