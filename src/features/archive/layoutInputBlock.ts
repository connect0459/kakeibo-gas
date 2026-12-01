import { STATIC_CONFIG } from "../../config";
import type { KeptRow } from "./planArchive";

const columns = Array.from(
  { length: STATIC_CONFIG.TRANSACTION_COLUMN_COUNT },
  (_, column) => column,
);

const formulasOnly = (formulas: readonly string[]): unknown[] =>
  columns.map((column) => formulas[column] || "");

const keptRowAt = (
  { row }: KeptRow,
  sourceFormulas: readonly string[],
  targetFormulas: readonly string[],
): unknown[] =>
  columns.map((column) =>
    sourceFormulas[column] && targetFormulas[column] ? targetFormulas[column] : (row[column] ?? ""),
  );

export const layoutInputBlock = (params: {
  keptRows: readonly KeptRow[];
  carryForwardRows: readonly unknown[][];
  formulas: readonly (readonly string[])[];
}): unknown[][] => {
  const { keptRows, carryForwardRows, formulas } = params;
  const height = Math.max(formulas.length, carryForwardRows.length + keptRows.length);

  return Array.from({ length: height }, (_, position) => {
    const targetFormulas = formulas[position] ?? [];
    const carry = carryForwardRows[position];
    if (carry) {
      return [...carry];
    }
    const kept = keptRows[position - carryForwardRows.length];
    if (!kept) {
      return formulasOnly(targetFormulas);
    }
    return keptRowAt(kept, formulas[kept.index] ?? [], targetFormulas);
  });
};
