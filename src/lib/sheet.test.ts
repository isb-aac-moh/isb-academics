import { describe, expect, it } from "vitest";
import { isoDate, list, num, parseSheet, yesNo } from "./sheet";

describe("parseSheet", () => {
  it("reads rows copied from a spreadsheet (tabs) and matches headers loosely", () => {
    const { headers, rows } = parseSheet("Course code\tName\tCredits\nFSAN\tFinancial Statement Analysis\t1\n\nMKTR\tMarket Research\t0.5\n");
    expect(headers).toEqual(["course_code", "name", "credits"]);
    expect(rows).toEqual([
      { course_code: "FSAN", name: "Financial Statement Analysis", credits: "1" },
      { course_code: "MKTR", name: "Market Research", credits: "0.5" },
    ]);
  });

  it("reads CSV with quoted commas and quotes, and Windows line endings", () => {
    const { rows } = parseSheet('code,name,professor\r\nNEGA2,"Negotiation, Advanced","A ""Sharp"" Mind"\r\n');
    expect(rows).toEqual([{ code: "NEGA2", name: "Negotiation, Advanced", professor: 'A "Sharp" Mind' }]);
  });

  it("fills missing trailing cells with blanks", () => {
    expect(parseSheet("a\tb\tc\n1\t2").rows).toEqual([{ a: "1", b: "2", c: "" }]);
  });
});

describe("cell values", () => {
  it("treats blank as not stated and rejects nonsense", () => {
    expect(yesNo("Yes")).toBe(true);
    expect(yesNo(" no ")).toBe(false);
    expect(yesNo("")).toBeNull();
    expect(yesNo("maybe")).toBeUndefined();
    expect(num("40%")).toBe(40);
    expect(num("")).toBeNull();
    expect(num("forty")).toBeUndefined();
    expect(list("Finance; Marketing |Strategy and Leadership")).toEqual(["Finance", "Marketing", "Strategy and Leadership"]);
  });

  it("reads dates the way ISB's calendars write them, day first", () => {
    expect(isoDate("07-Sep-2026")).toBe("2026-09-07");
    expect(isoDate("18-07-2026")).toBe("2026-07-18");
    expect(isoDate("18/07/2026")).toBe("2026-07-18");
    expect(isoDate("7 September 2026")).toBe("2026-09-07");
    expect(isoDate("2027-01-10")).toBe("2027-01-10");
    expect(isoDate("")).toBeNull();
    expect(isoDate("31-02-2027")).toBeUndefined();
    expect(isoDate("next Tuesday")).toBeUndefined();
  });
});
