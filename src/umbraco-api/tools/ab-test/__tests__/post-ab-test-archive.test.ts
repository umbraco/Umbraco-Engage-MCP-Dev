import { jest } from "@jest/globals";
import { randomUUID } from "node:crypto";
import { setupTestEnvironment, createMockRequestHandlerExtra } from "./setup.js";
import postAbTestStartTool from "../post/post-ab-test-start.js";
import postAbTestEndTool from "../post/post-ab-test-end.js";
import postAbTestArchiveTool from "../post/post-ab-test-archive.js";
import getAbTestTool from "../get/get-ab-test.js";
import { AbTestBuilder } from "./helpers/ab-test-builder.js";
import { disconnectChainedCms } from "../../../../testing/content-page-fixture.js";

jest.setTimeout(60000);

type Validation = { isValid: boolean; errors: string[] | null };

describe("post-ab-test-archive", () => {
  setupTestEnvironment();

  afterAll(async () => {
    await disconnectChainedCms();
  }, 30000);

  it("archives a stopped test and restores it again", async () => {
    const builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();
    await postAbTestStartTool.handler(
      { unique: builder.getUnique(), startTime: undefined, pageUnique: builder.getPageKey(), secondVariantPageUnique: undefined },
      context,
    );
    await postAbTestEndTool.handler(
      { unique: builder.getUnique(), status: "Stopped", winnerKey: undefined, onCompleteAction: undefined },
      context,
    );

    const archived = await postAbTestArchiveTool.handler({ unique: builder.getUnique(), archived: true }, context);
    expect(archived.isError).toBeFalsy();
    expect((archived.structuredContent as Validation).isValid).toBe(true);
    const afterArchive = await getAbTestTool.handler({ id: builder.getId() }, context);
    expect((afterArchive.structuredContent as { isArchived: boolean }).isArchived).toBe(true);

    const restored = await postAbTestArchiveTool.handler({ unique: builder.getUnique(), archived: false }, context);
    expect((restored.structuredContent as Validation).isValid).toBe(true);
    const afterRestore = await getAbTestTool.handler({ id: builder.getId() }, context);
    expect((afterRestore.structuredContent as { isArchived: boolean }).isArchived).toBe(false);

    await builder.delete();
  });

  it("refuses to archive a test that is not Stopped or Completed", async () => {
    const builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestArchiveTool.handler({ unique: builder.getUnique(), archived: true }, context);

    expect(result.isError).toBeFalsy();
    const validation = result.structuredContent as Validation;
    expect(validation.isValid).toBe(false);
    expect(validation.errors?.join(" ")).toContain("'Completed' or 'Stopped'");

    await builder.delete();
  });

  it("reports a non-existent unique in the validation result", async () => {
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestArchiveTool.handler({ unique: randomUUID(), archived: true }, context);

    const validation = result.structuredContent as Validation;
    expect(validation.isValid).toBe(false);
    expect(validation.errors?.join(" ")).toContain("No AbTest exists");
  });
});
