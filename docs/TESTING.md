# Verification record

## Checks completed

| Check | Result |
| --- | --- |
| Clean installation and build | `npm ci` and `npm run build` passed from the repository root with Node.js 24.24 and npm 11.21. |
| Vitest and Supertest with temporary storage | 39 of 39 passed. |
| Same tests with local MongoDB 7.0.24 | 39 of 39 passed. |
| Windows development workflow | The developer confirmed sign-in, saved history, sample comparison and a Groq explanation with the configured Atlas database. |
| Chromium and the built application | Registration, comparison, download and history passed. Restoring a numeric salary reduced the findings from nine to eight and the affected references from five to four. |
| Persistence with local MongoDB | The saved report and explanation were available after restarting Node and reopening History. |
| Python integration | A local simulated Groq response passed through the Python SDK and appeared in the report. The automated tests do not require a live model or an API key. |

## Run the tests

From the repository root after `npm ci`, run `npm test`. The default uses temporary storage. The test file is [backend/tests/app.test.js](../backend/tests/app.test.js).

For a separate MongoDB check, first start an isolated local test instance at `127.0.0.1:27028`. Then run the following in PowerShell.

```powershell
$env:TEST_LOCAL_MONGO = "yes"
try {
    npm test
} finally {
    Remove-Item Env:TEST_LOCAL_MONGO
}
```

The tests create a database with a random name beginning with `impact_test_` and remove that database at the end. The integration test uses the local address above. It does not use your Atlas URI.

## Manual checks

| Action | Expected result |
| --- | --- |
| Open the employee sample and compare it | 6 High, 0 Review, 3 Low and 5 frontend references. |
| Reopen the sample and make the updated salary numeric | The line 3 warning disappears. There are 8 changes and 4 references. |
| Compare `{"a":1}` with `{"a":2}` | Unchanged. |
| Compare `{"a":1}` with `{}` and mark `$.a` optional | Removed, Review. |
| Compare `[{"price":100}]` with `[null,{"price":"100"}]` | Review for `$[]` and High for `$[].price`. |
| Submit a JSON sample with a trailing comma | Validation message. No new report is saved. |
| Enter invalid JSX | A syntax message includes a line number when available. |
| Download the report | The file includes schemas and findings without the raw responses or code. |
| Sign in with a second account | The first account's projects and reports are unavailable. |
| Run without Groq | Comparison, history and download still work. |
