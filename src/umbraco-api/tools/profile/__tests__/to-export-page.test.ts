import { toExportPage } from "../get/to-export-page.js";

describe("toExportPage", () => {
  it("trims the probe row and reports one more than the page when another page exists", () => {
    const page = toExportPage([1, 2, 3, 4], 0, 3);
    expect(page).toEqual({ items: [1, 2, 3], total: 4 });
  });

  it("reports skip + rows when the page is the last one", () => {
    expect(toExportPage([1, 2], 10, 3)).toEqual({ items: [1, 2], total: 12 });
  });

  it("treats exactly `take` rows as the last page (no probe row came back)", () => {
    expect(toExportPage([1, 2, 3], 0, 3)).toEqual({ items: [1, 2, 3], total: 3 });
  });

  it("handles an empty result", () => {
    expect(toExportPage([], 0, 25)).toEqual({ items: [], total: 0 });
  });
});
