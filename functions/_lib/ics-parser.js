import {
  isPrivateBookingText,
  parseStatedPriceFromText
} from "./stated-price.js";

export { isPrivateBookingText, parseStatedPriceFromText };

const TZ = "Asia/Taipei";

const CAMP_CALENDAR_NAME = "Joyforest露營區";
const RV_CALENDAR_NAME = "露營車";

const ROOM_META = {
  balloon: { id: "balloon", label: "熱氣球房", css: "balloon" },
  cloud: { id: "cloud", label: "雲朵房", css: "cloud" },
  rv: { id: "rv", label: "露營車", css: "rv" }
};

function unfoldIcs(text) {
  return text.replace(/\r\n/g, "\n").replace(/\n[\t ]/g, "");
}

function unescapeIcsText(value) {
  if (!value) return "";
  return value
    .replace(/\\n/g, "\n")
    .replace(/\\N/g, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function parseIcsDateProp(prop) {
  if (!prop) return { date: null, hasTime: false, isAllDay: false };
  const keyPart = prop.keyPart;
  const value = prop.value.trim();
  const isAllDay = keyPart.indexOf("VALUE=DATE") !== -1;

  if (isAllDay) {
    const y = parseInt(value.slice(0, 4), 10);
    const m = parseInt(value.slice(4, 6), 10) - 1;
    const d = parseInt(value.slice(6, 8), 10);
    return { date: new Date(y, m, d, 0, 0, 0, 0), hasTime: false, isAllDay: true };
  }

  if (/^\d{8}T\d{6}Z?$/.test(value)) {
    const ds = value.slice(0, 8);
    const ts = value.slice(9, 15);
    const iso =
      ds.slice(0, 4) +
      "-" +
      ds.slice(4, 6) +
      "-" +
      ds.slice(6, 8) +
      "T" +
      ts.slice(0, 2) +
      ":" +
      ts.slice(2, 4) +
      ":" +
      ts.slice(4, 6) +
      (value.endsWith("Z") ? "Z" : "");
    return { date: new Date(iso), hasTime: true, isAllDay: false };
  }

  const parsed = Date.parse(value);
  if (isNaN(parsed)) return { date: null, hasTime: false, isAllDay: false };
  return { date: new Date(parsed), hasTime: true, isAllDay: false };
}

function parseEventBlock(chunk) {
  const props = {};
  const lines = chunk.split("\n");
  let nestedDepth = 0;

  for (const line of lines) {
    if (line.startsWith("BEGIN:")) {
      nestedDepth += 1;
      continue;
    }
    if (line.startsWith("END:")) {
      nestedDepth -= 1;
      continue;
    }
    if (nestedDepth !== 0) continue;

    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const keyPart = line.slice(0, idx);
    const value = line.slice(idx + 1);
    const key = keyPart.split(";")[0];
    if (!props[key]) props[key] = { keyPart, value };
  }

  return props;
}

const PACKAGE_BOOKING_NEGATION_RE = /(?:沒(?:有)?|未|不|非|不是|並非)\s*(?:全區\s*)?包場/g;

export function hasPositivePackageBooking(text) {
  return String(text || "").replace(PACKAGE_BOOKING_NEGATION_RE, "").includes("包場");
}

export function stripAvailableRoomMentions(text) {
  return String(text || "")
    // DESCRIPTION may contain escaped ICS newlines in the public calendar fast path.
    .replace(/\\[nN]/g, "\n")
    // An explicitly separate, dated reservation is not a room in this booking.
    // Only remove standalone reference lines naming another order, not ordinary room descriptions.
    .replace(/^[ \t]*(?:[•・-][ \t]*)?(?:另一筆|另有(?:一筆)?|另筆)[ \t]*(?:\d{4}[年/.\-])?\d{1,2}[月/.\-]\d{1,2}(?:日|號)?[ \t]*(?:雲朵房?|熱氣球房?)[^\n]*/gm, "")
    .replace(/(?:雲朵房?|熱氣球房?)\s*(?:仍|也)?\s*可(?:以)?\s*接(?:受)?\s*(?:其他|別的)\s*(?:訂單|預訂|預約)/g, "");
}

function classifyTags(summary, description, isRvCalendar, xTag) {
  const text = isRvCalendar
    ? (summary || "") + "\n" + (description || "")
    : stripAvailableRoomMentions((summary || "") + "\n" + (description || ""));
  const tags = [];
  if (hasPositivePackageBooking(text)) {
    tags.push("balloon");
    tags.push("cloud");
  }
  if (text.indexOf("熱氣球") !== -1) tags.push("balloon");
  if (text.indexOf("雲朵") !== -1) tags.push("cloud");
  if (text.indexOf("露營車") !== -1) tags.push("rv");
  if (isRvCalendar || (xTag && xTag.value === "rv")) {
    if (tags.indexOf("rv") === -1) tags.push("rv");
  }
  return [...new Set(tags)];
}

function parseGuestNumber(value) {
  if (/^\d+$/.test(value)) return parseInt(value, 10);
  const digits = { 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  if (value === "十") return 10;
  if (value.includes("十")) {
    const [tens, ones] = value.split("十");
    return (tens ? digits[tens] : 1) * 10 + (ones ? digits[ones] : 0);
  }
  return digits[value] ?? null;
}

export function parseRoomGuestCounts(text) {
  const counts = {};
  const source = String(text || "");
  const number = "(\\d+|[一二兩三四五六七八九十]+)";
  const patterns = {
    cloud: new RegExp("(?:雲朵房?|左邊(?:帳篷)?)\\s*(?:入住)?\\s*" + number + "\\s*(?:個)?\\s*(?:人|位)?"),
    balloon: new RegExp("(?:熱氣球房?|右邊(?:帳篷)?)\\s*(?:入住)?\\s*" + number + "\\s*(?:個)?\\s*(?:人|位)?")
  };
  for (const [room, pattern] of Object.entries(patterns)) {
    const match = source.match(pattern);
    if (!match) continue;
    const count = parseGuestNumber(match[1]);
    if (count != null) counts[room] = count;
  }
  return counts;
}

export function parseGuestInfo(text) {
  const info = {
    totalGuests: null,
    adults: null,
    children: null
  };
  if (!text) return info;

  const bigSmall = text.match(/(\d+)\s*大\s*(\d+)\s*小/);
  if (bigSmall) {
    info.adults = parseInt(bigSmall[1], 10);
    info.children = parseInt(bigSmall[2], 10);
    info.totalGuests = info.adults + info.children;
    return info;
  }

  const bigOnly = text.match(/(\d+)\s*大(?!\s*\d)/);
  if (bigOnly) {
    info.adults = parseInt(bigOnly[1], 10);
    info.totalGuests = info.adults;
  }

  const people = text.match(/(\d+|[一二兩三四五六七八九十]+)\s*(?:個)?\s*(?:人|位)/);
  if (people && info.totalGuests == null) info.totalGuests = parseGuestNumber(people[1]);

  const adultLabel = text.match(/成人\s*[:：]?\s*(\d+)/);
  const childLabel = text.match(/兒童\s*[:：]?\s*(\d+)/);
  if (adultLabel) info.adults = parseInt(adultLabel[1], 10);
  if (childLabel) info.children = parseInt(childLabel[1], 10);
  if (info.adults != null && info.children != null) {
    info.totalGuests = info.adults + info.children;
  }

  return info;
}

function parseBookingSource(text) {
  if (!text) return null;
  const sources = [
    { re: /airbnb/i, label: "Airbnb" },
    { re: /(?:^|[^a-z])bnb(?:[^a-z]|$)/i, label: "Airbnb" },
    { re: /agoda/i, label: "Agoda" },
    { re: /booking\.com|booking/i, label: "Booking.com" },
    { re: /whatsapp/i, label: "WhatsApp" },
    { re: /line/i, label: "LINE" },
    { re: /粉專|facebook/i, label: "Facebook 粉專" },
    { re: /官網|網站/i, label: "官網" },
    { re: /電話/i, label: "電話" },
    { re: /直接/i, label: "直接訂房" }
  ];
  for (const s of sources) {
    if (s.re.test(text)) return s.label;
  }
  return null;
}

const localDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

function localDateParts(date) {
  const parts = localDateFormatter.formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return {
    y: parseInt(get("year"), 10),
    m: parseInt(get("month"), 10) - 1,
    d: parseInt(get("day"), 10)
  };
}

function diffLocalDays(startDate, endDate) {
  const s = localDateParts(startDate);
  const e = localDateParts(endDate);
  const sUtc = Date.UTC(s.y, s.m, s.d);
  const eUtc = Date.UTC(e.y, e.m, e.d);
  return Math.round((eUtc - sUtc) / 86400000);
}

function countNights(start, end, isAllDay) {
  if (!start || !end) return null;
  if (isAllDay) {
    const nights = diffLocalDays(start, end);
    return Math.max(nights, 0);
  }
  let nights = diffLocalDays(start, end);
  if (nights < 1 && end > start) nights = 1;
  return nights;
}

const dateFormatterTaipei = new Intl.DateTimeFormat("zh-TW", {
  timeZone: TZ,
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "short"
});

function formatDateTaipei(date) {
  return dateFormatterTaipei.format(date);
}

const timeFormatterTaipei = new Intl.DateTimeFormat("zh-TW", {
  timeZone: TZ,
  hour: "numeric",
  minute: "2-digit",
  hour12: true
});

function formatTimeTaipei(date) {
  return timeFormatterTaipei.format(date);
}

function formatIsoTaipei(date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(date);
}

function getStayStatus(now, start, end) {
  const t = now.getTime();
  const s = start.getTime();
  const e = end.getTime();
  if (t >= e) return "checked-out";
  if (t >= s && t < e) return "staying";
  return "check-in";
}

function parseIcsEvents(icsText, calendarName, isRvCalendar, dateRange) {
  const raw = unfoldIcs(icsText);
  const isPublicSnapshot = raw.includes("X-JOYFOREST-PUBLIC:1");
  const parts = raw.split(/BEGIN:VEVENT\r?\n/);
  const events = [];
  // Keep a margin for UTC/local date boundaries and all-day events with no DTEND.
  const rawFrom = dateRange && new Date(Date.parse(dateRange.fromYmd) - 2 * 86400000).toISOString().slice(0, 10).replaceAll("-", "");
  const rawUntil = dateRange && new Date(Date.parse(dateRange.untilYmd) + 86400000).toISOString().slice(0, 10).replaceAll("-", "");

  for (let p = 1; p < parts.length; p++) {
    const chunk = parts[p].split(/END:VEVENT/)[0];
    if (dateRange) {
      const rawStart = chunk.match(/^DTSTART(?:;[^:\n]*)?:(\d{8})/m)?.[1];
      const rawEnd = chunk.match(/^DTEND(?:;[^:\n]*)?:(\d{8})/m)?.[1] || rawStart;
      if ((rawStart && rawStart > rawUntil) || (rawEnd && rawEnd < rawFrom)) continue;
    }
    const props = parseEventBlock(chunk);

    const summary = unescapeIcsText(props.SUMMARY ? props.SUMMARY.value : "");
    const description = unescapeIcsText(props.DESCRIPTION ? props.DESCRIPTION.value : "");
    const location = unescapeIcsText(props.LOCATION ? props.LOCATION.value : "");
    const comment = unescapeIcsText(props.COMMENT ? props.COMMENT.value : "");

    const tags = classifyTags(
      summary,
      description,
      isRvCalendar && !isPublicSnapshot,
      props["X-JOYFOREST-TAG"]
    );
    if (!tags.length) continue;

    const startInfo = parseIcsDateProp(props.DTSTART);
    const endInfo = parseIcsDateProp(props.DTEND);
    if (!startInfo.date) continue;

    let start = startInfo.date;
    let end = endInfo.date;
    const isAllDay = startInfo.isAllDay;
    const hasStartTime = startInfo.hasTime;
    const hasEndTime = endInfo.hasTime;

    if (!end) {
      end = new Date(start.getTime());
      if (isAllDay) end.setDate(end.getDate() + 1);
    }

    const combinedText = [summary, description, comment].filter(Boolean).join("\n");
    const guestInfo = parseGuestInfo(combinedText);
    const guestCountsByRoom = parseRoomGuestCounts(combinedText);
    for (const room of ["cloud", "balloon", "rv"]) {
      const prop = props[`X-JOYFOREST-GUEST-${room.toUpperCase()}`];
      if (!prop || !/^\d+$/.test(prop.value.trim())) continue;
      guestCountsByRoom[room] = parseInt(prop.value.trim(), 10);
    }
    const tentTags = tags.filter((tag) => tag === "cloud" || tag === "balloon");
    if (tentTags.length === 1 && guestCountsByRoom[tentTags[0]] == null && guestInfo.totalGuests != null) {
      guestCountsByRoom[tentTags[0]] = guestInfo.totalGuests;
    }
    const roomCounts = Object.values(guestCountsByRoom);
    if (roomCounts.length >= 2 || (roomCounts.length && guestInfo.totalGuests == null)) {
      guestInfo.totalGuests = roomCounts.reduce((sum, count) => sum + count, 0);
    }
    const bookingSource = parseBookingSource(combinedText);
    const statedPrice = parseStatedPriceFromText(combinedText, bookingSource);
    const isPrivate = isPrivateBookingText(combinedText);
    const nights = countNights(start, end, isAllDay);
    const now = new Date();

    const roomLabels = tags.map((t) => ROOM_META[t]?.label).filter(Boolean);

    events.push({
      id: props.UID ? props.UID.value : `${calendarName}-${p}`,
      roomTags: tags,
      roomLabels,
      roomLabel: roomLabels.join("＋"),
      summary,
      description,
      comment,
      location,
      status: props.STATUS ? props.STATUS.value : "",
      bookingSource,
      statedPrice,
      isPrivate,
      guestCount: guestInfo.totalGuests,
      guestCountsByRoom,
      adults: guestInfo.adults,
      children: guestInfo.children,
      checkInDate: formatDateTaipei(start),
      checkInTime: hasStartTime ? formatTimeTaipei(start) : "",
      checkOutDate: formatDateTaipei(end),
      checkOutTime: hasEndTime ? formatTimeTaipei(end) : "",
      nights,
      stayStatus: getStayStatus(now, start, end),
      isAllDay,
      hasStartTime,
      hasEndTime,
      checkInSort: start.getTime(),
      checkInYmd: (() => {
        const lp = localDateParts(start);
        return `${lp.y}-${String(lp.m + 1).padStart(2, "0")}-${String(lp.d).padStart(2, "0")}`;
      })(),
      checkOutYmd: (() => {
        const lp = localDateParts(end);
        return `${lp.y}-${String(lp.m + 1).padStart(2, "0")}-${String(lp.d).padStart(2, "0")}`;
      })(),
      checkInYm: (() => {
        const lp = localDateParts(start);
        return `${lp.y}-${String(lp.m + 1).padStart(2, "0")}`;
      })()
    });
  }

  return events;
}

/** 台北時區「昨天」的 YYYY-MM-DD */
export function getYesterdayYmdTaipei(now = new Date()) {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
  const [y, m, d] = todayStr.split("-").map((n) => parseInt(n, 10));
  const yesterday = new Date(Date.UTC(y, m - 1, d) - 86400000);
  return (
    yesterday.getUTCFullYear() +
    "-" +
    String(yesterday.getUTCMonth() + 1).padStart(2, "0") +
    "-" +
    String(yesterday.getUTCDate()).padStart(2, "0")
  );
}

/** 台北時區「今天起一個月後」的 YYYY-MM-DD（含當日） */
export function getOneMonthAheadYmdTaipei(now = new Date()) {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
  const [y, m, d] = todayStr.split("-").map((n) => parseInt(n, 10));
  const ahead = new Date(Date.UTC(y, m - 1 + 1, d));
  return (
    ahead.getUTCFullYear() +
    "-" +
    String(ahead.getUTCMonth() + 1).padStart(2, "0") +
    "-" +
    String(ahead.getUTCDate()).padStart(2, "0")
  );
}

/** 顯示區間：昨天 ～ 今天起一個月內 */
export function getStaffDisplayRangeYmd(now = new Date()) {
  return {
    fromYmd: getYesterdayYmdTaipei(now),
    untilYmd: getOneMonthAheadYmdTaipei(now)
  };
}

export function mergeAndParseCalendars(campIcs, rvIcs, dateRange) {
  const campEvents = parseIcsEvents(campIcs, CAMP_CALENDAR_NAME, false, dateRange);
  if (campIcs === rvIcs && String(campIcs || "").includes("X-JOYFOREST-PUBLIC:1")) {
    campEvents.sort((a, b) => a.checkInSort - b.checkInSort);
    return campEvents;
  }
  const rvEvents = parseIcsEvents(rvIcs, RV_CALENDAR_NAME, true, dateRange);
  const all = campEvents.concat(rvEvents);
  all.sort((a, b) => a.checkInSort - b.checkInSort);
  return all;
}

const HOUSEKEEPING_TITLE = /^房務[\s｜|:：-]*(Tina|美好姐)\s*$/i;
const UNCONFIRMED_HOUSEKEEPING = /(?:待房務回覆|待本人回覆|待本人特別確認|待本人確認|未確認出勤|房務未確認|尚未確認出勤|排班狀態\s*[:：]?\s*(?:待確認|待回覆|暫排|未確認)|^\s*暫排(?:\s*[｜|:：]|\s*$)|^\s*(?:待確認|未確認)\s*$)/m;

export function isHousekeepingCalendarEntry(summary) {
  return /^\s*(?:房務|Tina\s*不行|美好姐\s*不行)/i.test(summary);
}

/** Reads housekeeping shifts using their start date in Taipei, including timed shifts. */
export function getHousekeepingAssignments(campIcs, fromYmd, untilYmd) {
  const byDate = {};
  const chunks = unfoldIcs(campIcs).split(/BEGIN:VEVENT\n/).slice(1);
  for (const chunk of chunks) {
    if (!chunk.includes("房務")) continue;
    const props = parseEventBlock(chunk.split("END:VEVENT")[0]);
    const title = unescapeIcsText(props.SUMMARY?.value).trim();
    const match = title.match(HOUSEKEEPING_TITLE);
    if (!match || props.STATUS?.value.trim().toUpperCase() === "CANCELLED") continue;

    const start = props.DTSTART;
    if (!start) continue;
    const raw = start.value.trim();
    if (!/^\d{8}(?:T\d{6}Z?)?$/.test(raw)) continue;
    // All-day and Taipei-local times already carry the work date; UTC times must be converted.
    const date = raw.endsWith("Z")
      ? formatIsoTaipei(parseIcsDateProp(start).date).slice(0, 10)
      : raw.slice(0, 8).replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
    if (date < fromYmd || date > untilYmd) continue;

    const details = unescapeIcsText(props.DESCRIPTION?.value);
    const rooms = [];
    if (/(?:左邊|左帳|雲朵房)/.test(details)) rooms.push("cloud");
    if (/(?:右邊|右帳|熱氣球房)/.test(details)) rooms.push("balloon");
    const confirmed =
      props.STATUS?.value.trim().toUpperCase() !== "TENTATIVE" &&
      !UNCONFIRMED_HOUSEKEEPING.test(details);
    const name = match[1].toLowerCase() === "tina" ? "Tina" : "美好姐";
    const day = byDate[date] ??= { cloud: [], balloon: [], shared: [] };
    const targets = rooms.length ? rooms : ["shared"];
    for (const room of targets) day[room].push({ name, confirmed });
  }

  function assignedShift(shifts) {
    const names = new Set(shifts.map(shift => shift.name));
    if (names.size !== 1) return { name: null, pending: false };
    return {
      name: shifts[0].name,
      pending: shifts.some(shift => !shift.confirmed)
    };
  }

  return Object.fromEntries(Object.entries(byDate).map(([date, day]) => {
    const cloud = assignedShift(day.cloud.length ? day.cloud : day.shared);
    const balloon = assignedShift(day.balloon.length ? day.balloon : day.shared);
    return [
      date,
      {
        cloud: cloud.name,
        balloon: balloon.name,
        pending: { cloud: cloud.pending, balloon: balloon.pending }
      }
    ];
  }));
}
