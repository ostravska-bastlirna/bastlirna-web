export type Event = {
  title: string;
  /** ISO date in Prague time, e.g. "2026-11-25" */
  date: string;
  /** Local Prague time "HH:MM" */
  start?: string;
  /** Local Prague time "HH:MM" */
  end?: string;
  place?: string;
  url?: string;
};

/** Public iCal feed of the Luma calendar at luma.com/ostravska-bastlirna. */
export const LUMA_ICS_URL = "https://api.lu.ma/ics/get?entity=calendar&id=cal-0gIExr5jh7tjvqV";

/** How long a fetched feed is reused before Luma is asked again, in seconds. */
const FEED_REVALIDATE = 300;

const UPCOMING_LIMIT = 3;

type CalendarEvent = Event & { startsAt: Date; endsAt: Date };

/** Converts a Prague wall-clock date and time to an absolute Date. */
const pragueTime = (date: string, time: string) => {
  const asUtc = new Date(`${date}T${time}:00Z`);
  const inPrague = new Date(asUtc.toLocaleString("en-US", { timeZone: "Europe/Prague" }));
  const inUtc = new Date(asUtc.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(asUtc.getTime() - (inPrague.getTime() - inUtc.getTime()));
};

const pragueParts = (instant: Date) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Prague",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(instant)
      .map(({ type, value }) => [type, value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
};

/** Parses an iCal date value: "20261209T170000Z" (UTC), "20261209T180000" (Prague) or "20261209" (all day). */
const parseIcsDate = (value: string) => {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2}(Z)?)?$/.exec(value.trim());
  if (!match) return undefined;
  const [, year, month, day, hour, minute, utc] = match;
  const date = `${year}-${month}-${day}`;
  if (!hour) return { instant: pragueTime(date, "00:00"), allDay: true };
  const instant = utc ? new Date(`${date}T${hour}:${minute}:00Z`) : pragueTime(date, `${hour}:${minute}`);
  return { instant, allDay: false };
};

const unescapeText = (value: string) => value.replace(/\\([\\,;nN])/g, (_, char: string) => (char.toLowerCase() === "n" ? "\n" : char));

/** Extracts events from an iCal (RFC 5545) document as published by Luma. */
export const parseIcs = (ics: string): CalendarEvent[] => {
  const unfolded = ics.replace(/\r?\n[ \t]/g, "");
  const blocks = unfolded.split(/\r?\nBEGIN:VEVENT\r?\n/).slice(1);

  return blocks.flatMap((block) => {
    const props = new Map<string, string>();
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("END:VEVENT")) break;
      const match = /^([A-Z-]+)(?:;[^:]*)?:(.*)$/.exec(line);
      if (match && !props.has(match[1])) props.set(match[1], match[2]);
    }

    const start = parseIcsDate(props.get("DTSTART") ?? "");
    const title = unescapeText(props.get("SUMMARY") ?? "").trim();
    if (!start || !title || props.get("STATUS") === "CANCELLED") return [];

    const end = parseIcsDate(props.get("DTEND") ?? "");
    const endsAt = end?.instant ?? new Date(start.instant.getTime() + 24 * 60 * 60 * 1000);
    const startParts = pragueParts(start.instant);
    const location = unescapeText(props.get("LOCATION") ?? "").trim();
    const url = /https:\/\/(?:luma\.com|lu\.ma)\/[\w-]+/.exec(unescapeText(props.get("DESCRIPTION") ?? ""))?.[0];

    return [{
      title,
      date: startParts.date,
      start: start.allDay ? undefined : startParts.time,
      end: start.allDay || !end ? undefined : pragueParts(end.instant).time,
      // Luma writes "Venue, street, city, country"; the venue name is enough on the site.
      place: location && !location.startsWith("http") ? location.split(",")[0].trim() : undefined,
      url,
      startsAt: start.instant,
      endsAt,
    }];
  });
};

/** The nearest events that have not ended yet, soonest first. */
export const selectUpcoming = (events: CalendarEvent[], now = new Date(), limit = UPCOMING_LIMIT): Event[] =>
  events
    .filter((event) => event.endsAt > now)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .slice(0, limit)
    .map(({ title, date, start, end, place, url }) => ({ title, date, start, end, place, url }));

/** Loads the nearest upcoming events from the Luma calendar; an unreachable feed yields an empty list. */
export const getUpcomingEvents = async (now = new Date()): Promise<Event[]> => {
  try {
    const response = await fetch(LUMA_ICS_URL, { next: { revalidate: FEED_REVALIDATE } });
    if (!response.ok) throw new Error(`Luma feed responded with ${response.status}`);
    return selectUpcoming(parseIcs(await response.text()), now);
  } catch (error) {
    console.error("Failed to load events from Luma", error);
    return [];
  }
};

/** "18:00"–"21:00" → "18–21 h", "18:30"–"21:00" → "18:30–21 h" */
export const formatTime = ({ start, end }: Event) => {
  const short = (time: string) => time.replace(/:00$/, "");
  if (!start) return undefined;
  return `${short(start)}${end ? `–${short(end)}` : ""} h`;
};
