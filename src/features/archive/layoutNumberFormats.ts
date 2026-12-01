import type { KeptRow } from "./planArchive";

export const layoutNumberFormats = (params: {
  keptRows: readonly KeptRow[];
  carryForwardCount: number;
  formats: readonly (readonly string[])[];
}): string[][] => {
  const { keptRows, carryForwardCount, formats } = params;

  return formats.map((positionFormats, position) => {
    const kept = keptRows[position - carryForwardCount];
    const source = position >= carryForwardCount && kept ? formats[kept.index] : positionFormats;
    return [...source];
  });
};
