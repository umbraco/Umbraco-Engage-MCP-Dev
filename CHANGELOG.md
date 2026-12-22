# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [17.6.2] - 2026-12-22

### Changed

- Bumped the MCP Base SDK (`@umbraco-cms/mcp-server-sdk` and `@umbraco-cms/mcp-hosted`) from `1.2.0`
  to `1.3.0`. On the hosted Worker, a connection whose sign-in has expired now gets a 401 on its first
  request, and an empty initialize response gets a 502 instead of leaving the client waiting.
- Tested against Umbraco Engage 17.6.2 (was 17.6.0). Umbraco Engage 17.6.0 is still the minimum.
- `post-ab-test-end`: Engage 17.6.2 requires `onCompleteAction`. The tool keeps it optional and sends
  `Nothing` (leave the page content untouched) when it's omitted.

### Fixed

- Credentials set only in an `--env` file now work, for the Engage tools and for the chained CMS server.
  Before, tool calls failed with "UmbracoFetch not initialized" and the CMS server didn't start.

## [17.6.1] - 2026-12-06

### Changed

- Bumped the chained CMS MCP (`@umbraco-cms/mcp-dev`) to `17.8.2`. `@umbraco-cms/mcp-server-sdk` and
  `@umbraco-cms/mcp-hosted` move from `1.1.3` to `1.2.0` to match, since mcp-dev 17.8.2 depends on
  `^1.2.0` of both and the Worker needs a single deduped copy shared with mcp-dev.

## [17.6.0] - 2026-12-04

Aligned with Umbraco Engage 17.6.0. The package's major.minor follows the Engage release it targets.

### Added

- `post-ab-test-archive`, `post-ab-test-end` and `post-ab-test-unschedule`, for Engage 17.6.0's new
  `/ab-test/archive`, `/ab-test/end` and `/ab-test/unschedule` endpoints. Refusals (wrong status, unknown
  test) come back in `validationResults`, as Engage reports them.

### Changed

- **Minimum Umbraco Engage is now 17.6.0** (was 17.5.0). `VERSION_SENSITIVE_TOOLS` is re-derived from the
  17.6.0 tools/list diff, so those tools refuse to run with a clear message on an older Engage.
- Regenerated the API client against Engage 17.6.0. A/B test payloads carry the new required
  `isArchived` flag; `get-configuration` reports `isDataGenerationTimeAutomatic`,
  `resolvedDataGenerationTime`, `queryCommandTimeout` and `profileBuildCommandTimeout`, and
  `dataGenerationTime` is `null` when automatic.
- The demo site and integration tests run on Engage 17.6.0.

### Fixed

- `get-profile-export` now returns a `total` (a lower bound, since the endpoint reports none) so cursor
  pagination offers a `nextCursor`; before, it could never advertise a next page.

### Removed

- `get-add-ons` (and the `add-ons` collection): Engage 17.6.0 removed the `/add-ons` endpoint.
- `get-permissions-user-group`, `get-permissions-user-group-all` and `post-permissions-user-group` (the
  `user-group-permissions` collection): Engage 17.6.0 moved user-group permissions into Umbraco's own
  user-group verbs; the old endpoints return 404.

## [17.5.2] - 2026-11-30

### Added

- The hosted Worker (`src/worker.ts`) now passes Workers tracing (`telemetry: { tracing }` from
  `cloudflare:workers`) to `@umbraco-cms/mcp-hosted`, matching the CMS and Automate Workers, so
  `tools/call {tool-name}` spans are emitted once `[observability.traces]` names an OTLP
  destination in `wrangler.toml`.

### Changed

- `wrangler.toml` and `tests/hosted-e2e/wrangler.e2e.toml`: bumped `compatibility_date` to
  `2025-04-01` and `nodejs_compat` to `nodejs_compat_v2`, matching the generated deployment
  config's catalog defaults.

## [17.5.1] - 2026-11-30

### Added

- The hosted Worker (`src/worker.ts`) now chains the CMS developer MCP in-process (via
  `registerChainedTools` from `@umbraco-cms/mcp-hosted`), the same `cms--`-prefixed approach used
  over stdio. CMS calls use the signed-in backoffice user's token; `ENABLE_CONSENT_TOOL_SELECTION`
  and `DISABLE_MCP_CHAINING` behave the same as on stdio.

### Changed

