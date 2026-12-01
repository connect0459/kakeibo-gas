import { STATIC_CONFIG } from "../../config";
import type { KeptRow } from "./planArchive";

const cellsOf = (values: readonly unknown[], formulas: readonly string[]): unknown[] =>
  Array.from({ length: STATIC_CONFIG.TRANSACTION_COLUMN_COUNT }, (_, column) =>
    formulas[column] ? formulas[column] : (values[column] ?? ""),
  );

export const layoutInputBlock = (params: {
  keptRows: readonly KeptRow[];
  carryForwardRows: readonly unknown[][];
  formulas: readonly (readonly string[])[];
}): unknown[][] => {
  const { keptRows, carryForwardRows, formulas } = params;
  const records = [...carryForwardRows, ...keptRows.map(({ row }) => row)];
  const height = Math.max(formulas.length, records.length);

  return Array.from({ length: height }, (_, position) => {
    const rowFormulas = formulas[position] ?? [];
    const record = records[position];
    if (!record) {
      return cellsOf([], rowFormulas);
    }
    return position < carryForwardRows.length ? [...record] : cellsOf(record, rowFormulas);
  });
};
