# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working on the Umbraco Engage MCP server.

## Overview

An MCP server for [Umbraco Engage](https://umbraco.com/products/umbraco-engage/), built from the `@umbraco-cms/mcp-template` starter kit.

## Branches

| Umbraco | Branches | Package version | npm dist-tags |
|---------|----------|-----------------|---------------|
| **19** | **`main` (releases), `dev` (integration)** | **19.x** | **`latest`**, `beta`, `rc`, `alpha` |
| 18 | `v18/main` (releases), `v18/dev` (integration) | 18.x | `sts-18`, `sts-18-beta`, ... |
| 17 | `v17/main` (releases), `v17/dev` (integration) | 17.x | `lts-17`, `lts-17-beta`, ... |

This is the Umbraco 19 line: Umbraco 19 + Umbraco Engage 19.x, generated from Umbraco 19's
`/umbraco/openapi/engage-management.json` (OpenAPI 3.1, the same path as on 18). The chained CMS MCP is
`@umbraco-cms/mcp-dev@19`,
and `UMBRACO_TARGET_MAJOR` (`src/config/umbraco-target.generated.ts`, stamped by `npm run generate`) is
`"19"`. Feature branches come off `dev`; Umbraco 19 work never merges into `v18/*` or `v17/*`,
and the other lines' work never merges into `main`/`dev`. The SDK packages aren't versioned per Umbraco
major, so all lines stay on the same `1.3.x`.

19.0.0 is the first stable release on this line (19.0.0-beta.1 to beta.3 came before it under `beta`).
The pipeline picks the npm dist-tag from the version suffix, so a stable 19.x publishes under `latest`.
19.0.0 was released from the former `v19/main` branch; the 19 line moved onto `main`/`dev` after it.
The older lines publish under `sts-18*` (18, from `v18/main`) and `lts-17*` (17, from `v17/main`), with
`--latest=false` on their GitHub releases.

**Minimum Umbraco Engage: 19.0.0-rc2.** This line is generated from Engage 19.0.0-rc2's spec. Engage
19.0.0-rc1 differs from it: rc1 still has the `pageviewsBot` analytics metric/column and the
`useLegacySegmentNames` setting, and has no `POST /analytics/rendered-segments`. A prerelease sorts
below its release, so the minimum names the RC: `19.0.0` would refuse rc2. Compared with Engage 18.2,
Engage 19 removed `GET /add-ons`, the `/permissions/user-group` endpoints and `/preview/start|end`,
added A/B test archive/end/unschedule, rendered segments, heatmap start/end, editable segments, the
cockpit and the start-page setup status, and changed 36 schemas (among them `isArchived` on A/B tests
and a nested `paging` object on the analytics query). The 18.0/18.1/18.2 notes live on `v18/dev`.
Engage 19.0.0 (stable) made the A/B archive/end/unschedule query params required, among them
`onCompleteAction` on end (`post-ab-test-end` keeps it optional and sends `Nothing` when omitted), made
the analytics query's `realtime` optional, and added `POST /analytics/segment-insights`, which has no tool
yet. None of that breaks rc2, so the minimum stays at rc2.
When upgrading, check the new release's spec against the previous one, not only the major.

Two groups of new Engage 19 endpoints have no tools, on purpose: `POST /heatmaps/start|end` only set
or clear a `UMB_PREVIEW` cookie on the HTTP response (nothing changes on the server, so a tool would
do nothing), and the five `/cockpit/*` endpoints reject the API user's bearer token - they need an
`engage_cockpit_session` cookie from the cockpit-auth token exchange, which the generated client
doesn't do.

`MIN_ENGAGE_VERSION` in `src/config/engage-version.ts` enforces this minimum at runtime. At startup
(`src/index.ts`, after the CLI commands, only with client credentials) the server reads the installed
Engage version from the endpoint `get-package` uses, under a 5 s deadline. On an older Engage it warns
on stderr and in the server `instructions`, and every call to a tool in `VERSION_SENSITIVE_TOOLS`
returns an error naming the required version (`src/config/engage-version-guard.ts`). If the version
can't be read, nothing is blocked. **Raise `MIN_ENGAGE_VERSION` whenever an alignment with a newer
Engage changes the API**, and re-derive `VERSION_SENSITIVE_TOOLS` from that alignment's tools/list
diff (the tools whose input or output schema changed).

**Branch layout matches the CMS, Forms and Automate MCPs:** the newest Umbraco major (19) is on
`main`/`dev`, Umbraco 18 on `v18/main`/`v18/dev` and Umbraco 17 on `v17/main`/`v17/dev`.
`.github/dependabot.yml` is read only from the default branch (`main`), so it carries the entries for
`v18/dev` and `v17/dev` too.

## Commands

```bash
npm run build          # Build with tsup
npm run compile        # Type-check only
npm run lint           # ESLint (flat config in eslint.config.js); CI fails on any lint error
npm run lint:fix       # Apply ESLint auto-fixes
npm run generate       # Generate API client from OpenAPI spec (Orval)
npm run inspect        # Run MCP inspector
npm run test           # Unit tests only
npm run test:evals     # LLM eval tests (requires Claude Code subscription or ANTHROPIC_API_KEY)
npm run test:all       # Both unit and eval tests
```

**Single test:** `npm test -- --testPathPatterns=src/path/__tests__/file.test.ts`

**Always use npm scripts** (`npm run compile`, `npm run lint`, `npm test`, `npm run build`) — never run `node`, `npx tsc`, or `jest` directly.

**After changing any code, run `npm run compile` and `npm run lint` and fix all errors before committing or reporting the task done.** Both run in CI (Build & Lint job) and block the PR.

## Source Structure

```
src/
├── umbraco-api/
│   ├── api/
│   │   ├── client.ts          # API client configuration
│   │   └── generated/         # Orval-generated client and Zod schemas
│   ├── tools/
│   │   └── {collection-name}/
│   │       ├── index.ts       # ToolCollectionExport
│   │       ├── get/           # GET tools
│   │       ├── post/          # POST tools
│   │       ├── put/           # PUT tools
│   │       ├── delete/        # DELETE tools
│   │       └── __tests__/     # Integration tests
│   └── mcp-client.ts          # MCP chaining client instance
├── config/
│   ├── index.ts               # Exports all config
│   ├── server-config.ts       # Custom config field definitions
│   ├── slice-registry.ts      # Valid slice names
│   ├── mode-registry.ts       # Mode-to-collection mappings
│   └── mcp-servers.ts         # Chained MCP server configs
├── mocks/
│   ├── server.ts              # MSW server setup
│   ├── handlers.ts            # API mock handlers
│   ├── store.ts               # In-memory mock data
│   └── jest-setup.ts          # Test setup file
├── testing/                   # Test helpers specific to this project
└── index.ts                   # Server entry point
tests/
└── evals/
    ├── jest.config.ts         # Separate Jest config for evals
    ├── helpers/
    │   └── e2e-setup.ts       # configureEvals setup (loaded via setupFilesAfterEnv)
    └── *.test.ts              # LLM eval test files
```

## Configuration

**Environment Variables / CLI Flags:**

| Variable | CLI Flag | Purpose |
|----------|----------|---------|
| `UMBRACO_CLIENT_ID` | `--umbraco-client-id` | OAuth client ID |
| `UMBRACO_CLIENT_SECRET` | `--umbraco-client-secret` | OAuth client secret |
| `UMBRACO_BASE_URL` | `--umbraco-base-url` | Umbraco instance URL |
| `UMBRACO_EXPECTED_MAJOR` | `--umbraco-expected-major` | Override the Umbraco major the startup version check expects (normally unset) |
| `UMBRACO_TOOL_MODES` | `--umbraco-tool-modes` | Comma-separated modes |
| `UMBRACO_INCLUDE_SLICES` | `--umbraco-include-slices` | Include only these slices |
| `UMBRACO_EXCLUDE_SLICES` | `--umbraco-exclude-slices` | Exclude these slices |
| `UMBRACO_READONLY` | `--umbraco-readonly` | Block write operations |
| `DISABLE_MCP_CHAINING` | `--disable-mcp-chaining` | Disable MCP server chaining |

Custom fields defined in `config/server-config.ts`.

## Registries

**slice-registry.ts** - Valid slice names for tool categorization:
- Base slices: `create`, `read`, `update`, `delete`, `list`
- Extended: `tree`, `search`, `publish`, `move`, `copy`, etc.
- Tools with empty slices array are categorized as `other`

**mode-registry.ts** - Named groups mapping to collections:
- Example: `example` mode includes `example` collection
- Users set `UMBRACO_TOOL_MODES=example,content` to enable groups

## Tool Conventions

- One file per tool in operation-type subfolder (`get/`, `post/`, etc.)
- Export default with `withStandardDecorators(tool)`
- Use Zod schemas from Orval-generated `*.zod.ts` files
- Set `slices` array for filtering categorization
- Set `annotations` for MCP hints (`readOnlyHint`, `destructiveHint`, `idempotentHint`)

## Testing

**Testing with Claude Code (`.mcp.json`):**
- The project ships with `.mcp.json` which registers this MCP server in Claude Code automatically
- After `init` + `discover` + `npm run build`, open the project directory in Claude Code — the server is immediately callable
- `.mcp.json` uses `node --env-file=.env ./dist/index.js` so credentials stay in `.env` (gitignored)
- No manual `claude mcp add` required
- **Requires a running `demo-site/` instance** matching `UMBRACO_BASE_URL` in `.env` — see **Demo Site Setup** below if `demo-site/` doesn't exist yet

**Integration tests (`__tests__/`):**
- Run against the real Umbraco instance — no mocking
- Require a running Umbraco instance with an API user configured (see below)
- Call `setupTestEnvironment()` in describe block
- Use builder pattern for test data (e.g., `ExampleBuilder`)
- Test tool handlers directly
- **Seeding fixtures for a fresh/empty demo-site:** some tools list data that doesn't exist on a brand-new install (an A/B test project, a content type, a registered domain). Two patterns, pick by where the entity lives:
  - **Engage-native entities** (A/B tests, personas, annotations, segments, …) — call the Engage API directly via `getUmbracoEngageManagementAPI()` in a builder (see `ab-test-project/__tests__/helpers/ab-test-project-builder.ts`), same as the existing `AnnotationBuilder`. No chaining needed.
  - **CMS-native entities** (content types, documents, domains) that Engage only *reads* — use the chained CMS MCP via `mcpClientManager.callTool("cms", toolName, args)` from `../../../mcp-client.js` (see `content-types/__tests__/helpers/document-type-fixture.ts`). Notes:
    - Proxied chained tools often have no `outputSchema`, so results land in `content[].text` (JSON string) rather than `structuredContent` — use `extractChainedResult`/`extractId` from `src/testing/chained-tool-result.ts` to handle both.
    - `mcpClientManager` spawns the chained server as a child process on first `callTool()`/`connect()` — call `mcpClientManager.disconnectAll()` in `afterAll` or Jest hangs on an open handle.
    - Create in `beforeAll`, delete in `afterAll` (delete the document before its document type — Umbraco won't delete a type with content still using it).
  - **Fields you can't seed to a specific value** — `createdByUmbracoUserName` on server-generated records (e.g. Engage's own built-in default traffic-filter rule, or any record the request body can't override) reflects whichever account performed the original install or is calling the API right now — the server ignores what you put in the request body. Umbraco's auto-increment integer content IDs (`rootContentId` etc.) are similarly never reproducible. Don't chase an exact match — normalize the field instead (next bullet).
  - **CI-stability, not just local-machine drift:** several tools return background-job data — timestamps, durations, run ids (`get-reporting-generation-status`) — machine-local values (`get-configuration`'s `reporting.reportingTimeZone`), and install-identity strings (`createdByUmbracoUserName` on `get-traffic-filter-all`, `get-ab-test-project-all`). None of these will ever match a checked-in snapshot on a *different* run, machine, API-user name, or CI container, even right after `-u` — re-running `-u` is a trap, not a fix, since the values just drift again next run. Use the shared `normalizeVolatileFields()` helper (`src/testing/normalize-volatile-fields.ts`) on the result before `toMatchSnapshot()`; extend its field lists if a new tool surfaces the same category of value.
  - **When even the *count* isn't stable, don't snapshot at all:** `get-data-cleanup-runs`/`-logs` list a background job's run history with no API to trigger that job on demand — how many runs exist by the time the test executes is a race against Engage's own internal scheduler, not just a timestamp-formatting issue. Confirmed empirically in CI: two clean-install runs of the same workflow returned different run counts (0 vs 1). `normalizeVolatileFields()` can't fix this since the *array length* itself differs, not just field values inside it — these two tests assert response shape/types instead of `toMatchSnapshot()`.

**Eval tests (`tests/evals/`):**
- LLM-based acceptance tests using Claude Agent SDK
- Require Claude Code subscription or `ANTHROPIC_API_KEY`
- Use `runScenarioTest` with prompt, tools, requiredTools, successPattern
- Separate Jest config at `tests/evals/jest.config.ts`
- Setup loaded automatically via `setupFilesAfterEnv` (no per-file import needed)
- Run with `--runInBand` to avoid parallel API calls

## PR / CI Workflow

`dev` is the base branch — always work via a branch off `dev` + PR into `dev`, never push directly to `dev`. Create a branch, push it, open a PR, and let `.github/workflows/test.yml` run before merging. `main` (GitHub's default branch) receives periodic release merges from `dev`; a version bump landing on it tags a release (`release-tag.yml`) and publishes (`build/azure-pipelines.yml`).

Whenever you open a new PR or push updates to an existing one, do NOT consider the task done at push time. Watch the CI checks and fix any failures automatically:

1. Open / update the PR.
2. Poll the PR checks (`gh pr checks <number>` / `gh run watch <run-id>`) until every required check has reported, or until a check has clearly failed.
3. For any failing check, read the failure log, diagnose the root cause, fix it in code or the workflow, and push a new commit.
4. Loop on steps 2-3 until all required checks are green.
5. Only then report the PR as ready for review/merge.

Treat a CI failure the same as a local test failure — it's a real regression that blocks shipping, not something to leave for the reviewer to chase down.

## Demo Site Setup

Run `npm run umbraco:bootstrap` (or `npm run umbraco:start` to bootstrap and launch it in one step) to materialize `demo-site/` from the tracked `demo-site-template/` via `scripts/bootstrap-demo-site.sh` — idempotent, pass `--force` to recreate it. `demo-site-template/` is the source of truth (Umbraco.Cms 19.0.0 + Umbraco.Cms.DevelopmentMode.Backoffice 19.0.0 + Umbraco.Engage 19.0.1 on `net11.0`, so it needs the .NET 11 SDK — see its `demo-site-template.csproj`); `demo-site/` itself stays gitignored, since it's each developer's/CI's own working instance including generated `bin/`/`obj/`/`wwwroot/`/`umbraco/` and local secrets in `appsettings.local.json`.

After bootstrapping, write `demo-site/appsettings.local.json` with your DB connection string - give the Umbraco 19 site its **own** database (e.g. `umbraco-engage-mcp-v19`): Umbraco can't migrate down, so never point it at a database an Umbraco 17 or 18 site has used, or the reverse (see `.github/workflows/test.yml`'s "Configure Umbraco for CI" step for the exact shape), then run `npm run umbraco:start` (or `cd demo-site && dotnet run` if already bootstrapped).

CI (`.github/workflows/test.yml`) does this from scratch on every push/PR. A **Build & Lint** job compiles, lints and builds without Umbraco. The Jest suite runs in **Integration** legs, each on its own runner with its own SQL Server (started in the background with `docker run`), its own `demo-site/` bootstrapped from the template, database and API user, so legs can't interfere. A fresh Engage install only creates its reporting tables two minutes after start-up (a fixed delay in Engage's `StarGenerationBackgroundJob`), so the tests that need them (`REPORTING_TESTS` in `scripts/ci/jest-shard-sequencer.mjs`) run in their own *Integration (reporting)* leg, which waits for the tables; the *Integration i/n* legs run every other test with `Engage__Reporting__DataGenerationEnabled=false`. A test that starts needing the reporting tables fails in a main leg: add it to `REPORTING_TESTS`. Each leg runs Jest once with `--shard`; the sequencer splits a group by the durations in `scripts/ci/jest-shard-timings.json` (refresh with `node scripts/ci/update-jest-shard-timings.mjs <run-id>`). Jest runs in one worker that `workerIdleMemoryLimit` recycles, so one long-lived process doesn't build up enough heap to OOM. The required `Test Suite` check is a gate job that fails unless every other job passed. Locally `npm test` is unchanged.

If you ever need to rebuild `demo-site-template/` from scratch instead (e.g. bumping the Umbraco/Engage version), the original manual steps were:

1. **`demo-site/demo-site.csproj`** — `Microsoft.NET.Sdk.Web`, `net11.0`, referencing:
   - `Umbraco.Cms` — pin to a version Engage supports (check the target `Umbraco.Engage` nuspec's `Umbraco.Engage.Web` → `Umbraco.Cms.Api.Management` dependency; `19.0.0` paired with `Umbraco.Engage 19.0.1` is confirmed working). Use exactly `19.0.1` — the `get-package` integration test's checked-in snapshot expects `version: "19.0.1+76b69f1"` (the NuGet package's embedded repository commit); any other Engage version fails that snapshot on build/version alone.
   - `Umbraco.Cms.DevelopmentMode.Backoffice` (same version)
   - `Umbraco.Engage` — do **not** add the `Clean` starter-kit package alongside it unless you pin a `Clean` version whose own `Umbraco.Cms.Web.Website` dependency matches (mismatched ranges cause an `NU1107` version-conflict restore failure)
2. **`Program.cs`** — copy the minimal `CreateUmbracoBuilder().AddBackOffice().AddWebsite().AddComposers().Build()` pattern from a sibling `umbraco-mcp-*` repo's `demo-site/Program.cs`
3. **`appsettings.local.json`** (gitignored) — SQL Server connection string, e.g. against a local `sql` docker container:
   ```json
   { "ConnectionStrings": { "umbracoDbDSN": "Server=localhost,1433;Database=umbraco-engage-mcp;User Id=sa;password=<pwd>;TrustServerCertificate=True" } }
   ```
   Create the target database first (`CREATE DATABASE [umbraco-engage-mcp]`) — Umbraco's unattended install does not create it for you against an existing SQL Server login.
4. **`appsettings.Development.json`** — `Umbraco:CMS:Unattended.InstallUnattended: true` with `UnattendedUserEmail: admin@admin.com` / `UnattendedUserPassword: 1234567890` for a one-shot install
5. **`Properties/launchSettings.json`** — pin `applicationUrl` to match `UMBRACO_BASE_URL` in `.env` (e.g. `https://localhost:44448`) instead of the default dynamic port, so `.env` doesn't need updating every run
6. Trust the dev HTTPS cert once per machine so a browser (or Chrome automation) can open the backoffice without hitting an interstitial: `dotnet dev-certs https --trust`
7. Run it: `cd demo-site && ASPNETCORE_ENVIRONMENT=Development dotnet run`

## API User Setup

Integration tests and the `.mcp.json` server both require an API user in Umbraco with Client ID `umbraco-back-office-mcp` / Secret `1234567890` (matching `.env`).

**Preferred: `scripts/create-api-user.mjs`** — creates the user via the Management API directly (admin login → PKCE token exchange → create API user → set client credentials), no backoffice UI needed:

```bash
NODE_TLS_REJECT_UNAUTHORIZED=0 node scripts/create-api-user.mjs https://localhost:44448 admin@admin.com 1234567890
```

This script was copied from `umbraco-mcp-dev-cms/scripts/`. **Check the hardcoded Swagger OAuth `redirect_uri` before reusing it against a different Umbraco version** — it must match the `umbraco-swagger` OpenIddict client's registered redirect URI for your installed CMS version (query `SELECT ClientId, RedirectUris FROM umbracoOpenIddictApplications` in the demo-site's DB to confirm): `/umbraco/openapi/oauth2-redirect.html` on Umbraco 18 and 19 (this line), `/umbraco/swagger/oauth2-redirect.html` on Umbraco 17 (`main`/`dev`).

**Fallback: manually via the Umbraco backoffice UI** (Settings > Users > Create > API User) if the script's OAuth flow doesn't match your version — grant the user appropriate permissions for the APIs being tested, then set the same Client ID/Secret above.

## Tool Types Codegen

`npm run build` runs `umbraco-mcp-generate-types` as a `postbuild` step. This walks the compiled `dist/collections.js`, runs every tool's input/output Zod schema through codegen, and writes a typed registry to `dist/tool-types.d.ts`. The `./tool-types` subpath in `package.json#exports` makes this importable by anyone who depends on this package and wants to chain to it with type safety:

```ts
import type { EngageTools } from "@umbraco-engage/mcp/tool-types";
```

If your MCP is private/internal and no other MCP will chain to it, you can remove the `postbuild` script and the `./tool-types` export — neither is required for the server to run.

See the [SDK docs](../packages/mcp-server-sdk/README.md) and the published [Tool Types Codegen guide](https://docs.umbraco.com/) for full usage.

## API Client

Uses Orval to generate typed client from OpenAPI spec:
1. `orval.config.ts` reads the spec from `UMBRACO_BASE_URL` in `.env` (`/umbraco/openapi/engage-management.json` on Umbraco 18 and 19)
2. Run `npm run generate`
3. Client and Zod schemas generated to `src/umbraco-api/api/generated/`

Always pass `CAPTURE_RAW_HTTP_RESPONSE` to API methods when using toolkit helpers.

## Hosted Worker (`src/worker.ts`)

The Cloudflare Worker entry point for hosted deployment. Key configuration:

- `McpAgent.serve("/mcp", { binding: "MCP_AGENT" })` — use `.serve()` for Streamable HTTP (NOT `.mount()` which is SSE)
- `new_sqlite_classes` in `wrangler.toml` migrations (agents library requires SQLite-backed DOs)
- `.dev.vars` — local secrets including `UMBRACO_SERVER_URL` for self-signed cert workaround
- Umbraco needs the Worker registered as an authorization_code OpenIdDict client via a C# Composer (backoffice UI only supports client_credentials)
- Local OAuth client ID: `umbraco-back-office-hosted-mcp` (via `demo-site-template/McpOAuthComposer.cs`, a copy of
  `umbraco/McpOAuthComposer.cs`) — must match `UMBRACO_OAUTH_CLIENT_ID` in `.dev.vars`. A `demo-site/` bootstrapped
  before it was added needs `npm run umbraco:bootstrap -- --force` (or copy the file across).
- Umbraco Cloud OAuth client ID: `umbraco-engage-developer-mcp-hosted` (`siteRouting` in `worker.ts`; the
  `Umbraco.Mcp.HostedAuth` package's `umbraco-{product}-{variant}-mcp-hosted` convention). Every
  Cloud project the Worker serves must register it.
- The Engage version guard (`MIN_ENGAGE_VERSION`) is **stdio-only**: it runs once at startup with client
  credentials, which a multi-site Worker doesn't have, so hosted tools behave as if the version were unknown.

### CMS chaining

stdio chains the CMS MCP as an `npx @umbraco-cms/mcp-dev@19` subprocess (`config/mcp-servers.ts`); a
Worker can't spawn one, so `worker.ts` chains `@umbraco-cms/mcp-dev` **in-process** with
`registerChainedTools` from `@umbraco-cms/mcp-hosted`. Same `cms--` prefix, and admin
readonly/mode/slice settings apply to them too. CMS calls use the signed-in user's token.

The consent screen matches the CMS editor MCP: `worker.ts` leaves `enableConsentToolSelection`
unset, so `ENABLE_CONSENT_TOOL_SELECTION` decides and it's **off** by default. No tool checkboxes,
and every Engage and CMS tool is registered. Don't hardcode the option either way, or the env var
can't turn it on. With it on, the CMS modes get their own section and are **opt-in**
(`@umbraco-cms/mcp-hosted` behaviour): only the CMS modes ticked (`cms:<mode>`) are registered,
and ticking only CMS modes leaves out the Engage tools.

`DISABLE_MCP_CHAINING=true` works on the Worker as on stdio: `init()` skips loading `mcp-dev` and
`registerChainedTools` (`isCmsChainingDisabled` in `worker.ts`), so only Engage tools are
registered. With tool selection on, the consent screen still lists the CMS modes, because the
library builds that section from `chainedServers` once at startup; ticking them adds nothing.

The hosted E2E test (`tests/hosted-e2e/`, `npm run test:e2e`, not run in CI) covers both screens and the
chaining switch. It needs the demo site running plus `@modelcontextprotocol/inspector` pinned at `1.0.1`,
as in the CMS repos: newer 1.0.x releases drop the Inspector's proxy settings on the OAuth callback and
never reconnect.

- `@umbraco-cms/mcp-dev` is a **devDependency**: only the Worker bundle uses it, and wrangler builds
  that from a checkout. Keep its major on this line's Umbraco major (`^19` here on `dev`, `^18` on `v18/dev`, `^17` on `v17/dev`).
- It must share **one copy** of `@umbraco-cms/mcp-server-sdk` and `@umbraco-cms/mcp-hosted` with
  this package. The hosted library puts the signed-in user's token on its SDK client; a second,
  nested SDK copy under `mcp-dev` would send every CMS call without it. After bumping either,
  `npm ls @umbraco-cms/mcp-server-sdk` must show `deduped` under `mcp-dev`.
- Its collections are imported **on first use**, not at module scope (`umbraco-api/cms-collections-loader.ts`):
  importing them builds every CMS tool's schemas, and Cloudflare caps Worker startup at 1 s of CPU.
  `src/__tests__/startup-imports.test.ts` (run in CI's main Integration leg) fails on a static import of
  `mcp-dev` in `worker.ts`. The Engage collections themselves still load at module scope (~150 ms locally).
- Don't call mcp-dev's `setUmbracoVersion` — it's a module-level global, and one Worker serves many
  sites. File-path uploads stay off (mcp-dev's default), since a Worker has no filesystem.

Run locally: `npx wrangler dev --port 8787`
Test with MCP Inspector in Direct mode: `http://localhost:8787/`
