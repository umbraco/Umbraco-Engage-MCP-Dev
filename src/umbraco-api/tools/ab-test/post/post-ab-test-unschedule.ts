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

const inputSchema = z.object({
  unique: z
    .uuid()
    .describe("The real, existing A/B test's `unique` guid (from post-ab-test's response, or get-ab-test-all)."),
});
const outputSchema = postAbTestUnscheduleResponse;

const tool: ToolDefinition<typeof inputSchema.shape, typeof outputSchema> = {
  name: "post-ab-test-unschedule",
  description:
    "Cancel the scheduled start of an A/B test so it goes back to Draft, using Engage's dedicated unschedule endpoint. Requires Umbraco Engage 18.3.0 or later. Only a test whose status is Scheduled (start time in the future) can be unscheduled; the returned `test` then has status Draft and no start time. Engage reports a refusal (a Draft, Running or Stopped test, or a `unique` that matches no test) in `validationResults` rather than as an HTTP error, so always check `validationResults.isValid` and `errors`.",
  inputSchema: inputSchema.shape,
  outputSchema,
  slices: ["update"],
  annotations: { destructiveHint: false, idempotentHint: true },
  handler: async (params) => {
    return executeGetApiCall<ReturnType<ApiClient["postAbTestUnschedule"]>, ApiClient>(
      (client) => client.postAbTestUnschedule({ unique: params.unique }, CAPTURE_RAW_HTTP_RESPONSE),
    );
  },
};

export default withStandardDecorators(tool);
