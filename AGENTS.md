# Project guidance

Build a Traditional Chinese, mobile-friendly credit checklist for NTUT Business Management, four-year daytime cohorts 113 and 114. Cohort means admission year, not study year. Use only the official sources recorded in docs/curriculum-research.md.

- Plain HTML/CSS/ES modules with no runtime dependencies. Host on GitHub Pages. Do not use ChatGPT Sites or hosted storage.
- Checked = passed; unchecked = not taken. Do not add grade tracking, in-progress states, scheduling, accounts or analytics without request.
- Keep the two cohort profiles isolated. Keep source curricula immutable; user edits belong in overrides/custom courses.
- Course identity includes stage. GE placeholders are not credit-bearing course records. Count each actual credit once; preserve fractional credits.
- Apply GE dimension minima, GE excess cap, elective spillover, internship cap and defense exclusions in engine.js, not just UI labels.
- Unsupported special exemptions must remain explicit, never auto-award credits.
- New features or rule fixes need meaningful calculation/validation tests. Run npm run check after changes.
- Escape user strings in HTML and CSV; validate backup imports before mutating state.
- Never commit student backups, authentication material or private records.
- For a browser check run npm start; verify desktop/mobile, toggling, persistence, cohort switching and exports.
- Source changes on a codex/ branch when continuing existing history. Preserve other contributors' changes.
