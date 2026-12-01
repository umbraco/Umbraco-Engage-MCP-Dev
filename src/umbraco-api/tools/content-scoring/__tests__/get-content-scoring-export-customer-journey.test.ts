import {
  setupTestEnvironment,
  createMockRequestHandlerExtra,
} from "./setup.js";
import tool from "../get/get-content-scoring-export-customer-journey.js";

/**
 * KNOWN BUG in Umbraco Engage 19.0.0-rc2 - documented here, not worked around.
 *
 * On Engage 18 this endpoint returned the CSV export as plain text (on a
 * fresh instance just the header row), and this test snapshotted it. On
 * Engage 19.0.0-rc2 the same request, against the same kind of fresh demo
 * site, fails inside Engage itself: the server answers a 500 with
 * "System.InvalidOperationException: A CSV record must contain at least one
 * field." thrown by CsvHelper from Umbraco.Engage.Infrastructure's
 * CsvService.ExportToStream. Nothing in the request can avoid it (the
 * endpoint takes no parameters).
 *
 * The test pins that real response so CI stays meaningful: when Engage fixes
 * the export, this test fails and should go back to snapshotting the CSV
 * (see git history for the Engage 18 version).
 */
describe("get-content-scoring-export-customer-journey", () => {
  setupTestEnvironment();

  it("documents Engage 19.0.0-rc2's 500 from the customer journey CSV export (known bug)", async () => {
    const result = await tool.handler({}, createMockRequestHandlerExtra());

    expect(result.isError).toBe(true);
    const text = result.content.map((c) => ("text" in c ? c.text : "")).join("\n");
    expect(text).toContain("A CSV record must contain at least one field");
  });
});
