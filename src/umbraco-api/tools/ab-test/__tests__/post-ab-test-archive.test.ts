import { jest } from "@jest/globals";
import {
  setupTestEnvironment,
  createMockRequestHandlerExtra,
  createSnapshotResult,
} from "./setup.js";
import postAbTestArchiveTool from "../post/post-ab-test-archive.js";
import postAbTestStartTool from "../post/post-ab-test-start.js";
import postAbTestStopTool from "../post/post-ab-test-stop.js";
import getAbTestViewModelTool from "../get/get-ab-test-view-model.js";
import { AbTestBuilder } from "./helpers/ab-test-builder.js";
import { disconnectChainedCms } from "../../../../testing/content-page-fixture.js";

jest.setTimeout(60000);

const TEST_NON_EXISTENT_UNIQUE = "00000000-0000-0000-0000-000000000000";

describe("post-ab-test-archive", () => {
  setupTestEnvironment();

  let builder: AbTestBuilder | undefined;

  afterEach(async () => {
    if (builder) await builder.delete();
    builder = undefined;
  });

  afterAll(async () => {
    await disconnectChainedCms();
  }, 30000);

  it("archives and unarchives a stopped test", async () => {
    // Only Stopped/Completed tests can be archived, and Engage only deletes
    // Draft/Scheduled tests - so the stopped test this builds is left behind
    // (builder.delete() still removes its content page), the same accepted
    // leftover as post-ab-test-stop's own tests.
    builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();
    const unique = builder.getUnique();
    const pageUnique = builder.getPageKey();
    await postAbTestStartTool.handler(
      { unique, startTime: undefined, pageUnique, secondVariantPageUnique: undefined },
      context,
    );
    await postAbTestStopTool.handler(
      { unique, endTime: undefined, isCompleted: undefined, pageUnique, secondVariantPageUnique: undefined },
      context,
    );

    const result = await postAbTestArchiveTool.handler({ unique, archived: true }, context);
    expect(createSnapshotResult(result)).toMatchSnapshot();

    const archived = await getAbTestViewModelTool.handler({ unique }, context);
    expect(
      (archived.structuredContent as { test: { isArchived: boolean } }).test.isArchived,
    ).toBe(true);

    const restored = await postAbTestArchiveTool.handler({ unique, archived: false }, context);
    expect((restored.structuredContent as { isValid: boolean }).isValid).toBe(true);
    const unarchived = await getAbTestViewModelTool.handler({ unique }, context);
    expect(
      (unarchived.structuredContent as { test: { isArchived: boolean } }).test.isArchived,
    ).toBe(false);
  });

  it("rejects archiving a Draft test", async () => {
    builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestArchiveTool.handler(
      { unique: builder.getUnique(), archived: true },
      context,
    );

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      isValid: false,
      warnings: [],
      errors: ["Only AbTests with status 'Completed' or 'Stopped' can be archived."],
    });
  });

  it("returns an invalid result for a non-existent unique", async () => {
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestArchiveTool.handler(
      { unique: TEST_NON_EXISTENT_UNIQUE, archived: true },
      context,
    );

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      isValid: false,
      warnings: [],
      errors: [`No AbTest exists with key ${TEST_NON_EXISTENT_UNIQUE}.`],
    });
  });
});
