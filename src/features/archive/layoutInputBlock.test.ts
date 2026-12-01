import { describe, expect, it } from "vitest";
import { layoutInputBlock } from "./layoutInputBlock";

const BLANK = ["", "", "", "", ""];
const NO_FORMULAS = (count: number): string[][] =>
  Array.from({ length: count }, () => [...BLANK] as string[]);
const withFormulaInE = (count: number, formula: string): string[][] =>
  Array.from({ length: count }, () => ["", "", "", "", formula]);
const formulaPerRow = (count: number): string[][] =>
  Array.from({ length: count }, (_, index) => ["", "", "", "", `=E${index + 2}*0.1`]);

const kept = (index: number, row: unknown[]) => ({ index, row });

describe("layoutInputBlock", () => {
  it("places carryover rows first and then the kept rows in their original order", () => {
    const carry = ["m", "Cash", "Carry", "carry", 10];
    const first = ["d1", "Cash", "Food", "lunch", -800];
    const second = ["d2", "Cash", "Food", "dinner", -1200];

    const block = layoutInputBlock({
      keptRows: [kept(3, first), kept(4, second)],
      carryForwardRows: [carry],
      formulas: NO_FORMULAS(5),
    });

    expect(block.slice(0, 3)).toEqual([carry, first, second]);
  });

  it("leaves no blank row between the carryover rows and the kept rows", () => {
    const carry = ["m", "Cash", "Carry", "carry", 10];
    const current = ["d", "Cash", "Food", "dinner", -1200];

    const block = layoutInputBlock({
      keptRows: [kept(150, current)],
      carryForwardRows: [carry],
      formulas: NO_FORMULAS(151),
    });

    expect(block.findIndex((row) => row.every((cell) => cell === ""))).toBe(2);
  });

  it("closes the gap left by a blank row between kept rows", () => {
    const first = ["d1", "Cash", "Food", "lunch", -800];
    const second = ["d2", "Cash", "Food", "dinner", -1200];

    const block = layoutInputBlock({
      keptRows: [kept(0, first), kept(2, second)],
      carryForwardRows: [],
      formulas: NO_FORMULAS(3),
    });

    expect(block).toEqual([first, second, BLANK]);
  });

  it("keeps the block as tall as the input so the vacated rows are still written", () => {
    const current = ["d", "Cash", "Food", "dinner", -1200];

    const block = layoutInputBlock({
      keptRows: [kept(4, current)],
      carryForwardRows: [],
      formulas: NO_FORMULAS(5),
    });

    expect(block).toHaveLength(5);
  });

  it("leaves the rows after the last record empty", () => {
    const carry = ["m", "Cash", "Carry", "carry", 10];

    const block = layoutInputBlock({
      keptRows: [],
      carryForwardRows: [carry],
      formulas: NO_FORMULAS(3),
    });

    expect(block).toEqual([carry, BLANK, BLANK]);
  });

  it("keeps the formulas of the rows vacated by archived records", () => {
    const block = layoutInputBlock({
      keptRows: [],
      carryForwardRows: [],
      formulas: withFormulaInE(2, "=E2*0.1"),
    });

    expect(block).toEqual([
      ["", "", "", "", "=E2*0.1"],
      ["", "", "", "", "=E2*0.1"],
    ]);
  });

  it("writes a kept row with the formula of the row it moves to, not the row it came from", () => {
    const current = ["d", "Cash", "Food", "dinner", 500];

    const block = layoutInputBlock({
      keptRows: [kept(2, current)],
      carryForwardRows: [],
      formulas: formulaPerRow(3),
    });

    expect(block[0]).toEqual(["d", "Cash", "Food", "dinner", "=E2*0.1"]);
  });

  it("keeps the value of a kept row where its new position holds no formula", () => {
    const current = ["d", "Cash", "Food", "dinner", 500];

    const block = layoutInputBlock({
      keptRows: [kept(1, current)],
      carryForwardRows: [],
      formulas: NO_FORMULAS(2),
    });

    expect(block[0]).toEqual(current);
  });

  it("keeps the constant of a kept row where its new position holds a formula", () => {
    const current = ["d", "Cash", "Food", "dinner", 500];

    const block = layoutInputBlock({
      keptRows: [kept(1, current)],
      carryForwardRows: [],
      formulas: [["", "", "", "", "=E2*0.1"], [...BLANK]],
    });

    expect(block[0]).toEqual(current);
  });

  it("keeps the computed value of a kept row whose own formula has no counterpart at its new position", () => {
    const current = ["d", "Cash", "Food", "dinner", 500];

    const block = layoutInputBlock({
      keptRows: [kept(1, current)],
      carryForwardRows: [],
      formulas: [[...BLANK], ["", "", "", "", "=E3*0.1"]],
    });

    expect(block[0]).toEqual(current);
  });

  it("replaces the formulas of a position that a carryover row takes over", () => {
    const carry = ["m", "Cash", "Carry", "carry", 10];

    const block = layoutInputBlock({
      keptRows: [],
      carryForwardRows: [carry],
      formulas: withFormulaInE(2, "=E2*0.1"),
    });

    expect(block[0]).toEqual(carry);
  });

  it("extends the block past the input when carryover and kept rows do not fit", () => {
    const current = ["d", "Cash", "Food", "dinner", -1200];
    const carryA = ["m", "Cash", "Carry", "carry A", 10];
    const carryB = ["m", "Bank", "Carry", "carry B", 20];

    const block = layoutInputBlock({
      keptRows: [kept(0, current)],
      carryForwardRows: [carryA, carryB],
      formulas: NO_FORMULAS(2),
    });

    expect(block).toEqual([carryA, carryB, current]);
  });
});
