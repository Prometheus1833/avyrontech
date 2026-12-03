export const calendarText = (v: string) =>
  v.replace(/\\/g, "\\\\").replace(/[,;]/g, "\\$&").replace(/\r?\n/g, "\\n");
export function fold(line: string) {
  let result = "",
    bytes = 0;
  for (const char of line) {
    const n = new TextEncoder().encode(char).length;
    if (bytes + n > 74) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += n;
  }
  return result;
}

export function calendarEvent(
  id: string,
  stamp: number,
  title: string,
  date: string,
  options: { location?: string; description?: string; reminderDays?: number; startUtc?: number; minutes?: number },
) {
  const lines = [
    "BEGIN:VEVENT",
    "UID:" + id + "@avyron.ro",
    "DTSTAMP:" +
      new Date(stamp)
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, ""),
    ...(options.startUtc === undefined
      ? ["DTSTART;VALUE=DATE:" + date.replace(/-/g, "")]
      : ["DTSTART:" + new Date(options.startUtc).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""),
         "DURATION:PT" + options.minutes + "M"]),
    "SUMMARY:" + calendarText(title),
  ];
  if (options.location)
    lines.push("LOCATION:" + calendarText(options.location));
  if (options.description)
    lines.push("DESCRIPTION:" + calendarText(options.description));
  if (options.reminderDays !== undefined)
    lines.push(
      "BEGIN:VALARM",
      "TRIGGER:-P" + options.reminderDays + "D",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + calendarText(title),
      "END:VALARM",
    );
  return [...lines, "END:VEVENT"].map(fold).join("\r\n");
}

export function calendarFile(events: string[]) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AVYRON//AVY Studio//EN",
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
