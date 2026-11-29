# Installed skills: where they come from

| Skills | Source |
|---|---|
| find-skills | https://github.com/vercel-labs/skills |
| brainstorming, writing-plans, executing-plans, subagent-driven-development, dispatching-parallel-agents, test-driven-development, systematic-debugging, verification-before-completion, requesting-code-review, receiving-code-review, using-git-worktrees, finishing-a-development-branch, writing-skills, using-superpowers, diagnosing-superpowers | https://github.com/obra/superpowers |
| impeccable | https://github.com/pbakaus/impeccable |
| task-observer | https://github.com/rebelytics/one-skill-to-rule-them-all |
| make-plan, do, build, babysit, handoff, learn-codebase, what-the, design-is, pathfinder, standup, mem-search, smart-explore, timeline-report, how-it-works | https://github.com/thedotmack/claude-mem (plugin/skills) |
| absence-audit, audience-translation, color-systems, constraint-evaluation, consumption-discipline, craft-signals, critique-vocabulary, cross-domain-seeing, cross-pollination, daily-routines, decision-tracing, design-critique, design-ranking, design-rationale, detail-observation, field-notes, flow-patterns, hierarchy-principles, learning-by-making, library-architecture, motion-design, principle-tagging, quality-checklist, screenshot-surgery, self-assessment, spatial-rhythm, system-deconstruction, taste-as-strategy, taste-gap, taste-vs-trends, teaching-taste, timing-feedback, tradeoff-assessment, type-as-signal, type-selection, type-systems, version-archaeology, visual-audit, written-critique | https://github.com/Dragoon0x/taste-skills @ bb8bf6b8bb0b56160ca34846158286855c6f091d (MIT) |
| taste-color | https://github.com/madebymustafa/design-taste @ c4a6bff0871eb4b15371b0e7d2751628b0ed4608 (MIT) |
| visual-design-foundations | https://github.com/wshobson/agents @ c96b5f6552dba32e4492307493ee613581430715 (MIT) |
| frontend-design, canvas-design | https://github.com/anthropics/skills @ e4bb5d960d87126ff3b3a8af1a104b7db67560ba (Apache-2.0; canvas fonts SIL OFL) |
| mdaar-brand-guidelines | Adapted from anthropics/skills brand-guidelines (Apache-2.0) with Mdaar colours and fonts from this repository |

Note: mem-search, timeline-report and how-it-works need the claude-mem plugin and its local worker to be installed.

Designers' taste skills were reviewed file by file before install: text-only, no download-and-run commands, no network calls, no secrets. dominikmartn/hue was rejected (its script runs `npx --yes`).
