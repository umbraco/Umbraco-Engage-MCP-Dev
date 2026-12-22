#!/usr/bin/env node
/**
 * MCP Server Entry Point
 *
 * This file sets up and starts the MCP server.
 * Customize this to add your tool collections.
 */

import "dotenv/config";
import { McpServer, type ToolCallback } from "@modelcontextprotocol/sdk/server/mcp.js";
import packageJson from "../package.json" with { type: "json" };
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  configureApiClient,
  initializeUmbracoFetch,
  createToolAnnotations,
  getRegisteredOutputSchema,
  discoverProxiedTools,
  parseProxiedToolName,
  createCollectionConfigLoader,
  shouldIncludeTool,
  handleCliCommands,
  checkUmbracoVersion,
  configureVersionCheckHook,
  getVersionCheckMessage,
  jsonSchemaObjectToZodObject,
  useDraft202012ToolSchemas,
  UmbracoManagementClient,
  CAPTURE_RAW_HTTP_RESPONSE,
  SERVER_INFORMATION_PATH,
  type CollectionConfiguration,
  type HttpResponse,
} from "@umbraco-cms/mcp-server-sdk";

// Import the Orval-generated API client
import { getUmbracoEngageManagementAPI } from "./umbraco-api/api/generated/umbracoEngageManagementApi.js";

// Import tool collections
import chainedCollection from "./umbraco-api/tools/chained/index.js";
import packageCollection from "./umbraco-api/tools/package/index.js";
import abTestCollection from "./umbraco-api/tools/ab-test/index.js";
import abTestProjectCollection from "./umbraco-api/tools/ab-test-project/index.js";
import abTestVariantCollection from "./umbraco-api/tools/ab-test-variant/index.js";
import analyticsCollection from "./umbraco-api/tools/analytics/index.js";
import annotationsCollection from "./umbraco-api/tools/annotations/index.js";
import appliedPersonalizationCollection from "./umbraco-api/tools/applied-personalization/index.js";
import campaignGroupCollection from "./umbraco-api/tools/campaign-group/index.js";
import campaignsCollection from "./umbraco-api/tools/campaigns/index.js";
import configurationCollection from "./umbraco-api/tools/configuration/index.js";
import contentScoringCollection from "./umbraco-api/tools/content-scoring/index.js";
import contentTypesCollection from "./umbraco-api/tools/content-types/index.js";
import culturesCollection from "./umbraco-api/tools/cultures/index.js";
import customerJourneyCollection from "./umbraco-api/tools/customer-journey/index.js";
import dataCleanupCollection from "./umbraco-api/tools/data-cleanup/index.js";
import documentTypePermissionsCollection from "./umbraco-api/tools/document-type-permissions/index.js";
import goalCollection from "./umbraco-api/tools/goal/index.js";
import goalsCollection from "./umbraco-api/tools/goals/index.js";
import heatmapsCollection from "./umbraco-api/tools/heatmaps/index.js";
import mainSwitchCollection from "./umbraco-api/tools/main-switch/index.js";
import personaCollection from "./umbraco-api/tools/persona/index.js";
import profileCollection from "./umbraco-api/tools/profile/index.js";
import referralGroupCollection from "./umbraco-api/tools/referral-group/index.js";
import referralScoringCollection from "./umbraco-api/tools/referral-scoring/index.js";
import reportingCollection from "./umbraco-api/tools/reporting/index.js";
import searchTermsCollection from "./umbraco-api/tools/search-terms/index.js";
import segmentsCollection from "./umbraco-api/tools/segments/index.js";
import startPageCollection from "./umbraco-api/tools/start-page/index.js";
import statisticsCollection from "./umbraco-api/tools/statistics/index.js";
import suspiciousActivityCollection from "./umbraco-api/tools/suspicious-activity/index.js";
import trafficFilterCollection from "./umbraco-api/tools/traffic-filter/index.js";

// Import MCP client manager (for chaining to other MCP servers)
import { mcpClientManager } from "./umbraco-api/mcp-client.js";

// Import MCP server chain configuration
import { mcpServers, configureChainedServerAuth } from "./config/mcp-servers.js";

// Import registries for tool filtering
import {
  allModes,
  allModeNames,
  allSliceNames,
  loadServerConfig,
  clearConfigCache,
  UMBRACO_TARGET_MAJOR,
} from "./config/index.js";
import {
  checkEngageVersion,
  readInstalledEngageVersion,
  engageVersionWarning,
  guardVersionSensitiveHandler,
  ENGAGE_VERSION_NOT_CHECKED,
} from "./config/engage-version-guard.js";

