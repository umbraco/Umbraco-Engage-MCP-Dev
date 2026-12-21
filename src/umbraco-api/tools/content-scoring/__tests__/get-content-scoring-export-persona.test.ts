import {
  setupTestEnvironment,
  createMockRequestHandlerExtra,
  createSnapshotResult,
} from "./setup.js";
import tool from "../get/get-content-scoring-export-persona.js";
import saveTool from "../post/post-content-scoring-save.js";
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
// Engage 17 and 18 write that header only while at least one persona score
// row exists; with none the CSV is empty. A row whose document doesn't exist
// never shows up in the export, so beforeAll saves one (the same call
// post-content-scoring-save's "non-existent persona entity" test makes) and
// the expected output stays the header alone. Before CI ran the suite in
// shards, that test always ran first and left the row behind.
const TEST_NON_EXISTENT_ENTITY_ID = 999999999;
const TEST_DOCUMENT_UNIQUE = "00000000-0000-0000-0000-000000000001";

describe("get-content-scoring-export-persona", () => {
  setupTestEnvironment();

  beforeAll(async () => {
    const result = await saveTool.handler(
      {
        items: [
          {
            id: 0,
            entityId: TEST_NON_EXISTENT_ENTITY_ID,
            documentUnique: TEST_DOCUMENT_UNIQUE,
            culture: null,
            score: 1,
            isLocked: false,
            type: "Persona",
          },
        ],
      },
      createMockRequestHandlerExtra()
    );
    expect(result.isError).toBeFalsy();
  }, 15000);

  it("returns the persona content scoring CSV export", async () => {
    const result = await tool.handler({}, createMockRequestHandlerExtra());

    expect(result.isError).toBeFalsy();
    expect(
      normalizeVolatileFields(createSnapshotResult(result))
    ).toMatchSnapshot();
  });
});
