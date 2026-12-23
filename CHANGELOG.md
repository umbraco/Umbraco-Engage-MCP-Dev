# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [19.0.1] - 2026-12-22

### Changed

- Bumped the MCP Base SDK (`@umbraco-cms/mcp-server-sdk` and `@umbraco-cms/mcp-hosted`) from `1.2.0`
  to `1.3.0`. On the hosted Worker, a connection whose sign-in has expired now gets a 401 on its first
  request, and an empty initialize response gets a 502 instead of leaving the client waiting.
- Tested against Umbraco Engage 19.0.1 (was 19.0.0). Umbraco Engage 19.0.0-rc2 is still the minimum.

### Fixed

- Credentials set only in an `--env` file now work, for the Engage tools and for the chained CMS server.
  Before, tool calls failed with "UmbracoFetch not initialized" and the CMS server didn't start.

## [19.0.0] - 2026-12-10

First stable release on the Umbraco 19 line. It requires Umbraco 19 and Umbraco Engage 19.

### Changed

- CMS tool chaining moves to the stable `@umbraco-cms/mcp-dev@19` (19.0.0), from `^19.0.0-rc.2`, for
  stdio and the hosted Worker.
- Generated from and tested against stable Umbraco 19.0.0 and Umbraco Engage 19.0.0 (was 19.0.0-rc2).
  Umbraco Engage 19.0.0-rc2 is still supported.
- `post-ab-test-end`: Engage 19.0.0 requires `onCompleteAction`. The tool keeps it optional and sends
  `Nothing` (leave the page content untouched) when it's omitted.

### Fixed

- `get-content-scoring-export-customer-journey` returns the CSV export again on Engage 19.0.0. Engage
  19.0.0-rc2 answered it with a 500 ("A CSV record must contain at least one field").

## [19.0.0-beta.3] - 2026-12-06

### Changed

- CMS tool chaining moves to `@umbraco-cms/mcp-dev@^19.0.0-rc.2` (stdio and the hosted Worker);
  `@umbraco-cms/mcp-server-sdk` and `@umbraco-cms/mcp-hosted` bump 1.1.3 → 1.2.0 to match, which
  mcp-dev 19.0.0-rc.2 requires.

### Fixed

- `get-profile-export` now returns a `total` (a lower bound, since the endpoint reports none) so cursor
  pagination offers a `nextCursor`; before, it could never advertise a next page (the build warned
  about it).

## [19.0.0-beta.1] - 2026-12-02

First release on the Umbraco 19 line (`v19/*` branches, npm `beta` dist-tag). Requires Umbraco 19
and Umbraco Engage 19.0.0-rc2 or later; the 18 line stays on `latest`.

### Added

- `post-ab-test-archive`, `post-ab-test-end` and `post-ab-test-unschedule` for Engage 19's new A/B
  test endpoints.
- `post-analytics-rendered-segments`, which builds the backoffice's table and chart queries (the
  only ones Engage accepts) and only takes a locale-shaped `culture`.
- `get-segments-editable-segments`, which pages itself (at most 50 pages, stopping if a page repeats).
- `get-start-page-setup-status`, in a new `start-page` collection.

### Changed

- Targets Umbraco 19 and Umbraco Engage 19 on .NET 11; the generated client is regenerated from
  Engage 19.0.0-rc2. The version check requires Engage `19.0.0-rc2` or later.
- CMS tool chaining moves to `@umbraco-cms/mcp-dev@^19.0.0-beta.3` (stdio and the hosted Worker).
- `post-analytics-query` sends `page`/`pageSize` in Engage 19's `paging` object, which the server
  now honours.
- The A/B test tools send the `isArchived` field Engage 19 requires.
- The bundled plugin skills install `@umbraco-engage/mcp@beta`.

### Removed

- `get-add-ons` and the `add-ons` collection, and `get-permissions-user-group-all`,
  `get-permissions-user-group` and `post-permissions-user-group` with the `user-group-permissions`
  collection: Engage 19 removed these endpoints.

### Known issues

- Engage 19.0.0-rc2's customer-journey content-scoring export
  (`get-content-scoring-export-customer-journey`) returns a 500 on a fresh site.
- There are no tools for Engage 19's `/cockpit/*` and heatmap start/end endpoints; they need the
  backoffice's cookie-based auth.

## [18.2.2] - 2026-11-30

### Added

- The hosted Cloudflare Worker now passes Workers tracing (`cloudflare:workers`'s `tracing`) to the
  SDK's `telemetry` option, matching the CMS and Automate Workers, so `tools/call {tool-name}` spans
  are recorded once `[observability.traces]` in `wrangler.toml` names an OTLP destination.

### Changed

- `wrangler.toml` and the hosted E2E config moved from `compatibility_date` 2025-02-24 +
  `nodejs_compat` to the catalog defaults the generated deployment config uses (2025-04-01 +
  `nodejs_compat_v2`), so local runs match what is deployed.

## [18.2.1] - 2026-11-30

### Added

- The hosted Cloudflare Worker now chains `@umbraco-cms/mcp-dev` in-process, exposing CMS tools
  alongside Engage's own (a Worker can't spawn the stdio `npx` subprocess the stdio server uses
  for chaining). Also fixes the Worker's identity, which was still the `mcp-template` starter
  (example API client, `my-umbraco-mcp` names).

### Changed

- Upgraded `@umbraco-cms/mcp-server-sdk`/`@umbraco-cms/mcp-hosted` to `1.1.1` and
  `@umbraco-cms/mcp-dev` to `^18.3.0` (Worker-only `devDependencies`/chaining deps).

### Security

- Bumped `hono`, `@hono/node-server` and `undici` (lockfile only).

## [18.2.0] - 2026-11-16

### Added

- On an Umbraco Engage older than 18.2.0, the server now warns at startup (on stderr and in the MCP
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