// Configure the API client for use with toolkit helpers
// This connects your generated Orval client to executeGetApiCall, executeVoidApiCall, etc.
configureApiClient(() => getUmbracoEngageManagementAPI());

// Clear config cache to ensure fresh config for each server start
clearConfigCache();

// Load server configuration (credentials and filtering settings). This is what loads an
// `--env <file>` and reads `--umbraco-*` CLI flags, so credentials must come from it rather
// than from process.env before it (umbraco/Umbraco-Engage-MCP-Dev#180).
const serverConfig = await loadServerConfig(true);

// Initialize the SDK's fetch client for real Umbraco API calls.
// This enables the Orval-generated client to authenticate via client_credentials.
// Precedence (resolved by loadServerConfig): --umbraco-* CLI flag, then the environment,
// which an explicit --env file overrides and ./.env only fills in.
const { auth } = serverConfig.umbraco;
const baseUrl = auth.baseUrl;
const clientId = auth.clientId;
const clientSecret = auth.clientSecret;
if (clientId) {
  if (!baseUrl) {
    console.error("Error: UMBRACO_BASE_URL is required");
    process.exit(1);
  }
  initializeUmbracoFetch({ baseUrl, clientId, clientSecret });
}

// The chained CMS server authenticates with the same credentials.
configureChainedServerAuth({ baseUrl, clientId, clientSecret });

// ============================================================================
// Version Check
// ============================================================================
//
// Verify the connected Umbraco major matches the major this server's tools
// were generated against: `UMBRACO_TARGET_MAJOR` in
// `config/umbraco-target.generated.ts`, which `npm run generate` reads from
// the Umbraco instance in `.env`. `UMBRACO_EXPECTED_MAJOR` /
// `--umbraco-expected-major` overrides it for a deliberate mismatch.
//
// `configureVersionCheckHook()` makes a mismatch block the first tool call
// with the warning until the user retries; `getVersionCheckMessage()` folds
// the same warning into the server's `instructions`. Skipped when no client
// credentials are configured, so CLI introspection never calls the network.
if (clientId) {
  await checkUmbracoVersion({
    mcpVersion: packageJson.version,
    expectedUmbracoMajor: serverConfig.custom.expectedUmbracoMajor ?? UMBRACO_TARGET_MAJOR,
    client: {
      getServerInformation: async () => {
        const response = (await UmbracoManagementClient<{ version: string }>(
          { url: SERVER_INFORMATION_PATH, method: "GET" },
          CAPTURE_RAW_HTTP_RESPONSE,
        )) as unknown as HttpResponse<{ version: string }>;
        return { version: response.data.version };
      },
    },
  });
  configureVersionCheckHook();
}

const versionCheckMessage = getVersionCheckMessage();

// ============================================================================
// Tool Filtering Setup
// ============================================================================

// Create collection config loader with our registries
const configLoader = createCollectionConfigLoader({
  modeRegistry: allModes,
  allModeNames,
  allSliceNames,
});

// Load filtering configuration from server config
const filterConfig: CollectionConfiguration = configLoader.loadFromConfig(serverConfig.umbraco);

// ============================================================================
// CLI Introspection (runs before server start, exits immediately)
// ============================================================================

const collections = [
  chainedCollection,
  packageCollection,
  abTestCollection,
  abTestProjectCollection,
  abTestVariantCollection,
  analyticsCollection,
  annotationsCollection,
  appliedPersonalizationCollection,
  campaignGroupCollection,
  campaignsCollection,
  configurationCollection,
  contentScoringCollection,
  contentTypesCollection,
  culturesCollection,
  customerJourneyCollection,
  dataCleanupCollection,
  documentTypePermissionsCollection,
  goalCollection,
  goalsCollection,
  heatmapsCollection,
  mainSwitchCollection,
  personaCollection,
  profileCollection,
  referralGroupCollection,
  referralScoringCollection,
  reportingCollection,
  searchTermsCollection,
  segmentsCollection,
  startPageCollection,
  statisticsCollection,
  suspiciousActivityCollection,
  trafficFilterCollection,
];

// handleCliCommands checks --list-tools, --describe-tool, --generate-context, --call.
// If any flag is set it prints output and calls process.exit(0).
// Otherwise it returns and the server continues to start.
await handleCliCommands(collections, {
  cliFlags: serverConfig.cliFlags,
  serverName: "umbraco-engage-mcp",
  serverVersion: packageJson.version,
  filterConfig,
  serverConfig: serverConfig.umbraco,
});

