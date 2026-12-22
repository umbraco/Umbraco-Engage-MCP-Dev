import {
  withStandardDecorators,
  createToolResult,
  createToolResultError,
  getApiClient,
  CAPTURE_RAW_HTTP_RESPONSE,
  type HttpResponse,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import { z } from "zod";
import {
  getSegmentsEditableSegmentsQueryParams,
  getSegmentsEditableSegmentsResponse,
} from "../../../api/generated/umbracoEngageManagementApi.zod.js";
import type {
  getUmbracoEngageManagementAPI,
  EngageSegmentModel,
} from "../../../api/generated/umbracoEngageManagementApi.js";

type ApiClient = ReturnType<typeof getUmbracoEngageManagementAPI>;

// The generated schema marks every param optional, but Engage 19.0.0-rc2
// answers a missing or empty contentType/entityType with a 400 validation
// error. Against the live server, `id` is what scopes the result: a real
// document key returns only that page's segments, while an unknown or
// missing id returns every editable segment on the site. contentType and
// entityType are only required to be non-empty (the backoffice sends the
// document type's unique and the entity type, e.g. "document").
//
// The endpoint pages with skip/take but returns a bare array with no total,
// so the SDK's cursor pagination (which needs a total) could never offer a
// next page. The tool fetches every page itself instead and returns them all.
const PAGE_SIZE = 100;
const MAX_PAGES = 50;
const inputSchema = z.object({
  id: getSegmentsEditableSegmentsQueryParams.shape.id.describe(
    "The content item's key (document unique guid). Returns only the segments editors can create segment variants of for this page. Omit (or pass an unknown key) to list every editable segment on the site.",
  ),
  contentType: z
    .string()
    .min(1)
    .describe("The content item's document type unique guid, as a string. Required by the API."),
  entityType: z
    .string()
    .min(1)
    .default("document")
    .describe("The content item's entity type. Defaults to document."),
});
const outputSchema = z.object({ items: getSegmentsEditableSegmentsResponse });

const tool: ToolDefinition<typeof inputSchema.shape, typeof outputSchema> = {
  name: "get-segments-editable-segments",
  description:
    "List the segments a content editor can create segment-specific content for on a page - the options Engage adds to the content editor's segment variant picker, e.g. an A/B test variant's `engage_ab-testing_<variant id>` segment. Each item has the segment `alias` (the value to use as a segment variant), a display `name`, and the `cultures` it applies to (null means all). Pass the page's `id` to scope the list to that page; without it every editable segment on the site is returned. Returns every matching segment in one response.",
  inputSchema: inputSchema.shape,
  outputSchema,
  slices: ["list"],
  annotations: { readOnlyHint: true },
  handler: async (params) => {
    const client = getApiClient<ApiClient>();
    const items: z.infer<typeof getSegmentsEditableSegmentsResponse> = [];
    let previousPage: string | undefined;
    // Bounded: stops after MAX_PAGES pages, and if the server ignores `skip`
    // and sends the same page again, rather than looping forever.
    for (let page = 0, skip = 0; page < MAX_PAGES; page++, skip += PAGE_SIZE) {
      const response = (await client.getSegmentsEditableSegments(
        { ...params, skip, take: PAGE_SIZE },
        CAPTURE_RAW_HTTP_RESPONSE,
      )) as HttpResponse<EngageSegmentModel[]>;
      if (response.status >= 400) {
        return createToolResultError(response.data);
      }
      if (!Array.isArray(response.data)) {
        return createToolResultError({ title: "Unexpected response", detail: "Expected a list of editable segments." });
      }
      const pageKey = JSON.stringify(response.data);
      if (response.data.length > 0 && pageKey === previousPage) return createToolResult({ items });
      previousPage = pageKey;
      items.push(...response.data);
      if (response.data.length < PAGE_SIZE) return createToolResult({ items });
    }
    return createToolResultError({
      title: "Too many editable segments",
      detail: `Stopped after ${MAX_PAGES * PAGE_SIZE} segments; pass the page's id to narrow the list.`,
    });
  },
};

export default withStandardDecorators(tool);
