import { jest } from "@jest/globals";
import {
  setupTestEnvironment,
  createMockRequestHandlerExtra,
  createSnapshotResult,
} from "./setup.js";
import postAbTestUnscheduleTool from "../post/post-ab-test-unschedule.js";
import postAbTestStartTool from "../post/post-ab-test-start.js";
import { AbTestBuilder } from "./helpers/ab-test-builder.js";
import { normalizeVolatileFields } from "../../../../testing/normalize-volatile-fields.js";
import { normalizeAbTestIdentifiers } from "./helpers/normalize-ab-test.js";
import { disconnectChainedCms } from "../../../../testing/content-page-fixture.js";

jest.setTimeout(60000);

const TEST_NON_EXISTENT_UNIQUE = "00000000-0000-0000-0000-000000000000";

type UnscheduleResult = {
  test: { status: string; startTime: string | null } | null;
  validationResults: { isValid: boolean; warnings: string[]; errors: string[] };
};

describe("post-ab-test-unschedule", () => {
  setupTestEnvironment();

  let builder: AbTestBuilder | undefined;

  afterEach(async () => {
    // Unscheduling returns the test to Draft, so it can be deleted again.
    if (builder) await builder.delete();
    builder = undefined;
  });

  afterAll(async () => {
    await disconnectChainedCms();
  }, 30000);

  it("returns a Scheduled test to Draft", async () => {
    builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();
    const unique = builder.getUnique();
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await postAbTestStartTool.handler(
      { unique, startTime: nextWeek, pageUnique: builder.getPageKey(), secondVariantPageUnique: undefined },
      context,
    );

    const result = await postAbTestUnscheduleTool.handler({ unique }, context);

    expect(result.isError).toBeFalsy();
    const content = result.structuredContent as UnscheduleResult;
    expect(content.test?.status).toBe("Draft");
    expect(content.test?.startTime).toBeNull();
    expect(
      normalizeAbTestIdentifiers(normalizeVolatileFields(createSnapshotResult(result))),
    ).toMatchSnapshot();
  });

  it("rejects a test that isn't Scheduled", async () => {
    builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestUnscheduleTool.handler({ unique: builder.getUnique() }, context);

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      test: null,
      validationResults: {
        isValid: false,
        warnings: [],
        errors: ["An AbTest with status 'Draft' cannot be unscheduled."],
      },
    });
  });

  it("returns an invalid result for a non-existent unique", async () => {
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestUnscheduleTool.handler({ unique: TEST_NON_EXISTENT_UNIQUE }, context);

    expect(result.isError).toBeFalsy();
    expect((result.structuredContent as UnscheduleResult).validationResults.errors).toEqual([
      `No AbTest exists with key ${TEST_NON_EXISTENT_UNIQUE}.`,
    ]);
  });
});
