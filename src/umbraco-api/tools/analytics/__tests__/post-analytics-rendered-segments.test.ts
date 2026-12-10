import {
  setupTestEnvironment,
  createMockRequestHandlerExtra,
  createSnapshotResult,
} from "./setup.js";
import postAnalyticsRenderedSegmentsTool from "../post/post-analytics-rendered-segments.js";

const DATE_RANGE = {
  startDate: "2024-01-01T00:00:00.000Z",
  endDate: "2024-12-31T23:59:59.000Z",
};

describe("post-analytics-rendered-segments", () => {
  setupTestEnvironment();

  it("returns the rendered segments table", async () => {
    const context = createMockRequestHandlerExtra();
    const result = await postAnalyticsRenderedSegmentsTool.handler(
      {
        view: "table",
        ...DATE_RANGE,
        pageUnique: undefined,
        includeSubpages: false,
        culture: undefined,
        page: 1,
        pageSize: 10,
      },
      context,
    );
    expect(createSnapshotResult(result)).toMatchSnapshot();
  });

  it("returns the rendered segments chart", async () => {
    const context = createMockRequestHandlerExtra();
    const result = await postAnalyticsRenderedSegmentsTool.handler(
      {
        view: "chart",
        ...DATE_RANGE,
        pageUnique: undefined,
        includeSubpages: false,
        culture: undefined,
        page: 1,
        pageSize: 25,
      },
      context,
    );
    expect(createSnapshotResult(result)).toMatchSnapshot();
  });

  it("accepts a page filter on both views", async () => {
    // Engage rejects any query that isn't exactly the backoffice's table or
    // chart query; adding the page's NodeId/NodeCulture clauses must not
    // turn either into one it rejects.
    const context = createMockRequestHandlerExtra();
    for (const view of ["table", "chart"] as const) {
      const result = await postAnalyticsRenderedSegmentsTool.handler(
        {
          view,
          ...DATE_RANGE,
          pageUnique: "00000000-0000-0000-0000-000000000000",
          includeSubpages: true,
          culture: "en-US",
          page: 1,
          pageSize: 10,
        },
        context,
      );
      expect(result.isError).toBeFalsy();
      expect((result.structuredContent as { rows: unknown[] }).rows).toEqual([]);
    }
  });
});

describe("post-analytics-rendered-segments input", () => {
  it("accepts only a culture code, since culture goes into Engage's filter expression", async () => {
    const { z } = await import("zod");
    const schema = z.object(postAnalyticsRenderedSegmentsTool.inputSchema);
    const base = { startDate: "2024-01-01T00:00:00.000Z", endDate: "2024-01-31T00:00:00.000Z", view: "table" };
    expect(schema.safeParse({ ...base, culture: "en-US" }).success).toBe(true);
    expect(schema.safeParse({ ...base, culture: "da" }).success).toBe(true);
    expect(schema.safeParse({ ...base, culture: "en-US';NodeId=='x" }).success).toBe(false);
  });
});