- Upgraded `@umbraco-cms/mcp-server-sdk` and `@umbraco-cms/mcp-hosted` to `1.1.2` (the npm publish
  retried at this version after the initial `1.1.1` attempt failed Azure's SBOM stage — see
  `v17.5.1`'s published package), and bumped `hono`, `@hono/node-server` and `undici` to resolve
  open security advisories.

## [17.5.0] - 2026-11-16

### Added

- On an Umbraco Engage older than 17.5.0, the server now warns at startup (on stderr and in the MCP
  `instructions`), and the 31 tools whose Engage API changed (A/B tests, applied personalization,
  analytics queries, configuration and a few others) return an error naming the required version
  instead of calling Engage. Other tools are unaffected, and if the Engage version can't be read
  nothing is blocked.

### Changed

- **Breaking:** the package is renamed from `@umbraco-engage/mcp-dev` to `@umbraco-engage/mcp`, and
  its CLI command from `umbraco-engage-mcp-dev` to `engage-mcp-server` (matching `forms-mcp-server`
  and `automate-mcp-server`). Update MCP client configs and scripts that name the old package or command.
- Upgraded `@umbraco-cms/mcp-server-sdk` and `@umbraco-cms/mcp-hosted` to `1.0.0-beta.48`:
  - In dry-run mode, write tools return a preview and no longer advertise an output schema.
  - Environment variables (including an MCP client's `env` block) now take precedence over `./.env`;
    a file passed with `--env <path>` still overrides both.
  - The hosted server accepts only S256 PKCE.
- **Breaking:** requires Umbraco Engage 17.5.0 or later. Engage 17.5.0 changed its Management API
  (A/B tests and applied personalization reference goals, projects and segments by key), and the
  tools now follow it. Earlier 17.x releases aren't supported.

### Removed

- **Breaking:** the `get-ab-test-preview-url` and `delete-segments-delete-segment-content` tools,
  because Engage 17.5.0 removed their endpoints.

## [17.0.0-beta.2] - 2026-09-11

### Fixed

- The `17.0.0-beta.1` npm publish failed with `403 Forbidden`: the CI npm credentials are
  scoped to the `@umbraco-engage`/`@umbraco-cms` npm orgs and reject unscoped package names.
  Renamed the package from `umbraco-engage-editor-mcp` to `@umbraco-engage/mcp-dev` (matching
  the existing `@umbraco-engage/backoffice` and `@umbraco-cms/mcp-dev` scoping convention) so
  the publish is authorized. The CLI binary is now `umbraco-engage-mcp-dev`; the MCP server's
  own protocol-level `name` (used in tool-call prefixes) is unchanged.

## [17.0.0-beta.1] - 2026-09-10

### Changed

- Realigned the package version scheme with the Umbraco CMS major version it targets
  (CMS 17.x), moving from `1.0.0-alpha.x` to `17.0.0-beta.x`.
- Enabled the public npm beta release stage in the Azure Pipelines build; the package
  now also publishes to the public npm registry under the `beta` dist-tag, in addition
  to the existing MyGet prerelease feed.
- Security rollup: bumped `qs` (6.15.3 → 6.16.0), `fast-uri` (3.1.5 → 3.1.7), and `hono`
  (4.13.3 → 4.13.7) to address upstream advisories.

## [1.0.0-alpha.2] - 2026-09-08

### Added

- A/B test lifecycle tools: `post-ab-test-start` / `post-ab-test-stop`.
- Claude Code plugin bundling CLI/setup skills and content-structure recipes.

### Fixed

- Proxied chained tools now expose their real input schema instead of a generic one.
- `post-ab-test` now exposes `projectId` and pins the `SplitUrl` page correctly.
- Root-caused and documented the real cause of `post-ab-test-segment`'s 400 response.

### Removed

- Cockpit, cockpit-auth, and data-generation tool collections.

### Changed

- Upgraded Orval from 7.8 to 8.28.1 and regenerated the API client.
- Aligned dependencies with `umbraco-mcp-dev-forms`; fixed the Jest 30 CLI flag rename.
- Strengthened list tests to use real entities instead of fragile full-list snapshots.
- Rebuilt the eval suite as persona-driven workflow tests.
- Ported portable Jest/build fixes and the upgrade playbook from `umbraco-mcp-dev-cms`.

## [1.0.0-alpha.1] - 2026-08-24

Initial prerelease of the Umbraco Engage MCP server.

### Added

- MCP server exposing Umbraco Engage tools (A/B testing, personalization, personas,
  segments, content scoring, traffic filters, campaign groups, cockpit auth, and more)
  generated from the Engage Management API via Orval.
- Chained-MCP support for CMS-native entities (content types, documents, domains).
- Full integration test suite running against a real Umbraco + Engage instance,
  split per tool collection to keep CI memory bounded.
- LLM eval test suite for tool-selection acceptance testing.
- Demo site bootstrap tooling (`demo-site-template/`) and API user provisioning script.
- CI workflow provisioning SQL Server, bootstrapping the demo site, and running the
  full integration suite on every push/PR.
- Azure Pipelines build publishing prerelease packages to the private MyGet feed.
- Automated `v<version>` tagging and GitHub Release creation on merges to `main`.
