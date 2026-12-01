import { describe, expect, it } from "vitest";
import { layoutNumberFormats } from "./layoutNumberFormats";

const formatsOf = (...amountFormats: string[]): string[][] =>
  amountFormats.map((amountFormat) => ["yyyy-mm-dd", "", "", "", amountFormat]);

const kept = (index: number) => ({ index, row: [] as unknown[] });

describe("layoutNumberFormats", () => {
  it("moves the number format of a kept row along with the row", () => {
    const layout = layoutNumberFormats({
      keptRows: [kept(2)],
      carryForwardCount: 1,
      formats: formatsOf("#,##0", "0.0", "0.00"),
    });

    expect(layout[1]).toEqual(["yyyy-mm-dd", "", "", "", "0.00"]);
  });

  it("leaves the number format of a position a carryover row takes over as it was", () => {
    const layout = layoutNumberFormats({
      keptRows: [kept(1)],
      carryForwardCount: 1,
      formats: formatsOf("#,##0", "0.0"),
    });

    expect(layout[0]).toEqual(["yyyy-mm-dd", "", "", "", "#,##0"]);
  });

  it("leaves the number format of the rows after the last record as it was", () => {
    const layout = layoutNumberFormats({
      keptRows: [],
      carryForwardCount: 1,
      formats: formatsOf("#,##0", "0.0", "0.00"),
    });

    expect(layout.slice(1)).toEqual(formatsOf("0.0", "0.00"));
  });
});
