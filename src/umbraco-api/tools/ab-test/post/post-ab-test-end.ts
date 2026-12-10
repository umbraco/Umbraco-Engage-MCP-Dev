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

// The generated schema lets `status` be any AbTestStatus, but Engage only
// accepts Stopped/Completed as end states, so `status` is narrowed here.
// Engage 19.0.0 made `onCompleteAction` a required query param (rc2 had it
// optional); it stays optional for callers and defaults to Nothing, which
// leaves the page content untouched.
const inputSchema = z.object({
  unique: z
    .uuid()
    .describe("The A/B test's `unique` guid (from post-ab-test's response, or get-ab-test-all)."),
  status: z
    .enum(["Stopped", "Completed"])
    .describe(
      "The end state. Stopped halts a Running test without picking a winner (it can still be completed later). Completed finishes a Running or Stopped test for good, optionally with a winner.",
    ),
  winnerKey: z
    .uuid()
    .optional()
    .describe(
      "Only with status Completed: the `unique` of the winning variant (from get-ab-test-view-model's `variants`). Must be one of this test's own variants. Omit to complete without declaring a winner.",
    ),
  onCompleteAction: postAbTestEndQueryParams.shape.onCompleteAction.optional().describe(
    "Only with status Completed and a winnerKey: what Engage does with the winning variant's content on the page - Nothing (leave the page as it is), Publish (apply it and publish), or Draft (apply it as an unpublished draft). Omit or use Nothing to leave content untouched.",
  ),
});
const outputSchema = postAbTestEndResponse;

const tool: ToolDefinition<typeof inputSchema.shape, typeof outputSchema> = {
  name: "post-ab-test-end",
  description:
    "End an A/B test: stop a Running test (status Stopped), or complete a Running or Stopped test (status Completed), optionally declaring the winning variant. This is Engage's own end/select-winner action. It cannot be undone: a stopped or completed test can't be restarted, and Engage only deletes Draft or Scheduled tests, so an ended test can afterwards only be archived (post-ab-test-archive). Draft and Scheduled tests can't be ended - use post-ab-test-unschedule or delete-ab-test for those. Returns the updated test under `test`. Rejections (unknown test, a transition the current status doesn't allow, a winnerKey that isn't one of the test's variants) come back as HTTP 200 with `test: null` and `validationResults.isValid: false` rather than an error result - check `validationResults`.",
  inputSchema: inputSchema.shape,
  outputSchema,
  slices: ["update"],
  annotations: { destructiveHint: true, idempotentHint: true },
  handler: async (params) => {
    return executeGetApiCall<ReturnType<ApiClient["postAbTestEnd"]>, ApiClient>(
      (client) =>
        client.postAbTestEnd(
          { ...params, onCompleteAction: params.onCompleteAction ?? "Nothing" },
          CAPTURE_RAW_HTTP_RESPONSE,
        ),
    );
  },
};

export default withStandardDecorators(tool);
