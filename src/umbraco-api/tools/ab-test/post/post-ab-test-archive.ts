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

const inputSchema = z.object({
  unique: z
    .uuid()
    .describe("The real, existing A/B test's `unique` guid (from post-ab-test's response, or get-ab-test-all)."),
  archived: z
    .boolean()
    .describe("true archives the test, false restores a previously archived test."),
});
const outputSchema = postAbTestArchiveResponse;

const tool: ToolDefinition<typeof inputSchema.shape, typeof outputSchema> = {
  name: "post-ab-test-archive",
  description:
    "Archive or restore an existing A/B test (sets its `isArchived` flag). Requires Umbraco Engage 18.3.0 or later. Engage only archives tests whose status is Stopped or Completed. It reports a refusal (a Draft, Scheduled or Running test, or a `unique` that matches no test) in the returned validation result rather than as an HTTP error, so always check `isValid` and `errors`.",
  inputSchema: inputSchema.shape,
  outputSchema,
  slices: ["update"],
  annotations: { destructiveHint: false, idempotentHint: true },
  handler: async (params) => {
    return executeGetApiCall<ReturnType<ApiClient["postAbTestArchive"]>, ApiClient>(
      (client) =>
        client.postAbTestArchive(
          { unique: params.unique, archived: params.archived },
          CAPTURE_RAW_HTTP_RESPONSE,
        ),
    );
  },
};

export default withStandardDecorators(tool);
