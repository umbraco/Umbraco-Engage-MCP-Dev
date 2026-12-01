import { normalizeVolatileFields } from "../testing/normalize-volatile-fields.js";

describe("normalizeVolatileFields", () => {
  it("blanks Engage 19's automatically chosen data-generation time, which differs per install", () => {
    const config = {
      reporting: { isDataGenerationTimeAutomatic: true, resolvedDataGenerationTime: "03:08:09", dataGenerationTime: null },
    };

    expect(normalizeVolatileFields(config)).toEqual({
      reporting: { isDataGenerationTimeAutomatic: true, resolvedDataGenerationTime: "NORMALIZED_TIME", dataGenerationTime: null },
    });
  });

  it("leaves other values alone", () => {
    expect(normalizeVolatileFields({ queryCommandTimeout: 120, name: "x" })).toEqual({ queryCommandTimeout: 120, name: "x" });
  });
});
