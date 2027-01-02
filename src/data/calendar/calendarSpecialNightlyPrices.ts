import type { CalendarResourceId } from "./calendarPricing";

/**
 * 特殊日期直接預訂價；優先於一般日期與連假價格。
 * 2027 年春節 2/4～2/10 入住晚：熱氣球房、雲朵房皆為 7,800 元。
 */
export const calendarSpecialNightlyPrices: Readonly<Record<string, number>> = {
  "2027-02-04": 7800,
  "2027-02-05": 7800,
  "2027-02-06": 7800,
  "2027-02-07": 7800,
  "2027-02-08": 7800,
  "2027-02-09": 7800,
  "2027-02-10": 7800,
};

/** 單一房型的指定入住夜價格，優先於全房型的特殊日期價格。 */
export const calendarSpecialNightlyPricesByResource: Readonly<
  Record<string, Readonly<Partial<Record<CalendarResourceId, number>>>>
> = {
  // 2027-01-09 熱氣球房單晚限定；不調整雲朵房或其他日期。
  "2027-01-09": { balloon: 6800 },
};
