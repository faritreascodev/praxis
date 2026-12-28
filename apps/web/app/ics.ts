import type { Block } from "./model";
const rules = {
  daily: "FREQ=DAILY",
  weekdays: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",
  weekly: "FREQ=WEEKLY",
  monthly: "FREQ=MONTHLY",
};
const text = (s: string) =>
  s.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\r?\n/g, "\\n");
// RFC 5545 limits lines to 75 octets. Continuations start with a space.
function fold(line: string) {
  const out: string[] = [];
  let part = "",
    size = 0;
  for (const c of line) {
    const n = new TextEncoder().encode(c).length;
    if (size + n > 73) {
      out.push(part);
      part = " ";
      size = 1;
    }
    part += c;
    size += n;
  }
  return [...out, part].join("\r\n");
}
export function calendar(events: Block[], stamp = new Date()) {
  const compact = (s: string) => s.replace(/[-:]/g, "");
  const now = compact(stamp.toISOString()).slice(0, 15) + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PRAXIS//ES",
    "CALSCALE:GREGORIAN",
  ];
  for (const e of events) {
    let rule = "";
    if (e.repeat) {
      const day = Number(e.day.slice(8));
      rule = rules[e.repeat];
      if (e.repeat === "monthly" && day > 28)
        rule +=
          ";BYMONTHDAY=" +
          Array.from({ length: day - 27 }, (_, i) => 28 + i).join(",") +
          ";BYSETPOS=-1";
      if (e.until) rule += ";UNTIL=" + compact(e.until) + "T235959";
    }
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + e.id + "@praxis",
      "DTSTAMP:" + now,
      "DTSTART:" + compact(e.day) + "T" + compact(e.starts) + "00",
      "DTEND:" + compact(e.day) + "T" + compact(e.ends) + "00",
      "SUMMARY:" + text(e.title),
      ...(e.detail ? ["DESCRIPTION:" + text(e.detail)] : []),
      ...(rule ? ["RRULE:" + rule] : []),
      "END:VEVENT",
    );
  }
  return [...lines, "END:VCALENDAR", ""].map(fold).join("\r\n");
}
