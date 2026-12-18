import { fetchLiveCalendarSources } from "../../_lib/calendar-fetch.js";
import {
  getHousekeepingAssignments,
  getStaffDisplayRangeYmd,
  isHousekeepingCalendarEntry,
  mergeAndParseCalendars
} from "../../_lib/ics-parser.js";
import { jsonResponse, requireStaffSession } from "../../_lib/staff-auth.js";

// Only the SHA-256 digest of the randomly generated family link key is stored here.
const FAMILY_KEY_HASH = "25761832a74ad77823a84c2935af4fa7a57d36fcd8ccd36a86940c698d367f28";

async function hasFamilyLink(request) {
  const match = request.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/);
  if (!match) return false;
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(match[1]));
  const digest = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
  return digest === FAMILY_KEY_HASH;
}

function toFamilyEvent(event) {
  return {
    roomTags: event.roomTags,
    summary: event.summary,
    guestCount: event.guestCount,
    guestCountsByRoom: event.guestCountsByRoom,
    checkInYmd: event.checkInYmd,
    checkOutYmd: event.checkOutYmd,
    nights: event.nights,
    stayStatus: event.stayStatus
  };
}

export async function onRequestGet({ request, env }) {
  if (!(await hasFamilyLink(request))) {
    let isStaff = false;
    try {
      isStaff = await requireStaffSession(request, env);
    } catch {
      // Invalid or expired management session.
    }
    if (!isStaff) {
      return jsonResponse({ ok: false, error: "請使用完整的家人專用連結，或先登入管理首頁。" }, 401);
    }
  }

  try {
    const { campIcs, rvIcs } = await fetchLiveCalendarSources(env);
    const { fromYmd, untilYmd } = getStaffDisplayRangeYmd();
    const events = mergeAndParseCalendars(campIcs, rvIcs, { fromYmd, untilYmd }).filter(event =>
      event.status !== "CANCELLED" &&
      !isHousekeepingCalendarEntry(event.summary) &&
      event.checkInYmd <= untilYmd &&
      event.checkOutYmd >= fromYmd
    );
    const housekeeping = getHousekeepingAssignments(campIcs, fromYmd, untilYmd);

    return jsonResponse({
      ok: true,
      fetchedAt: new Date().toISOString(),
      fromYmd,
      untilYmd,
      events: events.map(toFamilyEvent),
      housekeeping
    });
  } catch {
    return jsonResponse({ ok: false, error: "無法載入行事曆，請稍後重新整理。" }, 502);
  }
}
