# Scoring

Suitability applies the nine weights in SPECIFICATION.md. Equivalent labels activate their rule only once. Normalize the raw sum against the sum of positive configured weights, round to an integer and clamp to 0–100. Blocking applies even with positive labels. Every rule returns applied, absent, or missing evidence. A missing description is not an adverse finding.

Default heuristics: a clear description has 60 characters after stripping HTML template comments; at most three comments count as limited discussion and 25 indicate complexity. These are approximate signals, not guarantees. A recent update is within 30 days. Structured evidence looks for reproduction or acceptance criteria headings with following content. Thresholds and weights are configurable.

Difficulty separates explicit repository labels from derived classification. Conflicting explicit labels yield unknown. Complexity can override informal beginner labels; blocking or complexity prevents an explicit beginner label from producing a beginner recommendation. A narrow task requires structured evidence when no beginner label exists. No evidence yields unknown. Low, medium, and high confidence describe evidence strength, not probabilities.

Fit uses 40% suitability, 30% exact normalized language match, 20% exact normalized topic or label interest match, and 10% linear freshness over the configured freshness window. An absent preference dimension contributes zero; absent or empty preferences suppress fit entirely. Ranking uses fit when available, then suitability, most recently updated, then ascending issue ID. Inputs include an explicit reference time for cross-interface parity.

The parity regression calls the CLI ranking entry point and the web adapter with the same normalized issues, reference time, preferences and non-default configuration, and compares all returned evidence and scores.
