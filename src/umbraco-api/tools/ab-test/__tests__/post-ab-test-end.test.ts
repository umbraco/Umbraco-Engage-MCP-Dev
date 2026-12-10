import { jest } from "@jest/globals";
import {
  setupTestEnvironment,
  createMockRequestHandlerExtra,
  createSnapshotResult,
} from "./setup.js";
import postAbTestEndTool from "../post/post-ab-test-end.js";
import postAbTestStartTool from "../post/post-ab-test-start.js";
import getAbTestViewModelTool from "../get/get-ab-test-view-model.js";
import { AbTestBuilder } from "./helpers/ab-test-builder.js";
import { normalizeVolatileFields } from "../../../../testing/normalize-volatile-fields.js";
import { normalizeAbTestIdentifiers } from "./helpers/normalize-ab-test.js";
import { disconnectChainedCms } from "../../../../testing/content-page-fixture.js";

jest.setTimeout(60000);

const TEST_NON_EXISTENT_UNIQUE = "00000000-0000-0000-0000-000000000000";

// An ended test carries the real start/stop timestamps of this run and the
// name of the user who ended it, which neither normalizeVolatileFields nor
// normalizeAbTestIdentifiers covers. Its `mainGoalComparisons` lists every
// main goal on the site (Engage even keeps a deleted one cached until it
// restarts), not something this test controls, so it's replaced as a whole.
const RUN_TIME_FIELDS = ["startTime", "endTime", "completedOn", "stoppedOn"];
const USER_NAME_FIELDS = ["stoppedByUsername", "completedByUsername"];
function normalizeRunTimes(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeRunTimes);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, val]) => [
        key,
        key === "mainGoalComparisons" && Array.isArray(val)
          ? "SITE_DEPENDENT"
          : typeof val === "string" && RUN_TIME_FIELDS.includes(key)
          ? "NORMALIZED_DATE"
          : typeof val === "string" && USER_NAME_FIELDS.includes(key)
            ? "NORMALIZED_USER"
            : normalizeRunTimes(val),
      ]),
    );
  }
  return value;
}

type EndResult = {
  test: { test: { status: string; winner: unknown } } | null;
  validationResults: { isValid: boolean; errors: string[] };
};

describe("post-ab-test-end", () => {
  setupTestEnvironment();

  let builder: AbTestBuilder | undefined;

  afterEach(async () => {
    if (builder) await builder.delete();
    builder = undefined;
  });

  afterAll(async () => {
    await disconnectChainedCms();
  }, 30000);

  it("stops a running test, then completes it with a winner", async () => {
    // Engage only deletes Draft/Scheduled tests, so the ended test this
    // builds is left behind (builder.delete() still removes its content
    // page) - the same accepted leftover as post-ab-test-stop's own tests.
    builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();
    const unique = builder.getUnique();
    await postAbTestStartTool.handler(
      { unique, startTime: undefined, pageUnique: builder.getPageKey(), secondVariantPageUnique: undefined },
      context,
    );

    const stopped = await postAbTestEndTool.handler(
      { unique, status: "Stopped", winnerKey: undefined, onCompleteAction: undefined },
      context,
    );
    expect(stopped.isError).toBeFalsy();
    expect(
      normalizeRunTimes(
        normalizeAbTestIdentifiers(normalizeVolatileFields(createSnapshotResult(stopped))),
      ),
    ).toMatchSnapshot();

    const viewModel = await getAbTestViewModelTool.handler({ unique }, context);
    const variants = (viewModel.structuredContent as { variants: { unique: string; isBenchmark: boolean }[] })
      .variants;
    const winnerKey = variants.find((v) => !v.isBenchmark)!.unique;

    const completed = await postAbTestEndTool.handler(
      { unique, status: "Completed", winnerKey, onCompleteAction: "Nothing" },
      context,
    );
    const content = completed.structuredContent as EndResult;
    expect(content.validationResults.isValid).toBe(true);
    expect(content.test?.test.status).toBe("Completed");
  });

  it("rejects ending a Draft test", async () => {
    builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestEndTool.handler(
      { unique: builder.getUnique(), status: "Stopped", winnerKey: undefined, onCompleteAction: undefined },
      context,
    );

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      test: null,
      validationResults: {
        isValid: false,
        warnings: [],
        errors: ["An AbTest with status 'Draft' cannot be set to 'Stopped'."],
      },
    });
  });

  it("returns an invalid result for a non-existent unique", async () => {
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestEndTool.handler(
      { unique: TEST_NON_EXISTENT_UNIQUE, status: "Stopped", winnerKey: undefined, onCompleteAction: undefined },
      context,
    );

    expect(result.isError).toBeFalsy();
    expect((result.structuredContent as EndResult).validationResults.errors).toEqual([
      `No AbTest exists with key ${TEST_NON_EXISTENT_UNIQUE}.`,
    ]);
  });
});
