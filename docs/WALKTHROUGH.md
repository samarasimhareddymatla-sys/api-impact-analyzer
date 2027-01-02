# How a comparison works

## Follow a comparison

1. `Compare.jsx` reads the form with `FormData` when the user submits it. It converts the comma-separated optional paths to an array and sends the two JSON strings, project ID, version labels and any code to `/api/compare`.
2. `api.js` sends JSON to Express. The browser sends the JWT in a session cookie. `auth.js` verifies the signature and retrieves the user.
3. `routes.js` checks the body using Zod and looks up the selected project with both its ID and the current owner. This prevents another account from using a project just by knowing the ID.
4. `comparator.js` walks each object recursively. It collects the observed types in a Map from path to Set. Two different numbers are both numbers. Changing `50000` to the string `"50000"` changes the type.
5. `impactAnalyzer.js` parses the snippet into an abstract syntax tree. For `user.salary.toFixed(2)`, it recognizes `$.salary` as the receiver and `toFixed()` as the operation. It records the line and matches the changed path. It never runs the snippet.
6. The report saves schema paths, types, changes and affected references. `Results.jsx` counts the saved severity labels and displays the findings. The optional Groq call is separate and only happens when requested.

## Design decisions

**Why can HTTP 200 still break a frontend?** The server can successfully answer a request even when a field has changed in a way the client cannot handle.

**Why a Map and a Set?** A Map makes paths easy to look up. Each Set stores distinct observed types, so repeating a number across 100 rows does not create 100 type entries.

**What is the complexity?** Traversal visits each JSON value once, with path length bounded. Suppressing repeated descendant findings can take quadratic time in the number of distinct paths. The app caps each sample at 500 paths. Code matching scans changed paths per reference.

**Why keep AI separate?** The same inputs always produce the same structural report. AI can explain evidence but cannot change severities or decide whether to release.

**How does this differ from specification testing?** It helps when developers have two examples and a code snippet. A formal schema or consumer contract is stronger evidence about what is required.

**How can I reproduce this?** Show the exact numeric-to-string change, the affected call on line 3, the downloaded report and the previous result in History. Then restore the numeric type and run the sample again to verify that finding disappears.
