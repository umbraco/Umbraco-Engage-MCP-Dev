import { jest } from "@jest/globals";
import { randomUUID } from "node:crypto";
import { setupTestEnvironment, createMockRequestHandlerExtra } from "./setup.js";
import postAbTestStartTool from "../post/post-ab-test-start.js";
import postAbTestUnscheduleTool from "../post/post-ab-test-unschedule.js";
import { AbTestBuilder } from "./helpers/ab-test-builder.js";
import { disconnectChainedCms } from "../../../../testing/content-page-fixture.js";

jest.setTimeout(60000);

type Result = {
  test: { status: string; startTime: string | null } | null;
  validationResults: { isValid: boolean; errors: string[] | null };
};

describe("post-ab-test-unschedule", () => {
  setupTestEnvironment();

  afterAll(async () => {
    await disconnectChainedCms();
  }, 30000);

  it("turns a Scheduled test back into a Draft with no start time", async () => {
    const builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await postAbTestStartTool.handler(
      { unique: builder.getUnique(), startTime: tomorrow, pageUnique: builder.getPageKey(), secondVariantPageUnique: undefined },
      context,
    );

    const result = await postAbTestUnscheduleTool.handler({ unique: builder.getUnique() }, context);

    expect(result.isError).toBeFalsy();
    const body = result.structuredContent as Result;
    expect(body.validationResults.isValid).toBe(true);
    expect(body.test?.status).toBe("Draft");
    expect(body.test?.startTime).toBeNull();

    await builder.delete();
  });

  it("refuses to unschedule a Draft test", async () => {
    const builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestUnscheduleTool.handler({ unique: builder.getUnique() }, context);

    expect(result.isError).toBeFalsy();
    const body = result.structuredContent as Result;
    expect(body.validationResults.isValid).toBe(false);
    expect(body.validationResults.errors?.join(" ")).toContain("cannot be unscheduled");
    expect(body.test).toBeNull();

    await builder.delete();
  });

  it("reports a non-existent unique in the validation result", async () => {
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestUnscheduleTool.handler({ unique: randomUUID() }, context);

    const body = result.structuredContent as Result;
    expect(body.validationResults.isValid).toBe(false);
    expect(body.validationResults.errors?.join(" ")).toContain("No AbTest exists");
  });
});
