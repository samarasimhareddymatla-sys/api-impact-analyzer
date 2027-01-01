# Code0 verification log

## Initial workspace check

The Code0 session using GitHub Copilot confirmed that the original Windows folder was accessible, was a Git repository on master and had no commits at that time. It made no file changes. This check preceded the application implementation. It does not verify the finished project.

## Planned verification activities

These prompts are for actual Code0 sessions in the finished project. They are not completed activities. Run them individually. Exclude private configuration from every review. Independent verification means reproducing a result yourself outside the assistant.

### 1. Comparison logic

> Review backend/comparator.js and the synthetic samples. Predict the change counts and explain how array and optional field handling could affect them. Read only. Ignore .env and credentials.

Independent check to perform: run the employee example, then repeat with $.email marked optional. Record the exact severity difference.

### 2. Frontend impact

> Review backend/impactAnalyzer.js against the example JSX. Which lines are affected? Explain why dynamic keys can be missed. Do not change files or inspect secrets.

Independent check to perform: switch the response variable from user to employee without changing the snippet. Compare the reference count.

### 3. API validation and testing

> Read backend/tests/app.test.js and identify gaps in input validation tests. Explain one test covering incorrect JSON. Do not modify files or access credentials.

Independent check to perform: run npm test, then try a trailing comma in the comparison form and verify no new report appears.

### 4. Optional service failure

> Trace what the app does if Groq is disabled or Python is unavailable. Review source only, skip all .env files. Suggest an error handling improvement and explain the tradeoff.

Independent check to perform: leave Groq off and verify you can compare, reload and export a report.

## Record for each completed activity

- Date and goal
- Actual prompt and Code0 response summary
- What I tested myself and the observed result
- Decision and outcome, including any change and retest
- Evidence, such as a redacted screenshot or commit

Summarize the completed activities in README.md before submission. Remove uncompleted prompts from the final submission log.
