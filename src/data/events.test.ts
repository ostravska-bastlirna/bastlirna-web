import { afterEach, describe, expect, it, vi } from "vitest";
import { getUpcomingEvents, LUMA_ICS_URL, parseIcs, selectUpcoming } from "./events";

const vevent = (fields: string) => `BEGIN:VEVENT\r\n${fields.trim().split("\n").map((line) => line.trim()).join("\r\n")}\r\nEND:VEVENT`;

const ics = (...events: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", ...events, "END:VCALENDAR", ""].join("\r\n");

const meetup = (n: number, day: string) =>
  vevent(`
    DTSTART:202612${day}T170000Z
    DTEND:202612${day}T200000Z
    SUMMARY:#${n} meetup ostravské bastlírny
    DESCRIPTION:Get up-to-date information at: https://luma.com/meetup${n}\\n\\nAddress:\\nQuest Lounge
    LOCATION:Quest Lounge\\, 28. října 723/272\\, 709 00 Ostrava
    STATUS:TENTATIVE
  `);

describe("parseIcs", () => {
  it("reads title, Prague time, venue and event link from a Luma feed", () => {
    // Long lines are folded with CRLF + space, exactly as Luma sends them.
    const feed = ics(
      [
        "BEGIN:VEVENT",
        "DTSTART:20261209T170000Z",
        "DTEND:20261209T200000Z",
        "ORGANIZER;CN=\"Bastlírna\":MAILTO:calendar-invite@lu.ma",
        "SUMMARY:#2 meetup ostravské bastlírny",
        "DESCRIPTION:Get up-to-date information at: https://luma.com/gh5e9jbl\\n\\nAd",
        " dress:\\nQuest Lounge",
        "LOCATION:Quest Lounge, 28. října 723/272, 709 00 Ostrava-Mariánské Hor",
        " y a Hulváky, Czechia",
        "STATUS:TENTATIVE",
        "END:VEVENT",
      ].join("\r\n"),
    );

    expect(parseIcs(feed)).toMatchObject([
      {
        title: "#2 meetup ostravské bastlírny",
        date: "2026-12-09",
        start: "18:00",
        end: "21:00",
        place: "Quest Lounge",
        url: "https://luma.com/gh5e9jbl",
      },
    ]);
  });

  it("handles summer time and skips cancelled events", () => {
    const feed = ics(
      vevent(`
        DTSTART:20270707T160000Z
        DTEND:20270707T190000Z
        SUMMARY:Letní bastlení
      `),
      vevent(`
        DTSTART:20270714T160000Z
        SUMMARY:Zrušené setkání
        STATUS:CANCELLED
      `),
    );

    expect(parseIcs(feed)).toMatchObject([{ title: "Letní bastlení", date: "2027-07-07", start: "18:00", end: "21:00", place: undefined }]);
  });
});

describe("selectUpcoming", () => {
  it("returns the three nearest events that have not ended, soonest first", () => {
    const events = parseIcs(ics(meetup(4, "30"), meetup(1, "02"), meetup(3, "23"), meetup(2, "09"), meetup(5, "31")));
    // 2 Dec 2026 19:30 Prague: meetup #1 is still running.
    const upcoming = selectUpcoming(events, new Date("2026-12-02T18:30:00Z"));

    expect(upcoming.map((event) => event.title)).toEqual([
      "#1 meetup ostravské bastlírny",
      "#2 meetup ostravské bastlírny",
      "#3 meetup ostravské bastlírny",
    ]);
    expect(upcoming[0]).not.toHaveProperty("startsAt");
  });

  it("drops an event once it has ended", () => {
    const events = parseIcs(ics(meetup(1, "02"), meetup(2, "09")));
    expect(selectUpcoming(events, new Date("2026-12-02T20:00:00Z")).map((event) => event.url)).toEqual(["https://luma.com/meetup2"]);
  });
});

describe("getUpcomingEvents", () => {
  afterEach(() => vi.restoreAllMocks());

  it("loads the Luma feed", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(ics(meetup(2, "09"))));
    const events = await getUpcomingEvents(new Date("2026-12-01T10:00:00Z"));

    expect(fetchMock).toHaveBeenCalledWith(LUMA_ICS_URL, expect.anything());
    expect(events).toHaveLength(1);
  });

  it("returns no events when Luma is unavailable", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 503 }));
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await getUpcomingEvents()).toEqual([]);
  });
});
