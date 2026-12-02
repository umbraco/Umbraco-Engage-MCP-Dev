import {
  withStandardDecorators,
  executeGetApiCall,
  CAPTURE_RAW_HTTP_RESPONSE,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import { z } from "zod";
import { postAbTestUnscheduleResponse } from "../../../api/generated/umbracoEngageManagementApi.zod.js";
import type { getUmbracoEngageManagementAPI } from "../../../api/generated/umbracoEngageManagementApi.js";

type ApiClient = ReturnType<typeof getUmbracoEngageManagementAPI>;

// The generated schema marks `unique` optional, but the real API treats a
// missing one as the all-zero guid (confirmed against Engage 19.0.0-rc2) -
// required here so a caller gets a schema error instead.
const inputSchema = z.object({
  unique: z
    .uuid()
    .describe("The Scheduled A/B test's `unique` guid (from post-ab-test's response, or get-ab-test-all)."),
});
const outputSchema = postAbTestUnscheduleResponse;

const tool: ToolDefinition<typeof inputSchema.shape, typeof outputSchema> = {
  name: "post-ab-test-unschedule",
  description:
    "Cancel a Scheduled A/B test's planned start: clears its startTime and returns it to Draft, so it can be edited, rescheduled (post-ab-test-start) or deleted again. Only works on a test whose status is Scheduled (a future startTime set by post-ab-test-start) - a Draft, Running, Stopped or Completed test is rejected; use post-ab-test-end to stop a test that is already Running. Returns the updated test under `test`. Rejections (unknown test, wrong status) come back as HTTP 200 with `test: null` and `validationResults.isValid: false` rather than an error result - check `validationResults`.",
  inputSchema: inputSchema.shape,
  outputSchema,
  slices: ["update"],
  annotations: { destructiveHint: false, idempotentHint: true },
  handler: async (params) => {
    return executeGetApiCall<ReturnType<ApiClient["postAbTestUnschedule"]>, ApiClient>(
      (client) => client.postAbTestUnschedule(params, CAPTURE_RAW_HTTP_RESPONSE),
    );
  },
};

export default withStandardDecorators(tool);
