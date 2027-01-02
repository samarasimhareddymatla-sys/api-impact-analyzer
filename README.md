# API Impact Analyzer

An API can return HTTP 200 and still break a React page. If an employee's salary changes from `50000` to `"50000"`, the call `user.salary.toFixed(2)` fails because the new value is a string.

API Impact Analyzer compares two JSON responses and highlights the lines of JavaScript or JSX that use changed fields. It works with pasted samples, so you can check a proposed response before deploying an API.

[Quick start](#quick-start) · [Sample comparison](#try-the-employee-example) · [Code0 activities](#development-with-code0) · [Tests](#testing-and-build) · [API reference](#api-reference)

## Quick start

Use **Node.js 24 or newer** with npm. The project uses npm workspaces and a single lockfile in the root folder.

```powershell
git clone https://github.com/samarasimhareddymatla-sys/api-impact-analyzer.git
cd api-impact-analyzer
npm ci
npm run dev
```

If you already have the project, run the last two commands from the folder containing `backend`, `frontend` and `samples`.

Open [localhost:5173](http://localhost:5173). The default demo runs without database credentials, Python or an AI key. **Demo accounts and reports disappear when the backend restarts.** Use fictional data. To keep reports across restarts, [connect MongoDB](#mongodb-storage).

## Try the employee example

1. Select **Create a new account**, then **Open sample** on the dashboard.
2. Compare the [previous response](samples/previous-response.json) with the [updated response](samples/updated-response.json). The [example JSX](samples/frontend-example.jsx) uses `user` as the response variable.
3. Click **Compare & save**. The report shows **9 changes** and **5 affected references**. Three removed fields and three type changes are High. Three additions are Low.
4. Look at line 3. To verify the finding, reopen the sample, change `"salary": "50000"` to `"salary": 50000` in the updated response and compare again. The salary warning disappears, leaving **8 changes and 4 references**.
5. Use **History** to filter by project, status, API name or path. Reopen either report and use **Download JSON** to inspect the findings.

![Employee report showing six high-severity changes, three low-severity additions and five affected frontend references](docs/results.png)

[Dashboard screenshot](docs/dashboard.png) · [Comparison form screenshot](docs/comparison.png)

## Features

- Create, edit and delete projects. Each signed-in user has a separate report history.
- Compare nested objects and arrays, format JSON and mark optional paths such as `$.email`. The endpoint is a label. The app never calls the supplied endpoint.
- Trace changed fields to line numbers, property reads and method calls in pasted JavaScript or JSX. The analyzer parses the snippet without executing it.
- Request an optional Groq explanation after saving a comparison. The report remains available if the explanation fails.

## Development with Code0

I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) for three debugging reviews. I reproduced the issues independently before applying the fixes. ChatGPT also assisted with implementation, refactoring and testing.

| Task | What Code0 helped identify | What I verified and changed |
| --- | --- | --- |
| Severity totals | Groq generated a count in its explanation that disagreed with the saved changes. | I grouped the exported JSON by severity in PowerShell and confirmed 6 High and 3 Low. React now counts the saved findings. The Groq prompt asks for qualitative guidance. |
| Type classification | The empty-array and null checks could hide an incompatible type. | I reproduced both cases with Node.js. After the fix, an empty array becoming a string and a number becoming a mix of strings and nulls both report High. I added two regression tests. |
| Frontend references | The analyzer used the start of a multiline expression and missed properties read through destructuring. | I tested both snippets in Node.js. The property moved from line 1 to the correct line 3 in the report, and both destructured fields were detected. I added two regression tests. |

The [Code0 verification log](docs/CODE0_USAGE.md) includes the examples, independent checks and links to the corresponding commits.

## Architecture and technologies

| Layer | Implementation |
| --- | --- |
| Interface | React, Vite and plain CSS. The [comparison form](frontend/src/Compare.jsx) reads the inputs on submission. [Results](frontend/src/Results.jsx) displays severity totals, affected lines and the optional explanation. |
| API | Node.js and Express. [Routes](backend/routes.js) validate requests with Zod and check project ownership. [Authentication](backend/auth.js) uses bcrypt and an eight-hour JWT in an HTTP-only cookie. |
| Analysis | The [comparator](backend/comparator.js) collects field paths and observed types. The [impact analyzer](backend/impactAnalyzer.js) uses Babel to match those paths to code references. |
| Storage | [Mongoose models](backend/models.js) store users, projects and reports in MongoDB. [The storage layer](backend/db.js) also supports temporary demo data. |
| Optional AI | Node passes selected findings through standard input to a [Python script](backend/groq_ai.py) that calls the Groq SDK. |

Vite forwards `/api` requests to Express on port 5000 during development. After a build, Express serves both the frontend and API. See the [request walkthrough](docs/WALKTHROUGH.md) for a worked example.

### How severity is assigned

| Severity | Rule | Example |
| --- | --- | --- |
| High | A field disappears without being marked optional, or its type becomes incompatible. | `salary` changes from a number to a string. |
| Review | An optional field disappears, nullability changes or an empty array limits the available evidence. | `items` changes from a populated array to `[]`. |
| Low | A field appears in the updated response. | `department` is added. |

The comparator ignores object key order and changes in values that keep the same type. It reports a removed subtree once. When both samples still contain comparable children, it checks them even if the parent becomes nullable.

## MongoDB storage

For local MongoDB, use a database URI such as `mongodb://127.0.0.1:27017/apiImpactAnalyzer`. For Atlas, create a database user with read and write access to the project database, allow your current IP and copy the driver connection string. Include the database name and URL-encode special characters in the password.

Stop the app. From the project root in PowerShell, create the configuration file if needed and generate a private JWT secret.

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

In `backend/.env`, set `MONGODB_URI` to the connection string and `JWT_SECRET` to the generated value. Keep this file private. Restart with `npm run dev` and check for **MongoDB connected**. Register an account in the selected database. Demo records do not migrate. If a configured database is unreachable, startup stops.

## Optional Groq explanations

The comparison engine runs independently of Groq. To enable explanations, use Python 3.13 and install the Python requirements from the project root.

**Windows PowerShell**

```powershell
python -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
```

**macOS or Linux**

```bash
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
```

Set `GROQ_API_KEY` and `GROQ_MODEL` in `backend/.env` using a chat model available in your [Groq console](https://console.groq.com/). If the Python interpreter is elsewhere, set `PYTHON_BIN` to its full path. Restart the backend and select **Explain changes** on a saved report.

The request sends up to 30 changes and 20 reference records, including field names, types, operations and line numbers. Review the field names before sending. Use synthetic examples without credentials or customer data. Successful explanations are saved on the report. Check AI suggestions against the comparison table.

## Testing and build

Run the automated tests from the project root.

```powershell
npm test
```

All **39 tests** passed with temporary storage and with a local MongoDB instance. Vitest and Supertest cover comparison rules, JavaScript analysis, validation, authentication, account isolation and report history. See [test results and reproduction steps](docs/TESTING.md).

To preview the built application, stop the development servers first.

```powershell
npm run build
npm start
```

Open [127.0.0.1:5000](http://127.0.0.1:5000). For production, use HTTPS, set `NODE_ENV=production`, configure MongoDB and supply a private JWT secret. Install the Python requirements on the same host if enabling Groq.

## API reference

The browser sends the session cookie automatically. Send JSON for write requests, including `{}` for deletes and logout. Errors return an `error` property.

| Method | Path | Use |
| --- | --- | --- |
| GET | /api/health | Storage mode and AI configuration status |
| POST | /api/auth/register | name, email, password |
| POST | /api/auth/login | email, password |
| POST | /api/auth/logout | Clear the session cookie |
| GET | /api/dashboard | Current name, projects and report summaries |
| GET, POST | /api/projects | List or create with name and description |
| PUT, DELETE | /api/projects/:id | Update name and description or remove |
| POST | /api/compare | Compare samples and save the report |
| GET | /api/reports | List summaries |
| GET, DELETE | /api/reports/:id | Open or delete a report |
| POST | /api/explain | Supply reportId to request an explanation |

For `POST /api/compare`, replace `REPLACE_WITH_PROJECT_UUID` with the `_id` of a project owned by the signed-in user. The `previous` and `current` properties contain JSON strings.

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

## Known limitations

- Two example responses cannot prove that a field is mandatory or that a removed field was renamed. Arrays combine observed item types, so individual records may differ.
- Static analysis supports direct access, optional chains, literal brackets, numeric indices and simple object destructuring. Dynamic keys, nested destructuring, aliases, shadowed variables and callback data flow can lead to missed or extra references.
- Each response is limited to 100,000 characters, 30 nesting levels, 20,000 visited values and 500 paths. Code snippets are limited to 30,000 characters and 200 findings.
- Reports retain schemas and reference metadata. The original responses and pasted source code cannot be restored from a report.
- History loads all report summaries at once. Deleting a project removes its reports in a separate database operation. Logout clears the browser cookie, but a previously copied token can remain valid until expiry.
