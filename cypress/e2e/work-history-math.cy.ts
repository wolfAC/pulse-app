import type { WorkDay } from "../../src/db/types";
import { dayStats, parseWorkHistory, summarizeWork, type ParsedWorkDay } from "../../src/features/performance/utils/work-history";

const header = '{"type":"header","format":"zenso-work-history","version":1}';
const asDay = (day: ParsedWorkDay, scheduledHours: number): WorkDay => ({
  ...day, id: day.date, userEmail: "a@example.com", scheduledHours,
  createdAt: 0, updatedAt: 0, deleted: false, sourceDevice: "web", syncVersion: 1,
});
const line = (over: object) => JSON.stringify({ type: "day", date: "2026-03-02", ...over });

describe("work history: reading and scoring", () => {
  it("reads the sample file, skips the broken line and scores it", () => {
    cy.readFile("cypress/fixtures/work-history.ndjson").then((text: string) => {
      const { days, skipped } = parseWorkHistory(text);
      expect(skipped).to.deep.equal([4]);
      expect(days.map((d) => d.date)).to.deep.equal(["2026-03-02", "2026-03-07"]);

      const weekday = dayStats(asDay(days[0], 8));
      expect(weekday).to.include({ hours: 10, estimated: true, overtime: 2 });
      // 4 of 7 commits belong to the finished ticket.
      expect(weekday.efficiency).to.be.closeTo(4 / 7, 0.001);

      const saturday = dayStats(asDay(days[1], 0));
      expect(saturday).to.include({ hours: 4, estimated: false, overtime: 4 });
      // The reopened ticket's hour does not count.
      expect(saturday.efficiency).to.equal(0.75);

      const summary = summarizeWork([asDay(days[0], 8), asDay(days[1], 0)]);
      expect(summary).to.include({ hours: 14, overtime: 6, daysWorked: 2, daysOffWorked: 1, ticketsDone: 3, estimatedDays: 1 });
      expect(summary.efficiency).to.be.closeTo(((4 / 7) * 10 + 0.75 * 4) / 14, 0.001);
      expect(summary.strengths).to.include("Clear commit messages");
      expect(summary.improvements.join("|")).to.contain("1 ticket reopened").and.contain("1 commit over 500 lines");
    });
  });

  it("keeps the last line of a repeated date and accepts a fenced file", () => {
    const { days } = parseWorkHistory(["```", header, line({ summary: "old" }), line({ summary: "new" }), "```"].join("\n"));
    expect(days).to.have.length(1);
    expect(days[0].summary).to.equal("new");
  });

  it("still reads files made under the app's earlier names", () => {
    for (const name of ["pulse", "zenbu"]) {
      const { days } = parseWorkHistory([header.replace("zenso", name), line({ summary: name })].join("\n"));
      expect(days[0].summary).to.equal(name);
    }
  });

  it("has no efficiency without tickets", () => {
    const { days } = parseWorkHistory([header, line({ commits: [{ at: "10:00" }] })].join("\n"));
    expect(dayStats(asDay(days[0], 8))).to.include({ hours: 0.5, efficiency: null, overtime: 0 });
  });

  it("rejects other files and impossible dates", () => {
    expect(() => parseWorkHistory('{"hello":1}')).to.throw("not a Zenso work history file");
    expect(() => parseWorkHistory([header, line({ date: "2026-02-31" })].join("\n"))).to.throw("no readable days");
  });
});
