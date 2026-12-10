import { jest } from "@jest/globals";
import {
  setupTestEnvironment,
  createMockRequestHandlerExtra,
  createSnapshotResult,
} from "./setup.js";
import { getResultText } from "@umbraco-cms/mcp-server-sdk/testing";
import tool from "../get/get-segments-editable-segments.js";
import getAbTestViewModelTool from "../../ab-test/get/get-ab-test-view-model.js";
import { AbTestBuilder } from "../../ab-test/__tests__/helpers/ab-test-builder.js";
import { disconnectChainedCms } from "../../../../testing/content-page-fixture.js";

jest.setTimeout(60000);

type Items = { items: { alias: string; name: string; cultures: string[] | null }[] };

describe("get-segments-editable-segments", () => {
  setupTestEnvironment();

  let builder: AbTestBuilder | undefined;

  afterEach(async () => {
    // The A/B test stays Draft, so builder.delete() removes it and its page.
    if (builder) await builder.delete();
    builder = undefined;
  });

  afterAll(async () => {
    await disconnectChainedCms();
  }, 30000);

  it("returns the A/B test variant segment for the test's page", async () => {
    builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();
    const viewModel = await getAbTestViewModelTool.handler({ unique: builder.getUnique() }, context);
    const variantSegment = (
      viewModel.structuredContent as { variants: { isBenchmark: boolean; segment: string }[] }
    ).variants.find((v) => !v.isBenchmark)!.segment;

    // Verified against Engage 19.0.0-rc2: a real page key scopes the list to
    // that page, so this is exactly the one variant's segment. contentType
    // only has to be non-empty.
    const result = await tool.handler(
      { id: builder.getPageKey(), contentType: "unused", entityType: "document" },
      context,
    );

    expect(result.isError).toBeFalsy();
    expect((result.structuredContent as Items).items.map((s) => s.alias)).toEqual([variantSegment]);
    // The alias embeds the per-run variant id.
    const normalized = createSnapshotResult(result) as { structuredContent: Items };
    normalized.structuredContent.items = normalized.structuredContent.items.map((s) => ({
      ...s,
      alias: s.alias.replace(/^engage_ab-testing_\d+$/, "engage_ab-testing_NORMALIZED_ID"),
    }));
    expect(normalized).toMatchSnapshot();
  });

  it("returns a 400 error for an empty contentType", async () => {
    const result = await tool.handler(
      { id: undefined, contentType: "", entityType: "document" },
      createMockRequestHandlerExtra(),
    );

    expect(result.isError).toBe(true);
    expect(getResultText(result)).toContain("The contentType field is required.");
  });
});
