import {
  withStandardDecorators,
  executeGetApiCall,
  CAPTURE_RAW_HTTP_RESPONSE,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import { z } from "zod";
import { postAbTestArchiveResponse } from "../../../api/generated/umbracoEngageManagementApi.zod.js";
import type { getUmbracoEngageManagementAPI } from "../../../api/generated/umbracoEngageManagementApi.js";

type ApiClient = ReturnType<typeof getUmbracoEngageManagementAPI>;

// The generated schema marks both query params optional, but the real API
// treats a missing `unique` as the all-zero guid ("No AbTest exists with key
// 00000000-...") and a missing `archived` as false (confirmed against Engage
// 19.0.0-rc2) - both required here so a caller can't unarchive by accident.
const inputSchema = z.object({
  unique: z
    .uuid()
    .describe("The A/B test's `unique` guid (from post-ab-test's response, or get-ab-test-all)."),
  archived: z
    .boolean()
    .describe("true to archive the test, false to restore an archived test."),
});
const outputSchema = postAbTestArchiveResponse;

const tool: ToolDefinition<typeof inputSchema.shape, typeof outputSchema> = {
  name: "post-ab-test-archive",
  description:
    "Archive (or unarchive) a finished A/B test, hiding it from the active A/B test overview without deleting it. Only tests whose status is Stopped or Completed can be archived - use post-ab-test-end (or post-ab-test-stop) first; a Draft, Scheduled or Running test is rejected. Archiving changes nothing else about the test (status, results and winner stay as they were) and is reversible with `archived: false`; check get-ab-test-view-model's `isArchived` to see the current state. Returns HTTP 200 with { isValid: false, errors: [...] } (not an error result) when the test doesn't exist or can't be archived - check `isValid`.",
  inputSchema: inputSchema.shape,
  outputSchema,
  slices: ["update"],
  annotations: { destructiveHint: false, idempotentHint: true },
  handler: async (params) => {
    return executeGetApiCall<ReturnType<ApiClient["postAbTestArchive"]>, ApiClient>(
      (client) => client.postAbTestArchive(params, CAPTURE_RAW_HTTP_RESPONSE),
    );
  },
};

export default withStandardDecorators(tool);
