import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const context = { window: {} };
vm.createContext(context);
vm.runInContext(
  fs.readFileSync(new URL("../assets/js/camp-calendar-pricing.js", import.meta.url), "utf8"),
  context
);

const pricing = context.window.CampCalendarPricing;

function displayedPrice(room, ymd) {
  const [year, month, day] = ymd.split("-").map(Number);
  const display = pricing.resolveResourceRowDisplay(room, year, month - 1, day, false);
  const match = display.formattedPrice.match(/\$([\d,]+)/);
  return match ? Number(match[1].replace(/,/g, "")) : null;
}

test("2027 官方連假依各房型價格，春節指定期間優先", () => {
  const holidayNights = [
    "2026-12-31", "2027-01-01", "2027-01-02",
    "2027-02-04", "2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09",
    "2027-02-26", "2027-02-27", "2027-02-28",
    "2027-04-02", "2027-04-03", "2027-04-04", "2027-04-05",
    "2027-04-29", "2027-04-30", "2027-05-01",
    "2027-10-08", "2027-10-09", "2027-10-10",
    "2027-10-22", "2027-10-23", "2027-10-24",
    "2027-12-23", "2027-12-24", "2027-12-25",
    "2027-12-30", "2027-12-31", "2028-01-01"
  ];

  for (const ymd of holidayNights) {
    assert.equal(displayedPrice("balloon", ymd), 7800, `${ymd} 熱氣球房`);
    const cloudPrice = ymd >= "2027-02-04" && ymd <= "2027-02-10" ? 7800 : 6800;
    assert.equal(displayedPrice("cloud", ymd), cloudPrice, `${ymd} 雲朵房`);
  }
});

test("一般週一至週四兩房均為 4,800 元，週五至週日維持原價", () => {
  for (const [ymd, balloon, cloud] of [
    ["2027-01-11", 4800, 4800],
    ["2027-01-12", 4800, 4800],
    ["2027-01-13", 4800, 4800],
    ["2027-01-14", 4800, 4800],
    ["2027-01-15", 6800, 6000],
    ["2027-01-16", 7500, 6800],
    ["2027-01-17", 5800, 5000],
  ]) {
    assert.equal(displayedPrice("balloon", ymd), balloon, ymd);
    assert.equal(displayedPrice("cloud", ymd), cloud, ymd);
  }
});

test("官方連假最後一天回到各房型一般價格", () => {
  const finalDates = [
    "2027-01-03", "2027-02-11", "2027-03-01", "2027-04-06", "2027-05-02",
    "2027-10-11", "2027-10-25", "2027-12-26", "2028-01-02"
  ];

  for (const ymd of finalDates) {
    const sunday = new Date(ymd).getUTCDay() === 0;
    assert.equal(displayedPrice("balloon", ymd), sunday ? 5800 : 4800, `${ymd} 熱氣球房`);
    assert.equal(displayedPrice("cloud", ymd), sunday ? 5000 : 4800, `${ymd} 雲朵房`);
  }
});

test("春節前夕 2027-02-03 維持各房型原有連假價格", () => {
  assert.equal(displayedPrice("balloon", "2027-02-03"), 7800);
  assert.equal(displayedPrice("cloud", "2027-02-03"), 6800);
});

test("2027 春節 2/4～2/10 每晚兩房均為 7,800 元，已預訂優先", () => {
  for (let day = 4; day <= 10; day++) {
    const ymd = `2027-02-${String(day).padStart(2, "0")}`;
    for (const room of ["balloon", "cloud"]) {
      assert.equal(displayedPrice(room, ymd), 7800, `${ymd} ${room}`);
      const booked = pricing.resolveResourceRowDisplay(room, 2027, 1, day, true);
      assert.equal(booked.kind, "booked", `${ymd} ${room} 已預訂`);
      assert.equal("formattedPrice" in booked, false);
    }
    assert.equal(pricing.resolveResourceRowDisplay("rv", 2027, 1, day, false).kind, "hidden");
  }
});


test("2027/01/09 僅熱氣球房特定入住夜為 6,800 元，其他房型及日期不變", () => {
  assert.equal(displayedPrice("balloon", "2027-01-09"), 6800);
  assert.equal(displayedPrice("cloud", "2027-01-09"), 6800);
  assert.equal(displayedPrice("balloon", "2027-01-16"), 7500);
  assert.equal(displayedPrice("balloon", "2027-01-10"), 5800);
  assert.equal(displayedPrice("balloon", "2027-02-06"), 7800);
  for (const room of ["balloon", "cloud"]) {
    const booked = pricing.resolveResourceRowDisplay(room, 2027, 0, 9, true);
    assert.equal(booked.kind, "booked");
    assert.equal("formattedPrice" in booked, false);
  }
  assert.equal(pricing.resolveResourceRowDisplay("rv", 2027, 0, 9, false).kind, "hidden");
});
