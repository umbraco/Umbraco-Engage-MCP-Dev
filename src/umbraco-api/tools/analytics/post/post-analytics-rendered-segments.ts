import {
  withStandardDecorators,
  executeGetApiCall,
  CAPTURE_RAW_HTTP_RESPONSE,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import { z } from "zod";
import {
  postAnalyticsRenderedSegmentsBody,
  postAnalyticsRenderedSegmentsResponse,
} from "../../../api/generated/umbracoEngageManagementApi.zod.js";
import type { getUmbracoEngageManagementAPI } from "../../../api/generated/umbracoEngageManagementApi.js";

type ApiClient = ReturnType<typeof getUmbracoEngageManagementAPI>;
type FullBody = z.infer<typeof postAnalyticsRenderedSegmentsBody>;

// The endpoint takes the full analytics query body, but Engage 19.0.0-rc2
// answers anything other than the two exact queries the backoffice's
// "Rendered segments" panel sends with 400 "Only the Rendered segments table
// and chart queries are supported here." (confirmed against the live server,
// and against the panel's own query config in Engage's backoffice bundle):
//   table: metrics [pageviews], dimensions [pageviewAppliedSegmentId,
//          pageviewAppliedSegmentName], and the filter MUST contain
//          pageviewAppliedSegmentName!~'(deleted segment:'
//   chart: metrics [pageviews], dimensions [date, pageviewAppliedSegmentName],
//          and that filter must NOT be present
// Other metrics, other date groupings (week/month/hour) and reordered
// dimensions are all rejected. So the tool only asks which of the two views
// is wanted and builds the body itself; the optional page filter uses the
// same NodeId/NodeCulture clauses the backoffice appends.
const TABLE_DIMENSIONS: FullBody["dimensions"] = ["pageviewAppliedSegmentId", "pageviewAppliedSegmentName"];
const CHART_DIMENSIONS: FullBody["dimensions"] = ["date", "pageviewAppliedSegmentName"];
const EXCLUDE_DELETED_SEGMENTS = "pageviewAppliedSegmentName!~'(deleted segment:'";

const inputSchema = z.object({
  view: z
    .enum(["table", "chart"])
    .default("table")
    .describe(
      "table: one row per segment that was rendered - [segment id, segment name, pageviews] - with deleted segments left out. chart: one row per day and segment - [date, segment name, pageviews] - for a time series.",
    ),
  startDate: postAnalyticsRenderedSegmentsBody.shape.startDate.describe(
    "ISO 8601 datetime, e.g. 2026-01-01T00:00:00Z",
  ),
  endDate: postAnalyticsRenderedSegmentsBody.shape.endDate.describe(
    "ISO 8601 datetime, e.g. 2026-01-31T23:59:59Z",
  ),
  pageUnique: z
    .uuid()
    .optional()
    .describe("Limit to pageviews of this content page (its document key). Omit for the whole site."),
  includeSubpages: z
    .boolean()
    .default(false)
    .describe("With pageUnique: also count pageviews of the page's descendants."),
  culture: z
    .string()
    // It goes into Engage's filter expression verbatim, so only a locale
    // shape is accepted (no quotes or separators).
    .regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, "Expected a culture code such as en-US.")
    .optional()
    .describe("With pageUnique: limit to one culture of the page, e.g. en-US."),
  page: z.int().min(1).default(1).describe("table view only: 1-based page of rows to return."),
  pageSize: z.int().min(1).max(500).default(25).describe("table view only: rows per page."),
});
const outputSchema = postAnalyticsRenderedSegmentsResponse;

const tool: ToolDefinition<typeof inputSchema.shape, typeof outputSchema> = {
  name: "post-analytics-rendered-segments",
  description:
    "Report which personalization segments were actually rendered (applied) to visitors over a date range, and how many pageviews each got - Engage's 'Rendered segments' analytics panel, site-wide or for one page. Use view 'table' for a per-segment total, 'chart' for a per-day breakdown. Unlike post-analytics-query, metrics and dimensions are fixed by Engage for this report and can't be chosen. Returns a table (`columns` + `rows`); empty `rows` means nothing was rendered in the range. Despite the POST verb, this is a read-only report.",
  inputSchema: inputSchema.shape,
  outputSchema,
  slices: ["search"],
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
  handler: async (params) => {
    const isTable = params.view === "table";
    const filters = isTable ? [EXCLUDE_DELETED_SEGMENTS] : [];
    if (params.pageUnique) {
      filters.push(`NodeId=='${params.pageUnique}${params.includeSubpages ? "+" : ""}'`);
      if (params.culture) filters.push(`NodeCulture=='${params.culture}'`);
    }
    const dimensions = isTable ? TABLE_DIMENSIONS : CHART_DIMENSIONS;
    const body: FullBody = {
      startDate: params.startDate,
      endDate: params.endDate,
      metrics: ["pageviews"],
      dimensions,
      filter: filters.length ? filters.join(";") : null,
      realtime: true,
      sort: dimensions[0],
      ascending: true,
      includeSubpages: params.includeSubpages,
      paging: isTable ? { page: params.page, pageSize: params.pageSize, includeTotals: false } : null,
    };
    return executeGetApiCall<ReturnType<ApiClient["postAnalyticsRenderedSegments"]>, ApiClient>(
      (client) => client.postAnalyticsRenderedSegments(body, CAPTURE_RAW_HTTP_RESPONSE),
    );
  },
};

export default withStandardDecorators(tool);
