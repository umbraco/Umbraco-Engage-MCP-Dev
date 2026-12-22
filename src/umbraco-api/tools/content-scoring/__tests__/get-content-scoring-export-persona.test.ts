import {
  setupTestEnvironment,
  createMockRequestHandlerExtra,
  createSnapshotResult,
} from "./setup.js";
import tool from "../get/get-content-scoring-export-persona.js";
import { normalizeVolatileFields } from "../../../../testing/normalize-volatile-fields.js";

// The tool declares no input params (`z.object({})`) and, like its
// customer-journey sibling, always succeeds — verified empirically it
// returns a CSV export as plain text (structuredContent is the raw CSV
// string, not an object; the generated output schema's
// `zod.instanceof(File)` doesn't reflect what the handler actually returns
// to the MCP client). On a fresh instance with no scored persona documents,
// this is just the header row ("ContentLink,ContentName") with no data
// rows, which is stable across runs. `normalizeVolatileFields` is applied
// defensively in case a data row is ever present when this runs against a
// seeded instance.
//
// The export has a column per persona that isn't marked invalid, and deleting
// a persona only marks its group invalid at once: the group and its personas
// are removed in a background task Engage queues
// (PersonalizationGroupRepositoryBase.DeleteInternal). Umbraco runs that queue
// one item at a time, so after a run of deletes from earlier tests the cleanup
// can take half a minute or more, and until then the export still pivots over
// the deleted persona. Wait for those deletes to finish first.
const HEADER_ONLY = /^ContentLink,ContentName\r?\n$/;
const WAIT_MS = 120000;

async function exportWhenNoPersonasRemain() {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const result = await tool.handler({}, createMockRequestHandlerExtra());
    const csv = (result.structuredContent as { csv?: unknown } | undefined)?.csv;
    if (result.isError || (typeof csv === "string" && HEADER_ONLY.test(csv)) || Date.now() > deadline) {
      return result;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

describe("get-content-scoring-export-persona", () => {
  setupTestEnvironment();

  it("returns the persona content scoring CSV export", async () => {
    const result = await exportWhenNoPersonasRemain();

    expect(result.isError).toBeFalsy();
    expect(
      normalizeVolatileFields(createSnapshotResult(result))
    ).toMatchSnapshot();
  }, WAIT_MS + 15000);
});
