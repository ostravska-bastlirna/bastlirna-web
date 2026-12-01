import { describe, expect, it } from "vitest";
import { fillTemplate, meetupValues } from "./fill-template";

const input = {
  number: 3,
  date: "2027-01-13",
  time: "18–21 h",
  venue: "Quest Lounge Ostrava",
  venueAddress: "Quest Lounge (28. října 272, Mariánské Hory)",
  registrationUrl: "https://www.ostravska-bastlirna.cz/akce",
  program: ["prezentace vlastních projektů", "sdílení <zkušeností>"],
};

describe("meetupValues", () => {
  it("derives Czech date parts from the ISO date", () => {
    const values = meetupValues(input);
    expect(values).toMatchObject({
      number: "3",
      numberPadded: "03",
      weekday: "středa",
      weekdayOn: "ve středu",
      date: "13. 1.",
      timeFrom: "18 h",
      venueShort: "Quest Lounge",
      registrationUrlShort: "ostravska-bastlirna.cz/akce",
    });
    expect(values.program).toEqual([
      { index: "01", label: "prezentace vlastních projektů" },
      { index: "02", label: "sdílení <zkušeností>" },
    ]);
  });

  it("rejects dates that do not exist", () => {
    expect(() => meetupValues({ ...input, date: "2027-02-30" })).toThrow();
    expect(() => meetupValues({ ...input, date: "13. 1. 2027" })).toThrow();
  });
});

describe("fillTemplate", () => {
  const values = meetupValues(input);

  it("repeats list sections and escapes HTML", () => {
    const { output, unresolved } = fillTemplate(
      "<h1>#{{number}}</h1><ul>{{#program}}<li>[{{index}}] {{label}}</li>{{/program}}</ul>",
      values,
    );
    expect(output).toBe(
      "<h1>#3</h1><ul><li>[01] prezentace vlastních projektů</li><li>[02] sdílení &lt;zkušeností&gt;</li></ul>",
    );
    expect(unresolved).toEqual([]);
  });

  it("keeps plain text unescaped and reports unknown placeholders", () => {
    const { output, unresolved } = fillTemplate("{{#program}}{{label}};{{/program}} {{venueX}}", values, {
      html: false,
    });
    expect(output).toBe("prezentace vlastních projektů;sdílení <zkušeností>; {{venueX}}");
    expect(unresolved).toEqual(["venueX"]);
  });
});
