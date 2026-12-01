import { describe, expect, it, vi } from "vitest";
import { commitArchive } from "./commitArchive";

type Grid = unknown[][];

const BLANK = ["", "", "", "", ""];
const HEADER = ["h", "", "", "", ""];
const past = ["2026-08-15", "Cash", "Food", "lunch", -800];
const current = ["2026-09-05", "Cash", "Food", "dinner", -1200];
const carry = ["2026-09-01", "Cash", "Carry", "carry", 0];

class FakeGrid {
  rows: Grid;
  failOnSetValues = false;
  failOnClearContent = false;
  failOnSetNumberFormats = false;
  resetsFormatsOnSetValues = false;
  numberFormats: string[][];

  constructor(rows: Grid) {
    this.rows = rows.map((row) => [...row]);
    this.numberFormats = rows.map(() => ["", "", "", "", "General"]);
  }

  sheet(): GoogleAppsScript.Spreadsheet.Sheet {
    return {
      getMaxRows: () => this.rows.length,
      getRange: (row: number, column: number, numRows: number, numColumns: number) => ({
        getValues: () =>
          this.rows
            .slice(row - 1, row - 1 + numRows)
            .map((r) => r.slice(column - 1, column - 1 + numColumns)),
        setValues: (values: Grid) => {
          if (this.failOnSetValues) {
            throw new Error("quota exceeded");
          }
          if (this.resetsFormatsOnSetValues) {
            values.forEach((_, i) => {
              this.numberFormats[row - 1 + i] = ["@", "@", "@", "@", "@"];
            });
          }
          values.forEach((value, i) => {
            const target = [...(this.rows[row - 1 + i] ?? [])];
            target.splice(column - 1, value.length, ...value);
            this.rows[row - 1 + i] = target;
          });
        },
        getNumberFormats: () =>
          this.numberFormats
            .slice(row - 1, row - 1 + numRows)
            .map((r) => r.slice(column - 1, column - 1 + numColumns)),
        setNumberFormats: (formats: string[][]) => {
          if (this.failOnSetNumberFormats) {
            throw new Error("formats rejected");
          }
          formats.forEach((format, i) => {
            this.numberFormats[row - 1 + i] = [...format];
          });
        },
        clearContent: () => {
          if (this.failOnClearContent) {
            throw new Error("clear failed");
          }
          for (let i = 0; i < numRows; i++) {
            const target = [...(this.rows[row - 1 + i] ?? [])];
            target.splice(column - 1, numColumns, ...new Array(numColumns).fill(""));
            this.rows[row - 1 + i] = target;
          }
        },
      }),
    } as unknown as GoogleAppsScript.Spreadsheet.Sheet;
  }
}

const plan = {
  pastRowCount: 1,
  rowsToArchive: [past],
  keptRows: [{ index: 1, row: current }],
  carryForwardRows: [carry],
};
const formulas = [
  ["", "", "", "", ""],
  ["", "", "", "", "=E3*0.1"],
];

describe("commitArchive", () => {
  it("appends archived rows to the archive and rewrites the input in place with its formulas", () => {
    const input = new FakeGrid([HEADER, past, current]);
    const archive = new FakeGrid([HEADER, BLANK, BLANK]);

    commitArchive({
      inputSheet: input.sheet(),
      archiveSheet: archive.sheet(),
      formulas,
      plan,
    });

    expect(archive.rows[1]).toEqual(past);
    expect(input.rows.slice(1)).toEqual([
      carry,
      ["2026-09-05", "Cash", "Food", "dinner", "=E3*0.1"],
    ]);
  });

  it("leaves the columns to the right of the transaction columns and the row count untouched", () => {
    const input = new FakeGrid([
      [...HEADER, "total"],
      [...past, "=SUM(F$2:F2)"],
      [...current, "=SUM(F$2:F3)"],
    ]);
    const archive = new FakeGrid([HEADER, BLANK, BLANK]);

    commitArchive({
      inputSheet: input.sheet(),
      archiveSheet: archive.sheet(),
      formulas,
      plan,
    });

    expect(input.rows.map((row) => row.slice(5))).toEqual([
      ["total"],
      ["=SUM(F$2:F2)"],
      ["=SUM(F$2:F3)"],
    ]);
  });

  it("keeps the number format of the amount column when writing the values resets it", () => {
    const past2 = ["2026-08-16", "Cash", "Food", "snack", -100];
    const input = new FakeGrid([HEADER, past, past2, current]);
    const archive = new FakeGrid([HEADER, BLANK, BLANK]);
    input.numberFormats = [
      ["", "", "", "", "A"],
      ["", "", "", "", "B"],
      ["", "", "", "", "C"],
      ["", "", "", "", "D"],
    ];
    input.resetsFormatsOnSetValues = true;

    commitArchive({
      inputSheet: input.sheet(),
      archiveSheet: archive.sheet(),
      formulas: [[...BLANK], [...BLANK], [...BLANK]],
      plan: { ...plan, keptRows: [{ index: 2, row: current }] },
    });

    expect(input.numberFormats.slice(1).map((format) => format[4])).toEqual(["B", "D", "D"]);
  });

  it("still archives when restoring the number formats fails", () => {
    const input = new FakeGrid([HEADER, past, current]);
    const archive = new FakeGrid([HEADER, BLANK, BLANK]);
    input.failOnSetNumberFormats = true;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    commitArchive({
      inputSheet: input.sheet(),
      archiveSheet: archive.sheet(),
      formulas,
      plan,
    });

    expect(archive.rows[1]).toEqual(past);
    expect(input.rows.slice(1)).toEqual([
      carry,
      ["2026-09-05", "Cash", "Food", "dinner", "=E3*0.1"],
    ]);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("leaves both sheets as they were when writing the input fails", () => {
    const input = new FakeGrid([HEADER, past, current]);
    const archive = new FakeGrid([HEADER, BLANK, BLANK]);
    input.failOnSetValues = true;
    const inputBefore = input.rows.map((row) => [...row]);
    const archiveBefore = archive.rows.map((row) => [...row]);

    expect(() =>
      commitArchive({
        inputSheet: input.sheet(),
        archiveSheet: archive.sheet(),
        formulas,
        plan,
      }),
    ).toThrow("quota exceeded");

    expect(input.rows).toEqual(inputBefore);
    expect(archive.rows).toEqual(archiveBefore);
  });

  it("reports the original failure when removing the appended archive rows also fails", () => {
    const input = new FakeGrid([HEADER, past, current]);
    const archive = new FakeGrid([HEADER, BLANK, BLANK]);
    input.failOnSetValues = true;
    archive.failOnClearContent = true;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() =>
      commitArchive({
        inputSheet: input.sheet(),
        archiveSheet: archive.sheet(),
        formulas,
        plan,
      }),
    ).toThrow("quota exceeded");
    expect(log).toHaveBeenCalled();

    log.mockRestore();
  });
});
