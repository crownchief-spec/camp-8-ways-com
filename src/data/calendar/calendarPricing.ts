/**
 * 查詢空房頁：各房型官網訂房價（單位：新台幣，未稅／總價依營主實際為準）
 * 修改價格請只改此檔。
 */
export type CalendarResourceId = "balloon" | "cloud" | "rv";

export interface PricedCalendarResource {
  /** 完整名稱（圖例、維運用） */
  label: string;
  /** 月曆格內簡稱 */
  shortLabel: string;
  /** 一般週一至週四入住晚 */
  weekday: number;
  sunday: number;
  friday: number;
  saturday: number;
  /** 官方連假每一天所對應的前一住宿晚，以及每年 12/31 跨年夜 */
  longHoliday: number;
  showPrice: true;
}

export interface UnpricedCalendarResource {
  label: string;
  shortLabel: string;
  showPrice: false;
}

export const calendarResourcePricing: {
  balloon: PricedCalendarResource;
  cloud: PricedCalendarResource;
  rv: UnpricedCalendarResource;
} = {
  balloon: {
    label: "熱氣球房",
    shortLabel: "熱氣球",
    weekday: 4800,
    sunday: 5800,
    friday: 6800,
    saturday: 7500,
    longHoliday: 7800,
    showPrice: true,
  },
  cloud: {
    label: "雲朵房",
    shortLabel: "雲朵",
    weekday: 4800,
    sunday: 5000,
    friday: 6000,
    saturday: 6800,
    longHoliday: 6800,
    showPrice: true,
  },
  rv: {
    label: "露營車",
    shortLabel: "露營車",
    showPrice: false,
  },
};
