import {
  withStandardDecorators,
  executeGetApiCall,
  CAPTURE_RAW_HTTP_RESPONSE,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import { z } from "zod";
import {
  postAbTestEndQueryParams,
  postAbTestEndResponse,
} from "../../../api/generated/umbracoEngageManagementApi.zod.js";
import type { getUmbracoEngageManagementAPI } from "../../../api/generated/umbracoEngageManagementApi.js";

type ApiClient = ReturnType<typeof getUmbracoEngageManagementAPI>;

// Engage 18.3.2 requires the `onCompleteAction` query param; it stays optional
// for callers and defaults to Nothing, which leaves the page content untouched.
const inputSchema = z.object({
  unique: z
    .uuid()
    .describe("The real, existing A/B test's `unique` guid (from post-ab-test's response, or get-ab-test-all)."),
  status: z.enum(["Stopped", "Completed"]).describe(
    "The status to end the test with: `Stopped` (halted, no winner chosen) or `Completed` (finished, usually with a `winnerKey`).",
  ),
  winnerKey: z
    .uuid()
    .optional()
    .describe("The `unique` of the winning variant (from get-ab-test-variant-all / get-ab-test-view-model). Used when status is `Completed`."),
  onCompleteAction: postAbTestEndQueryParams.shape.onCompleteAction.optional().describe(
    "What to do with the winning variant's page when completing: `Nothing` (the default), `Publish` or `Draft`.",
  ),
});
const outputSchema = postAbTestEndResponse;

const tool: ToolDefinition<typeof inputSchema.shape, typeof outputSchema> = {
  name: "post-ab-test-end",
  description:
    "End an A/B test through Engage's dedicated end endpoint, optionally choosing a winning variant and what to do with it. Requires Umbraco Engage 18.3.0 or later. Unlike post-ab-test-stop (which resubmits the whole test through the save endpoint and needs the page uniques again), this takes just the test, the final `status` and the optional winner. Only a started test can be ended (a Draft test is refused). Engage reports a refusal (or a `unique` that matches no test) in `validationResults` rather than as an HTTP error, so always check `validationResults.isValid` and `errors`; `test` is null when refused.",
  inputSchema: inputSchema.shape,
  outputSchema,
  slices: ["update"],
  annotations: { destructiveHint: true, idempotentHint: false },
  handler: async (params) => {
    return executeGetApiCall<ReturnType<ApiClient["postAbTestEnd"]>, ApiClient>(
      (client) =>
        client.postAbTestEnd(
          {
            unique: params.unique,
            status: params.status,
            winnerKey: params.winnerKey,
            onCompleteAction: params.onCompleteAction ?? "Nothing",
          },
          CAPTURE_RAW_HTTP_RESPONSE,
        ),
    );
  },
};

export default withStandardDecorators(tool);
