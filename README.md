# API Impact Analyzer

A MERN developer tool for checking whether an updated API response could break a React client. Compare two JSON samples, optionally paste JavaScript or JSX, then review affected lines. A numeric salary becoming a string can break a call to `toFixed()` even if the response still returns HTTP 200.

![Sample analysis showing nine contract changes and five affected references](docs/results.png)

## Run on Windows

Use Node.js 24 or newer with npm. The app uses npm workspaces with one lockfile at the root. Open the extracted folder containing **both** backend and frontend in VS Code. Stop any earlier servers on ports 5000 and 5173 with Ctrl+C. Run these in the root PowerShell terminal.

```powershell
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The default demo needs no credentials or Python. Use fictional account details. All demo records disappear when the backend process restarts, including after backend code edits. MongoDB and Groq can be enabled independently.

## Two-minute demo

1. Create an account. Select **Open sample** on the dashboard. This creates or reuses the Employee portal project.
2. Inspect the two JSON responses. The frontend snippet reads the result from a variable named `user`.
3. Select **Compare & save**. Expect three removals, three additions, three type changes and five affected references. Line 3 uses `user.salary.toFixed(2)`. A string lacks that number method.
4. Select **Download JSON**. Use **History** to filter by project or status and reopen the report. Log out and sign back in to check data isolation and persistence during this run.
5. Try your own project. Enter an endpoint path such as `/employees/101` with no hostname or query string. The app compares pasted data and never calls that endpoint. Give optional paths like `$.email` and `$.address.city` to flag missing optional fields for review.

[Dashboard](docs/dashboard.png) · [Comparison form](docs/comparison.png) · [Sample inputs](samples/)

## Connect MongoDB later

1. Stop the app. In Atlas, create a database user with read/write access to the project database and allow your current IP. Copy the Node.js connection string. Keep it private.
2. Run the following at the project root. The first command creates a local configuration file only if absent. The second prints a random secret to paste into the file.

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

3. Set `JWT_SECRET` to that output. Set `MONGODB_URI` to your connection string with the password URL-encoded and the database name before any question mark. Example format only:

```dotenv
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@HOST/apiImpactAnalyzer
```

4. Restart with `npm run dev`. Check for **MongoDB connected**. Register a new account in this database. Save a comparison, restart the server and confirm the report remains. Demo rows are never migrated. A failed database connection stops startup to prevent accidental temporary storage.

## Optional Groq explanation

Use Python 3.13. Node loads the key from the backend environment and invokes Python with an argument list. Input travels through standard input. From the root on Windows, run:

```powershell
python -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
```

On macOS or Linux use `python3 -m venv backend/.venv` and `backend/.venv/bin/python -m pip install -r backend/requirements.txt`. For a different interpreter location set `PYTHON_BIN` to its full path.

Set `GROQ_API_KEY` and `GROQ_MODEL` in `backend/.env` using a chat model available in your [Groq console](https://console.groq.com/). Restart and select **Explain changes** on a saved report. A request sends up to 30 differences and 20 reference records, including field names, types, operations and line numbers. Use synthetic inputs. Never paste passwords, tokens, private code or customer data. The response is cached on the report. If the call fails, the deterministic report still works.

## Architecture

React and Vite serve five screens with plain CSS. Vite proxies `/api` to Express on port 5000. In the built application Express also serves React. MongoDB uses three collections through Mongoose. Each project and report belongs to the signed-in user. Deleting a project removes its reports.

| Backend file | Responsibility |
| --- | --- |
| server.js | Starts Express, validates configuration and handles errors |
| db.js | Chooses temporary storage or MongoDB |
| models.js | Defines users, projects and reports |
| auth.js | Validates registration, hashes passwords with bcrypt and checks eight-hour JWT cookies |
| routes.js | Checks ownership, validates input, runs comparisons and manages reports |
| comparator.js | Recursively extracts field types, compares paths and assigns severity |
| impactAnalyzer.js | Parses JavaScript and JSX with Babel and matches property reads to changes |
| groq_ai.py | Generates an optional plain-language explanation |

### Comparison rules

Each path maps to a set of observed types. For example, `$.items[].price` represents prices across the items array. The algorithm ignores key order and ordinary value changes. It reports a changed parent once to avoid counting all descendants as separate failures. High severity covers missing fields and changed types. Optional removals, new nulls and changed empty-array evidence need review. Additions are low severity. The frontend parser visits direct property access, optional chains, literal brackets and numeric array indices without executing code.

### API reference

Send JSON for each write, including an empty object for deletes and logout. Browser requests use the session cookie. Errors use an `error` property.

| Method | Path | Use |
| --- | --- | --- |
| GET | /api/health | Storage mode and AI configuration status |
| POST | /api/auth/register | name, email, password |
| POST | /api/auth/login | email, password |
| POST | /api/auth/logout | Clear the session cookie |
| GET | /api/dashboard | Current name, projects and report summaries |
| GET, POST | /api/projects | List or create with name and description |
| PUT, DELETE | /api/projects/:id | Update name and description or remove |
| POST | /api/compare | Save a comparison, example below |
| GET | /api/reports | List summaries |
| GET, DELETE | /api/reports/:id | Open or delete a report |
| POST | /api/explain | Supply reportId to request an explanation |

```json
{
  "projectId": "REPLACE_WITH_PROJECT_UUID",
  "apiName": "Get employee",
  "method": "GET",
  "endpoint": "/employees/101",
  "previousVersion": "v1",
  "updatedVersion": "v2",
  "previous": "{\"salary\":50000}",
  "current": "{\"salary\":\"50000\"}",
  "variable": "user",
  "code": "user.salary.toFixed(2)",
  "optional": []
}
```

## Testing and build

```powershell
npm test
npm run build
npm start
```

Stop the dev server before `npm start`. Visit [127.0.0.1:5000](http://127.0.0.1:5000) for the built app. To host the app, build from the root and use the same start command behind HTTPS. Set `NODE_ENV=production`, a private random JWT secret and a database URI. For AI, install the Python requirements on the same host and point PYTHON_BIN to that interpreter.

See [test results and checks](docs/TESTING.md) and [technical walkthrough](docs/WALKTHROUGH.md).

## Limitations

- A pair of samples cannot establish a full contract, infer mandatory fields reliably or prove a rename. Arrays combine observed item types and cannot detect all per-item changes. Only the previous sample's optional fields can be marked.
- Static analysis uses a named root variable. Aliases, destructuring, dynamic keys, callback data flow and shadowed variables can produce misses or false positives. Input supports JavaScript and JSX. A finding is a review prompt.
- Each response accepts up to 100,000 characters, 30 nesting levels, 20,000 visited values and 500 paths. The snippet limit is 30,000 characters and 200 findings. Reports store extracted schemas and reference metadata. Raw samples and code cannot be reopened.
- For a small internship demo, project history is loaded together. Pagination, atomic cascade deletion and session revocation across devices are future improvements. Logging out clears the browser cookie. A previously copied token remains valid until expiry.
- Groq is optional and may generate inaccurate explanations. Review its output before changing code.

## AI development experience

The implementation and tests were prepared with ChatGPT assistance. Code0 was used to verify the initial VS Code workspace and Git repository. The [Code0 verification log](docs/CODE0_USAGE.md) separates that check from planned debugging work. Before submission, document 3–5 actual activities here with your independent checks and results.
