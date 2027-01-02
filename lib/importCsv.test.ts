import { describe, expect, it } from "vitest";
import { guessDateOrder, guessMapping, parseCsv, toImportItems, toIsoDate } from "./importCsv";

describe("reading a CSV", () => {
  it("keeps quoted delimiters, quotes and line breaks", () => {
    expect(parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi""\nthere"\r\n\r\n')).toEqual([["a", "b"], ["x;1", 'say "hi"\nthere']]);
  });

  it("recognises the columns of other tools and builds tickets", () => {
    const [headers, ...rows] = parseCsv("Summary,Status,Labels,Labels,Assignee,Due date,Completed At\nFix,Done,a,b,Ana,25/12/2027,2027-01-01\n,To do,,,,,\n");
    const mapping = guessMapping(headers);
    expect(mapping).toMatchObject({ title: "Summary", list: "Status", labels: "Labels", dueDate: "Due date", completed: "Completed At" });
    expect(guessDateOrder(rows.map((row) => row[5] ?? ""))).toBe("dmy");
    expect(toImportItems(headers, rows, mapping, "dmy")).toEqual([{ title: "Fix", list: "Done", labels: ["a", "b"], dueDate: "2027-12-25", completed: true }]);
  });

  it("reads the date formats of exports and rejects impossible ones", () => {
    expect(toIsoDate("03/04/2027", "mdy")).toBe("2027-03-04");
    expect(toIsoDate("02/Jan/27 9:00 AM", "mdy")).toBe("2027-01-02");
    expect(toIsoDate("31/02/2027", "dmy")).toBeUndefined();
    expect(toIsoDate("soon", "dmy")).toBeUndefined();
  });
});
