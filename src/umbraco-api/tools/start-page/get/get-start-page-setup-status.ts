import {
  withStandardDecorators,
  executeGetApiCall,
  CAPTURE_RAW_HTTP_RESPONSE,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import { z } from "zod";
import { getStartPageSetupStatusResponse } from "../../../api/generated/umbracoEngageManagementApi.zod.js";
import type { getUmbracoEngageManagementAPI } from "../../../api/generated/umbracoEngageManagementApi.js";

type ApiClient = ReturnType<typeof getUmbracoEngageManagementAPI>;

const inputSchema = z.object({});
const outputSchema = getStartPageSetupStatusResponse;

const tool: ToolDefinition<typeof inputSchema.shape, typeof outputSchema> = {
  name: "get-start-page-setup-status",
  description:
    "Check how far this Umbraco Engage installation has been set up - the checklist on Engage's start page. Returns one boolean per step: `pageviewRecorded` (the tracking has recorded at least one pageview), `segmentExists`, `goalExists`, `abTestExists` and `personalizationExists` (at least one of each has been created). Use it to tell whether Engage is collecting data yet and which features are still unused, before suggesting next steps.",
  inputSchema: inputSchema.shape,
  outputSchema,
  slices: ["read"],
  annotations: { readOnlyHint: true },
  handler: async () => {
    return executeGetApiCall<ReturnType<ApiClient["getStartPageSetupStatus"]>, ApiClient>(
      (client) => client.getStartPageSetupStatus(CAPTURE_RAW_HTTP_RESPONSE),
    );
  },
};

export default withStandardDecorators(tool);
