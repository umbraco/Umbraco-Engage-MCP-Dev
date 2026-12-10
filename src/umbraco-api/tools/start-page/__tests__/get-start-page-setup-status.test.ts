import { jest } from "@jest/globals";
import { setupTestEnvironment, createMockRequestHandlerExtra } from "./setup.js";
import getStartPageSetupStatusTool from "../get/get-start-page-setup-status.js";
import { AbTestBuilder } from "../../ab-test/__tests__/helpers/ab-test-builder.js";
import { disconnectChainedCms } from "../../../../testing/content-page-fixture.js";

jest.setTimeout(60000);

type SetupStatus = {
  pageviewRecorded: boolean;
  segmentExists: boolean;
  goalExists: boolean;
  abTestExists: boolean;
  personalizationExists: boolean;
};

describe("get-start-page-setup-status", () => {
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

  // Every flag reflects whatever the database holds - what other collections'
  // tests have created or left behind, and whether the site has ever recorded
  // a pageview - so the values differ between a fresh CI install and a
  // long-lived local site. Assert the shape instead of snapshotting.
  it("returns a boolean for each setup step", async () => {
    const result = await getStartPageSetupStatusTool.handler({}, createMockRequestHandlerExtra());

    expect(result.isError).toBeFalsy();
    const status = result.structuredContent as SetupStatus;
    expect(Object.keys(status).sort()).toEqual([
      "abTestExists",
      "goalExists",
      "pageviewRecorded",
      "personalizationExists",
      "segmentExists",
    ]);
    for (const value of Object.values(status)) {
      expect(typeof value).toBe("boolean");
    }
  });

  it("reports an A/B test and a goal once they exist", async () => {
    // AbTestBuilder creates a goal and a Draft A/B test.
    builder = await new AbTestBuilder().create();

    const result = await getStartPageSetupStatusTool.handler({}, createMockRequestHandlerExtra());

    expect(result.isError).toBeFalsy();
    const status = result.structuredContent as SetupStatus;
    expect(status.abTestExists).toBe(true);
    expect(status.goalExists).toBe(true);
  });
});
