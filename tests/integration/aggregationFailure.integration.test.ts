import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "../../src/features/locale/en";

type Gas = typeof globalThis & Record<string, unknown>;

const SHEET_NAMES = Object.values(en.sheets);

const installGasGlobals = (readPeriod: () => never, uiAvailable = true) => {
  const resultSheet = {
    getRange: vi.fn(() => ({ getValue: readPeriod })),
  };
  const ui = { alert: vi.fn(), ButtonSet: { OK: "OK" } };
  const lock = { tryLock: vi.fn(() => true), releaseLock: vi.fn() };
  const cache = { get: vi.fn(() => null), put: vi.fn() };
  const spreadsheet = {
    getSheets: () => SHEET_NAMES.map((name) => ({ getName: () => name })),
    getSpreadsheetLocale: () => "en_US",
    getSpreadsheetTimeZone: () => "Asia/Tokyo",
    getSheetByName: vi.fn((name: string) => (name === en.sheets.result ? resultSheet : null)),
  };
  const gas = globalThis as Gas;
  gas.SpreadsheetApp = {
    getActiveSpreadsheet: () => spreadsheet,
    getUi: () => {
      if (!uiAvailable) throw new Error("no UI in background execution");
      return ui;
    },
  };
  gas.LockService = { getScriptLock: () => lock };
  gas.CacheService = { getScriptCache: () => cache };
  return { ui };
};

describe("an unexpected failure while aggregating", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    const gas = globalThis as Gas;
    delete gas.SpreadsheetApp;
    delete gas.LockService;
    delete gas.CacheService;
  });

  const runTrigger = async (uiAvailable = true) => {
    const failure = new Error("result sheet is unreadable");
    const { ui } = installGasGlobals(() => {
      throw failure;
    }, uiAvailable);
    await import("../../src/main");
    (globalThis as Gas & { generateStatistics: () => void }).generateStatistics();
    return { ui, failure };
  };

  it("is shown to the user in an alert", async () => {
    const { ui, failure } = await runTrigger();

    expect(ui.alert).toHaveBeenCalledWith(
      en.alerts.errorTitle,
      en.alerts.summaryFailed(failure.message),
      "OK",
    );
  });

  it("does not throw when no UI is available", async () => {
    await expect(runTrigger(false)).resolves.toBeDefined();
  });
});
