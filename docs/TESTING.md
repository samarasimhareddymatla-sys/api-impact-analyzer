# Verification record

The package was tested in a Linux workspace using Node 24.24, npm 11.21 and Chromium. It has not been run on the recipient's Windows laptop.

| Check | Observed result |
| --- | --- |
| Clean installation from root lockfile | npm ci passed |
| Production frontend bundle | npm run build passed |
| Vitest and Supertest, temporary adapter | 27 of 27 passed |
| Same suite on local MongoDB 7.0.24 | 27 of 27 passed |
| Development browser workflow | Passed with Vite and temporary storage |
| Built app browser workflow | Passed with local MongoDB |
| Python bridge | Node invoked Python with the Groq SDK and a simulated local HTTP response. The explanation appeared. No live API request was made. |
| Browser viewport at 375 pixels | Results page had no document-level horizontal overflow. Wide tables scroll inside their containers. |

The browser workflow covered registration, sample loading, comparison, JSON download and parsing, history, refresh, sign-out, sign-in and project creation. Live Atlas connectivity and live Groq model output remain to be checked after configuration.

## Reproduce

Run npm test at the repository root. The default suite uses empty, temporary storage. The optional integration suite requires a local test MongoDB listening on 127.0.0.1 port 27028. It selects a random database with the impact_test_ prefix and drops only that generated database at the end. Never point a test at production data.

```powershell
$env:TEST_LOCAL_MONGO = "yes"
npm test
Remove-Item Env:TEST_LOCAL_MONGO
```

## Manual acceptance checks

| Action | Expected |
| --- | --- |
| Compare the employee samples | Nine field changes and five references |
| Change only a number's value | Unchanged structure |
| Remove an optional field | Review |
| Paste a JSON response containing a trailing comma | Validation message and no saved report |
| Replace the code with invalid JSX | Syntax error with line when available |
| Download the result | JSON with field types and findings, without raw payloads |
| Sign into a separate account | Separate projects and history |
| Restart with MongoDB enabled | History remains after sign-in |
| Request an explanation with valid credentials | Plain-text explanation saved alongside the report |
