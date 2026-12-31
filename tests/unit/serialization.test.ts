import { serializeData } from "@szaranger/isomorphic-react-core";
import { describe, expect, it } from "vitest";

describe("serializeData", () => {
  it("serializes JSON-compatible values without changing their structure", () => {
    const data = { expiresAt: null, tags: ["a"], date: "2027-01-01" };

    expect(JSON.parse(serializeData(data))).toEqual(data);
  });

  it("rejects undefined values instead of dropping them", () => {
    expect(() => serializeData({ expiresAt: undefined })).toThrow(
      'Cannot serialize undefined at "$.expiresAt".',
    );
  });

  it.each([
    ["Set", new Set(["a"])],
    ["Date", new Date("2027-01-01")],
  ])("rejects %s values", (type, value) => {
    expect(() => serializeData({ value })).toThrow(`Cannot serialize ${type} at "$.value".`);
  });
});