// ============================================================================
// Engage Version Check
// ============================================================================
//
// Runs after the CLI commands so `--list-tools` and friends stay offline.
// Reads the installed Umbraco Engage version (the endpoint `get-package`
// uses) under a 5 s deadline and compares it with `MIN_ENGAGE_VERSION`
// (`config/engage-version.ts`). On an older Engage it warns on stderr and in
// the server's `instructions`, and every call to a version-sensitive tool
// returns an error naming the required version (see the registration loop
// below). Fails open: if the version can't be read, nothing is blocked.
// Skipped when no client credentials are configured.
const engageVersionStatus = clientId
  ? await checkEngageVersion({ readVersion: readInstalledEngageVersion })
  : ENGAGE_VERSION_NOT_CHECKED;

// ============================================================================
// MCP Server Setup
// ============================================================================

// Create MCP server.
// Pass an optional `instructions` string in the second argument to send
// server-level guidance to clients during `initialize`. Most clients fold
// this into the model's system prompt, so it applies implicitly without
// per-tool repetition. Mirror the same value in `worker.ts` so stdio and
// hosted deployments behave consistently.
//
// Here it surfaces the Umbraco-major mismatch warning and the Engage version
// warning when either was detected (no instructions otherwise). Extend the
// list if you also want custom guidance, e.g. "Refer to items by name, not by ID."
const instructions = [versionCheckMessage, engageVersionWarning(engageVersionStatus)]
  .filter(Boolean)
  .join("\n\n");
const server = new McpServer(
  { name: "umbraco-engage-mcp", version: packageJson.version },
  instructions ? { instructions } : undefined,
);

// ============================================================================
// Register Tools with Filtering
// ============================================================================

let registeredToolCount = 0;

for (const collection of collections) {
  const collectionName = collection.metadata.name;

  // Get tools for current user (pass user context if needed)
  const tools = collection.tools({});

  for (const tool of tools) {
    // Check if tool should be included based on filtering config
    if (!shouldIncludeTool(tool, { collectionName, config: filterConfig })) {
      continue;
    }

    // Build annotations from tool definition
    const annotations = createToolAnnotations(tool);

    // Register tool with MCP server using registerTool API
    server.registerTool(tool.name, {
      description: tool.description,
      inputSchema: tool.inputSchema,
      // In dry-run, a mutation tool returns a preview rather than its real
      // result, so its outputSchema must not be advertised (or enforced).
      outputSchema: getRegisteredOutputSchema(tool),
      annotations,
    }, guardVersionSensitiveHandler(tool, engageVersionStatus) as ToolCallback<typeof tool.inputSchema>);

    registeredToolCount++;
  }
}

// Start the server
async function main() {
  // Discover and register proxied tools from chained MCP servers
  // Skip if chaining is disabled via config (DISABLE_MCP_CHAINING=true)
  const chainingEnabled = mcpServers.length > 0 && !serverConfig.custom.disableMcpChaining;

  if (chainingEnabled) {
    try {
      const proxiedTools = await discoverProxiedTools(mcpClientManager);

      for (const pt of proxiedTools) {
        // Convert the chained server's JSON Schema inputSchema into a real
        // Zod schema so the calling client learns the tool's actual
        // parameters instead of an empty object.
        server.registerTool(
          pt.prefixedName,
          {
            description: `[Proxied from ${pt.serverName}] ${pt.originalTool.description || "No description"}`,
            inputSchema: jsonSchemaObjectToZodObject(pt.originalTool.inputSchema),
          },
          async (args: unknown): Promise<CallToolResult> => {
            const { serverName, toolName } = parseProxiedToolName(pt.prefixedName);
            // jsonSchemaObjectToZodObject returns ZodTypeAny, so registerTool
            // types args as unknown; the schema is always a z.object.
            const result = await mcpClientManager.callTool(serverName, toolName, args as Record<string, unknown>);
            return result as CallToolResult;
          },
        );
      }

      if (proxiedTools.length > 0) {
        console.error(`Registered ${proxiedTools.length} proxied tool(s) from chained MCP servers`);
      }
    } catch (error) {
      console.error("Warning: Failed to discover proxied tools:", error);
      // Continue without proxied tools - local tools still work
    }
  }

  // Called once, after every registerTool call above (main collections at
  // module load, chained tools just above) has completed - McpServer only
  // advertises the "tools" capability required to override ListTools at
  // all once at least one tool has actually been registered.
  useDraft202012ToolSchemas(server);

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`MCP Server started with ${registeredToolCount} tool(s) from ${collections.length} collection(s)`);
}

// Cleanup on shutdown
process.on("SIGINT", async () => {
  await mcpClientManager.disconnectAll();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await mcpClientManager.disconnectAll();
  process.exit(0);
});

main().catch((error) => {
  console.error("Failed to start MCP server:", error);
  process.exit(1);
});
