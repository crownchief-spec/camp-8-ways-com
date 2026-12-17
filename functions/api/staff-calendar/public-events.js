import { jsonResponse } from "../../_lib/staff-auth.js";

export function onRequest() {
  return jsonResponse({ ok: false, error: "此訂房行事曆連結已停用。" }, 410);
}
