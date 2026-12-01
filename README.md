# Umbraco Engage MCP

[![Test](https://github.com/umbraco/Umbraco-Engage-MCP-Dev/actions/workflows/test.yml/badge.svg)](https://github.com/umbraco/Umbraco-Engage-MCP-Dev/actions/workflows/test.yml)

An MCP (Model Context Protocol) server for [Umbraco Engage](https://umbraco.com/products/umbraco-engage/) that enables AI-powered marketing, analytics, and personalization workflows. It provides comprehensive access to the Umbraco Engage Management API, allowing your AI agent to run A/B tests, query analytics, manage personas and segments, configure campaigns and goals, inspect visitor profiles, and more — all through natural conversation.

> **Renamed:** this package was previously published as `@umbraco-engage/mcp-dev`. If your MCP
> client config still names it, change it to `@umbraco-engage/mcp@beta` (Umbraco 19), `@umbraco-engage/mcp`
> (Umbraco 18) or `@umbraco-engage/mcp@lts-17` (Umbraco 17). The command is now `engage-mcp-server` (it was `umbraco-engage-mcp-dev`): `npx` finds it automatically,
> but update any script that runs the old command directly.

## Intro

The MCP server authenticates using an Umbraco API user, ensuring secure, permission-based access to the Umbraco Engage API. Credentials are provided via OAuth2 client credentials and used for every request to the Engage Management API.

It chains to the [Umbraco CMS MCP server](https://www.npmjs.com/package/@umbraco-cms/mcp-dev), proxying its tools with a `cms--` prefix. This gives your AI agent access to both Engage and CMS capabilities in a single session — useful when personalization, A/B tests, or campaigns need to reference real documents, media, or content types.

## Versions

Install the line that matches your Umbraco major:

| Umbraco | Package version | Source branches |
|---|---|---|
| 19 (with Umbraco Engage 19.0.0-rc2 or later) | `19.0.0-beta.x` (npm `beta` dist-tag) | `v19/main`, `v19/dev` |
| 18 (with Umbraco Engage 18.2.0 or later) | `18.x` | `v18/main`, `v18/dev` |
| 17 (with Umbraco Engage 17.x) | `17.x` | `main`, `dev` |

Umbraco 19 isn't released as stable yet, so the Umbraco 19 line is published as `19.0.0-beta.x` under the `beta` dist-tag and needs Umbraco Engage 19.0.0-rc2 or later. Engage changed its Management API within 18.x, so the Umbraco 18 line needs Umbraco Engage 18.2.0 or later. On an older Umbraco Engage the affected tools (A/B tests, personalization, analytics queries and a few others) refuse to run, with a message naming the required version; the other tools keep working.

The server checks the connected Umbraco's major version at startup and blocks the first tool call with a warning if it doesn't match. Set `UMBRACO_EXPECTED_MAJOR` only to override that deliberately.

Note for contributors: this repo's branch layout is deliberately the reverse of the Umbraco CMS, Forms and Automate MCP repos, which keep their newest major on `main`/`dev` and Umbraco 17 on `v17/*`. Here Umbraco 17 is on `main`/`dev`, Umbraco 18 on `v18/*` and Umbraco 19 on `v19/*`.

## Quick Start

**Requirements:** Node.js 22.23.4+, 24.22.1+ or 26.12.1+. Earlier releases are affected by [CVE-2026-111497](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases) (Brotli decoder out-of-bounds write), which Node's built-in `fetch` reaches when it decompresses a Brotli response from Umbraco. Upgrading Node.js is the only fix. Check your version with `node --version`.

### 1. Create an Umbraco API User

Create an Umbraco API user with appropriate permissions. You can find instructions in [Umbraco's documentation](https://docs.umbraco.com/umbraco-cms/fundamentals/data/users/api-users).

Grant the user access to the **Engage** section and any other sections the AI agent should be able to read or change (e.g. **Content** when chained CMS tools are in use).

### 2. Add to Your MCP Client

Add the server to your MCP client configuration (Claude Desktop, Cursor, VS Code, etc.):

```json
{
  "mcpServers": {
    "umbraco-engage": {
      "command": "npx",
      "args": ["@umbraco-engage/mcp@beta"],
      "env": {
        "NODE_TLS_REJECT_UNAUTHORIZED": "0",
        "UMBRACO_CLIENT_ID": "your-api-user-id",
        "UMBRACO_CLIENT_SECRET": "your-api-secret",
        "UMBRACO_BASE_URL": "https://localhost:{port}"
      }
    }
  }
}
```

Restart your MCP client after saving the configuration.

For local development against a built copy of this repo, the bundled `.mcp.json` runs `node --env-file=.env ./dist/index.js` instead — credentials live in `.env` and the server picks them up automatically when Claude Code opens the project.

## Configuration

All settings can be provided as environment variables or CLI flags.

CLI flags win over environment variables, and environment variables (including your MCP
client's `env` block) win over a `.env` file in the working directory. A file passed with
`--env <path>` overrides both the environment and `./.env`.

### Connection

| Variable | CLI Flag | Purpose |
|---|---|---|
| `UMBRACO_CLIENT_ID` | `--umbraco-client-id` | OAuth client ID |
| `UMBRACO_CLIENT_SECRET` | `--umbraco-client-secret` | OAuth client secret |
| `UMBRACO_BASE_URL` | `--umbraco-base-url` | Umbraco instance URL |
| `UMBRACO_EXPECTED_MAJOR` | `--umbraco-expected-major` | Override the Umbraco major this server expects (normally leave unset) |

### Tool Filtering

| Variable | CLI Flag | Purpose |
|---|---|---|
| `UMBRACO_TOOL_MODES` | `--umbraco-tool-modes` | Enable tool modes (comma-separated) |
| `UMBRACO_INCLUDE_TOOL_COLLECTIONS` | `--umbraco-include-tool-collections` | Include only these collections |
| `UMBRACO_EXCLUDE_TOOL_COLLECTIONS` | `--umbraco-exclude-tool-collections` | Exclude these collections |
| `UMBRACO_INCLUDE_SLICES` | `--umbraco-include-slices` | Include only these slices |
| `UMBRACO_EXCLUDE_SLICES` | `--umbraco-exclude-slices` | Exclude these slices |
| `UMBRACO_INCLUDE_TOOLS` | `--umbraco-include-tools` | Include only these named tools |
| `UMBRACO_EXCLUDE_TOOLS` | `--umbraco-exclude-tools` | Exclude these named tools |
| `UMBRACO_READONLY` | `--umbraco-readonly` | Block all write operations |
| `DISABLE_MCP_CHAINING` | `--disable-mcp-chaining` | Disable CMS MCP server chaining |

### Modes

Modes are named groups that enable related collections together. Set `UMBRACO_TOOL_MODES` to one or more mode names:

| Mode | Collections |
|---|---|
| `ab-testing` | `ab-test`, `ab-test-project`, `ab-test-variant` |
| `analytics` | `analytics`, `reporting`, `statistics`, `search-terms`, `heatmaps` |
| `personalization` | `persona`, `segments`, `applied-personalization`, `customer-journey` |
| `campaigns` | `campaigns`, `campaign-group`, `goal`, `goals`, `annotations` |
| `scoring` | `content-scoring`, `referral-scoring`, `referral-group` |
| `profiles` | `profile` |
| `administration` | `configuration`, `main-switch`, `package`, `cultures`, `content-types`, `document-type-permissions`, `data-cleanup`, `traffic-filter`, `suspicious-activity`, `start-page` |

### Collections

| Collection | Tools | Description |
|---|---|---|
| `ab-test` | 15 | A/B test CRUD, start/stop/end, archive, unschedule, pages, runtime indication, view model |
| `ab-test-project` | 6 | A/B test project CRUD and details |
| `ab-test-variant` | 7 | Variants: create, disable, details, segment lookup |
| `analytics` | 3 | Analytics distinct values, ad-hoc query endpoint and rendered segments |
| `annotations` | 6 | Global and page annotations CRUD |
| `applied-personalization` | 6 | Apply personalization to content and segments |
| `campaign-group` | 6 | Campaign groups, scored / unscored, visitors |
| `campaigns` | 1 | Campaign overview |
| `configuration` | 1 | Engage configuration |
| `content-scoring` | 6 | Content scoring + customer journey / persona import/export |
| `content-types` | 2 | Content type metadata for segmented properties |
| `cultures` | 1 | Cultures supported by Engage |
| `customer-journey` | 7 | Customer journey CRUD, lock/unlock |
| `data-cleanup` | 3 | Data cleanup runs and logs |
| `document-type-permissions` | 3 | Document-type-level Engage permissions |
| `goal` | 4 | Goal types and goal details |
| `goals` | 2 | Goal listing (main and all) |
| `heatmaps` | 2 | Heatmap variants and scroll heatmap generation |
| `main-switch` | 3 | Engage main switch state and toggling |
| `package` | 1 | Engage package metadata |
| `persona` | 7 | Persona CRUD, lock/unlock, details |
| `profile` | 17 | Visitor profiles: details, sessions, page events, statistics, export |
| `referral-group` | 5 | Referral groups, visitors, CRUD |
| `referral-scoring` | 2 | Mark referrals as scored / unscored |
| `reporting` | 6 | Reporting generation, segment and goal performance |
| `search-terms` | 1 | Search terms report |
| `segments` | 7 | Segments CRUD, priority, locations, editable segments |
| `start-page` | 1 | Engage start-page setup status |
| `statistics` | 1 | Overall Engage statistics |
| `suspicious-activity` | 1 | Suspicious activity overview |
| `traffic-filter` | 5 | Traffic filter CRUD |

### Slices

Slices filter tools by operation type. Use `UMBRACO_INCLUDE_SLICES` or `UMBRACO_EXCLUDE_SLICES` with values like `create`, `read`, `update`, `delete`, `list`, `search`, and `other`.

For example, `UMBRACO_INCLUDE_SLICES=read,list` registers only read and list tools.

## CMS MCP Server Chaining

This server automatically chains to the [Umbraco CMS MCP server](https://www.npmjs.com/package/@umbraco-cms/mcp-dev), sharing the same API user credentials. All CMS tools are proxied with a `cms--` prefix (e.g. `cms--get-document`, `cms--get-media-root`).

This means your AI agent can work with both Engage and CMS content in a single conversation without needing to configure two separate MCP servers. Any mode, collection, and slice filter configuration is passed through to the chained server.

To disable chaining, set `DISABLE_MCP_CHAINING=true`.

The hosted (Cloudflare Worker) server chains the same CMS tools, with the same `cms--` prefix,
in-process rather than as a subprocess, using the signed-in backoffice user's token. By default
its consent screen has no tool choices, as in the CMS editor MCP, and every Engage and CMS tool is
available. Set `ENABLE_CONSENT_TOOL_SELECTION=true` on the Worker to let users pick tool groups.
There the CMS tools are **opt-in**: the CMS groups have their own section, and only the ones
ticked are added. If you tick only CMS groups, tick the Engage groups you want too, or the Engage
tools are left out. `DISABLE_MCP_CHAINING=true` on the Worker leaves the CMS tools out, as it
does over stdio.

## License

MIT
