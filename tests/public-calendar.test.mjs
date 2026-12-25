import assert from "node:assert/strict";
import test from "node:test";

import { buildPublicAvailabilityIcs } from "../functions/_lib/public-calendar.js";
import { mergeAndParseCalendars } from "../functions/_lib/ics-parser.js";

const campIcs = [
  "BEGIN:VCALENDAR",
  "BEGIN:VEVENT",
  "UID:private-camp-id@example.com",
  "DTSTART;VALUE=DATE:20261108",
  "DTEND;VALUE=DATE:20261110",
  "SUMMARY:熱氣球房 王小明 0912-345-678",
  "DESCRIPTION:身分證字號 A123456789\\n住宿費 5800",
  "LOCATION:私人住址",
  "END:VEVENT",
  "END:VCALENDAR"
].join("\r\n");

const rvIcs = [
  "BEGIN:VCALENDAR",
  "BEGIN:VEVENT",
  "UID:private-rv-id@example.com",
  "DTSTART;VALUE=DATE:20261112",
  "DTEND;VALUE=DATE:20261115",
  "SUMMARY:露營車 李小華",
  "DESCRIPTION:電話 0988-765-432",
  "END:VEVENT",
  "END:VCALENDAR"
].join("\r\n");

test("public availability calendar keeps only dates, room types and status", () => {
  const publicIcs = buildPublicAvailabilityIcs({
    campIcs,
    rvIcs,
    now: new Date("2026-10-18T00:00:00+08:00")
  });

  assert.match(publicIcs, /X-JOYFOREST-PUBLIC:1/);
  assert.match(publicIcs, /SUMMARY:已預訂 熱氣球房/);
  assert.match(publicIcs, /SUMMARY:已預訂 露營車/);
  assert.doesNotMatch(publicIcs, /王小明|李小華|0912|0988|A123456789|私人住址|5800/);
  assert.doesNotMatch(publicIcs, /^(DESCRIPTION|LOCATION|ATTENDEE|ORGANIZER|CONTACT):/m);
});

test("public calendar output is stable when Google changes event order", () => {
  const eventA = [
    "BEGIN:VEVENT",
    "DTSTART;VALUE=DATE:20261108",
    "DTEND;VALUE=DATE:20261109",
    "SUMMARY:熱氣球房 A",
    "END:VEVENT"
  ].join("\r\n");
  const eventB = [
    "BEGIN:VEVENT",
    "DTSTART;VALUE=DATE:20261110",
    "DTEND;VALUE=DATE:20261111",
    "SUMMARY:雲朵房 B",
    "END:VEVENT"
  ].join("\r\n");
  const wrap = (events) => ["BEGIN:VCALENDAR", ...events, "END:VCALENDAR"].join("\r\n");
  const args = { rvIcs: "BEGIN:VCALENDAR\r\nEND:VCALENDAR", now: new Date("2026-10-18T00:00:00+08:00") };

  const first = buildPublicAvailabilityIcs({ ...args, campIcs: wrap([eventA, eventB, eventA]) });
  const second = buildPublicAvailabilityIcs({ ...args, campIcs: wrap([eventB, eventA]) });

  assert.equal(first, second);
  assert.equal((first.match(/SUMMARY:已預訂 熱氣球房/g) || []).length, 1);
});

test("room counts stay separate and negated package text does not occupy both rooms", () => {
  const twoRooms = [
    "BEGIN:VEVENT",
    "DTSTART;VALUE=DATE:20261026",
    "DTEND;VALUE=DATE:20261027",
    "SUMMARY:雲朵房2、熱氣球房2",
    "END:VEVENT"
  ].join("\r\n");
  const cloudOnly = [
    "BEGIN:VEVENT",
    "DTSTART;VALUE=DATE:20261027",
    "DTEND;VALUE=DATE:20261028",
    "SUMMARY:雲朵房包區沒包場，兩個人",
    "END:VEVENT"
  ].join("\r\n");
  const source = ["BEGIN:VCALENDAR", twoRooms, cloudOnly, "END:VCALENDAR"].join("\r\n");
  const publicIcs = buildPublicAvailabilityIcs({
    campIcs: source,
    rvIcs: "BEGIN:VCALENDAR\r\nEND:VCALENDAR",
    now: new Date("2026-10-26T00:00:00+08:00")
  });
  const events = mergeAndParseCalendars(publicIcs, publicIcs);
  const oct26 = events.find((event) => event.checkInYmd === "2026-10-26");
  const oct27 = events.find((event) => event.checkInYmd === "2026-10-27");

  assert.deepEqual(oct26.roomTags.sort(), ["balloon", "cloud"]);
  assert.deepEqual(oct26.guestCountsByRoom, { balloon: 2, cloud: 2 });
  assert.equal(oct26.guestCount, 4);
  assert.deepEqual(oct27.roomTags, ["cloud"]);
  assert.deepEqual(oct27.guestCountsByRoom, { cloud: 2 });
  assert.equal(oct27.guestCount, 2);
  assert.doesNotMatch(publicIcs, /沒包場/);
});


test("separate dated room references do not block the other tent", () => {
  const event = (start, end, summary, description = "") => [
    "BEGIN:VEVENT", "DTSTART;VALUE=DATE:" + start, "DTEND;VALUE=DATE:" + end,
    "SUMMARY:" + summary, "DESCRIPTION:" + description, "END:VEVENT"
  ].join("\r\n");
  const source = ["BEGIN:VCALENDAR",
    event("20270109", "20270110", "雲朵房四人", "本筆雲朵房。\\n另有2027/3/6熱氣球房獨立訂單：訂金待收。"),
    event("20270220", "20270221", "包場", "熱氣球房與雲朵房各4人"),
    event("20270305", "20270306", "？包場", "兩帳暫留"),
    event("20270306", "20270307", "熱氣球房包區四人", "本筆為熱氣球房包區，另一帳可另接客。\\n另一筆2027/1/9雲朵房訂金2500元已確認，兩筆訂單分開，不互相沖款。"),
    event("20261230", "20261231", "熱氣球房四人", "沒有包場，雲朵房仍可接其他訂單。"),
    event("20270313", "20270314", "熱氣球房", "本筆也預訂雲朵房")
  , "END:VCALENDAR"].join("\r\n");
  const empty = "BEGIN:VCALENDAR\r\nEND:VCALENDAR";
  const output = buildPublicAvailabilityIcs({ campIcs: source, rvIcs: empty, now: new Date("2026-12-25T00:00:00+08:00") });
  const publicEvents = mergeAndParseCalendars(output, output);
  const rawEvents = mergeAndParseCalendars(source, empty);
  for (const events of [publicEvents, rawEvents]) {
    const tags = date => events.find(e => e.checkInYmd === date)?.roomTags.slice().sort();
    assert.deepEqual(tags("2027-01-09"), ["cloud"]);
    assert.deepEqual(tags("2027-02-20"), ["balloon", "cloud"]);
    assert.deepEqual(tags("2027-03-06"), ["balloon"]);
    assert.deepEqual(tags("2026-12-30"), ["balloon"]);
    assert.deepEqual(tags("2027-03-13"), ["balloon", "cloud"]);
  }
  assert.equal(publicEvents.some(e => e.checkInYmd === "2027-03-05"), false);
  assert.doesNotMatch(output, /訂金|另一筆|另有/);
});
