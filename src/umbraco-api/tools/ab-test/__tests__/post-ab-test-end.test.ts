import { jest } from "@jest/globals";
import { randomUUID } from "node:crypto";
import { setupTestEnvironment, createMockRequestHandlerExtra } from "./setup.js";
import postAbTestStartTool from "../post/post-ab-test-start.js";
import postAbTestEndTool from "../post/post-ab-test-end.js";
import getAbTestTool from "../get/get-ab-test.js";
import { AbTestBuilder } from "./helpers/ab-test-builder.js";
import { disconnectChainedCms } from "../../../../testing/content-page-fixture.js";

jest.setTimeout(60000);

type Result = {
  test: { test: { status: string; endTime: string | null } } | null;
  validationResults: { isValid: boolean; errors: string[] | null };
};

describe("post-ab-test-end", () => {
  setupTestEnvironment();

  afterAll(async () => {
    await disconnectChainedCms();
  }, 30000);

  async function startedTest() {
    const builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();
    await postAbTestStartTool.handler(
      { unique: builder.getUnique(), startTime: undefined, pageUnique: builder.getPageKey(), secondVariantPageUnique: undefined },
      context,
    );
    return { builder, context };
  }

  it("ends a running test as Stopped", async () => {
    const { builder, context } = await startedTest();

    const result = await postAbTestEndTool.handler(
      { unique: builder.getUnique(), status: "Stopped", winnerKey: undefined, onCompleteAction: undefined },
      context,
    );

    expect(result.isError).toBeFalsy();
    const body = result.structuredContent as Result;
    expect(body.validationResults.isValid).toBe(true);
    expect(body.test?.test.status).toBe("Stopped");
    expect(body.test?.test.endTime).toBeTruthy();

    await builder.delete();
  });

  it("completes a running test with a winning variant", async () => {
    const { builder, context } = await startedTest();
    const current = await getAbTestTool.handler({ id: builder.getId() }, context);
    const winnerKey = (current.structuredContent as { variants: { unique: string }[] }).variants[0].unique;

    const result = await postAbTestEndTool.handler(
      { unique: builder.getUnique(), status: "Completed", winnerKey, onCompleteAction: "Nothing" },
      context,
    );

    expect(result.isError).toBeFalsy();
    const body = result.structuredContent as Result;
    expect(body.validationResults.isValid).toBe(true);
    expect(body.test?.test.status).toBe("Completed");

    await builder.delete();
  });

  it("refuses to end a Draft test", async () => {
    const builder = await new AbTestBuilder().create();
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestEndTool.handler(
      { unique: builder.getUnique(), status: "Stopped", winnerKey: undefined, onCompleteAction: undefined },
      context,
    );

    expect(result.isError).toBeFalsy();
    const body = result.structuredContent as Result;
    expect(body.validationResults.isValid).toBe(false);
    expect(body.validationResults.errors?.join(" ")).toContain("'Draft' cannot be set to 'Stopped'");
    expect(body.test).toBeNull();

    await builder.delete();
  });

  it("reports a non-existent unique in the validation result", async () => {
    const context = createMockRequestHandlerExtra();

    const result = await postAbTestEndTool.handler(
      { unique: randomUUID(), status: "Stopped", winnerKey: undefined, onCompleteAction: undefined },
      context,
    );

    const body = result.structuredContent as Result;
    expect(body.validationResults.isValid).toBe(false);
    expect(body.validationResults.errors?.join(" ")).toContain("No AbTest exists");
  });
});
