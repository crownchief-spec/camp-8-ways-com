import { buildAssistantInstructions } from "./line-knowledge.js";
import {
  directKnowledgeReply,
  findRelevantLineKnowledge,
  formatRetrievedKnowledge
} from "./line-knowledge-store.js";

const HOLD_REPLY = "太好了，謝謝您！小編先幫您整理預訂資料，再跟老闆確認檔期與下一步，確認後會盡快回覆您。";
const IMAGE_HOLD_REPLY = "謝謝您，圖片已收到！小編先幫您跟老闆確認圖片內容與相關資料，確認後會盡快回覆您。";
const PAYMENT_HOLD_REPLY = "謝謝您，付款訊息已收到！小編會先幫您核對付款資料與預訂內容，確認後會盡快回覆您。";
const SPECIAL_HOLD_REPLY = "謝謝您跟小編說明需求～這部分需要再確認，小編會先幫您詢問老闆，確認後再回覆您。";
const DISCOUNT_HOLD_REPLY = "謝謝您直接告訴小編預算考量～小編會先幫您整理日期、人數與需求，再跟老闆確認是否有適合的方案；確認後會再回覆您。";
const COMPLAINT_HOLD_REPLY = "很抱歉讓您有這樣的感受，也謝謝您直接告訴小編。小編會先整理您在意的地方，再跟老闆確認後回覆您。";
const REVIEW_HOLD_REPLY = "謝謝您詢問～這部分小編想先幫您確認清楚，會再跟老闆確認資料後回覆您。";
const POLICY_HOLD_REPLY = "謝謝您詢問～取消、退款、改期或付款相關規定需要依這次預約內容確認，小編會先幫您跟老闆核對，再回覆您。";
const CHILD_SEAT_HOLD_REPLY = "謝謝您先確認兒童乘車安全～安全座椅要依小朋友年齡、體型與當次配置確認，小編會先幫您跟老闆核對，再回覆您。";
const INCIDENT_HOLD_REPLY = "先請把車停在安全位置並確認人員狀況；若有事故或受傷請立即報警，必要時撥 119，也請不要私下和解。小編會立刻幫您通知老闆，請再傳目前位置與現場照片。";

const BOOKING_ACTION_RE = /我要(?:預訂|訂房|訂車|下訂)|想(?:預訂|訂房|訂車|下訂)|確認(?:預訂|訂房|訂車|下訂)|幫我(?:保留|預訂|訂房|訂車)|可以(?:下訂|預訂|訂房|訂車)(?:了)?嗎|決定要(?:住|租|訂)|確定要(?:住|租|訂)|就訂這個|保留檔期/i;
const PAYMENT_COMPLETED_RE = /(?:已經?|完成)(?:付款|匯款|轉帳)|(?:付款|匯款|轉帳)(?:完成|好了|成功)|(?:已經?)?付(?:了)?訂金|訂金(?:已付|付了|已匯)|匯款截圖|付款截圖/i;
const DISCOUNT_REQUEST_RE = /議價|便宜(?:一點|一些)|算便宜|殺價|打折|(?:可以|能不能|可不可以|能否|幫我|再).{0,6}(?:優惠|折扣)|(?:優惠|折扣).{0,6}(?:一點|一些|多一點|再多|可以嗎|行嗎)/i;
const COMPLAINT_RE = /太貴|很貴|這麼貴|價格.{0,4}(?:太高|很高|誇張)|搶錢|坑人|坑錢|爛透|客服.{0,4}很爛|騙人|垃圾/i;
const POLICY_RE = /取消|退訂|退款|退費|改期|延期|訂金(?:多少|怎麼付|付款)|付款方式|匯款方式/i;
const CHILD_SEAT_RE = /兒童安全座椅|嬰兒安全座椅|安全座椅|嬰兒座椅|汽座/i;
const LIVE_INCIDENT_RE = /(?:我|我們|剛剛|現在|目前).{0,12}(?:撞到|擦撞|出車禍|發生事故|拋錨|故障|漏水|爆胎|受傷)|(?:撞到了|擦撞了|出車禍了|車壞了|發不動了)/i;
const AVAILABILITY_RE = /檔期|空房|有空|有房|哪(?:一)?天(?:可以|能|有)|幾號(?:可以|能|有)|日期.*(?:可以|能|有空|預訂)|(?:明天|後天|下週|下個月|週[一二三四五六日天]|星期[一二三四五六日天]|禮拜[一二三四五六日天]|\d{1,2}[\/月\-]\d{1,2}).*(?:有空|有房|可以(?:住|租|預約|訂)|能(?:住|租|預約|訂))/i;
const AVAILABILITY_RANGE_FOLLOWUP_RE = /^(?:那|那麼|那請問)?\s*\d{1,2}\s*(?:[\/\-]\s*\d{1,2}|月\s*\d{1,2}\s*日?)\s*(?:到|至|[-~～])\s*\d{1,2}\s*(?:[\/\-]\s*\d{1,2}|月\s*\d{1,2}\s*日?)(?:\s*(?:呢|可以嗎|如何|有嗎))?[？?]?$/i;
const SPECIAL_REQUEST_RE = /特殊需求|例外|通融|議價|優惠一點|便宜(?:一點|一些)|算便宜|殺價|打折|客製佈置|幫忙.{0,4}佈置|抓周佈置|生日佈置|求婚佈置|(?:提前|提早).{0,8}入住|(?:延後|晚點|延遲).{0,8}退房|(?:提早|提前).{0,8}交車|延後.{0,8}還車|異地還車|甲租乙還|長租|包月|企業合作|品牌合作|商業拍攝|婚禮|大型活動|無障礙|輪椅|醫療設備|特殊飲食|開發票|打統編|報帳/i;
const CAMPSITE_RE = /露營區|熱氣球房|雲朵房|圓頂帳篷|豪華露營|包場|住宿|入住|退房/i;
const CAMPERVAN_RE = /露營車|租車|還車|交車|自走式|車宿|駕照/i;
const ROOM_ACCESS_INFO_RE = /自助入住|入住方式|如何入住|怎麼入住|密碼門|房門.{0,8}(?:密碼|鎖|開門)|(?:雲朵房|熱氣球房|房間).{0,10}(?:開門|進門|門鎖)|門鎖|開門密碼|電子門鎖|(?:信箱|鑰匙).{0,12}(?:入住|開門|拿|領|密碼)|(?:入住|開門|拿|取|領).{0,12}(?:信箱|鑰匙)|self[- ]check[- ]in|(?:room|tent).{0,12}(?:door|lock|passcode)|door (?:lock|code)|lockbox|key box|mailbox/i;
const ROOM_ACCESS_REVIEW_RE = /(?:房門|門鎖|密碼門|入住|開門|帳篷|信箱).{0,12}(?:密碼|PIN|passcode).{0,12}(?:多少|幾號|幾碼|什麼|沒收到|不對|錯誤|再給|重傳|不開|不能|無法)|(?:忘記|沒收到|沒有收到|請提供|給我|告訴我|傳給我|重新傳|重發).{0,16}(?:房門|門鎖|入住|開門|信箱).{0,8}(?:密碼|PIN|passcode)|(?:房門|門鎖|密碼門|帳篷門).{0,10}(?:打不開|無法開|不能開)|(?:what(?:'s| is)|send me|didn't receive|forgot|wrong|invalid).{0,28}(?:door|room|tent|check-in).{0,12}(?:code|pin|passcode)/i;
const ROOM_ACCESS_INFO_REPLY = "您好～兩房都採用房門密碼鎖自助入住。抵達後，請直接在您預訂的房門密碼鎖輸入私人入住通知提供的密碼，即可開門。\n\n入住說明：https://camp.8-ways.com/pages/faq";
const ROOM_ACCESS_REVIEW_REPLY = "您好～兩房都採用房門密碼鎖自助入住。這部分小編先幫您核對預訂與私人入住通知，再回覆您。";
const ROOM_ACCESS_INFO_REPLY_EN = "Both tents use a keypad on the room door for self check-in. Please enter the code from your private check-in notice directly on the keypad of your reserved tent.\n\nBooking guide: https://camp.8-ways.com/en/pages/booking/";
const ROOM_ACCESS_REVIEW_REPLY_EN = "Both tents use a keypad on the room door. We’ll check your reservation and private check-in notice first, then get back to you.";
const UNSAFE_OUTPUT_RE = /(?:已|幫您|替您).{0,12}(?:保留|預訂|訂房|訂車)|(?:檔期|日期).{0,8}(?:有空|可預訂|可以訂)|(?:匯款|轉帳)帳號|信用卡號/i;

function taipeiToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

export function detectHumanGate(text) {
  const value = String(text || "");
  if (LIVE_INCIDENT_RE.test(value)) return { reason: "live_incident", reply: INCIDENT_HOLD_REPLY };
  if (PAYMENT_COMPLETED_RE.test(value)) return { reason: "payment_confirmation", reply: PAYMENT_HOLD_REPLY };
  if (BOOKING_ACTION_RE.test(value)) return { reason: "booking_confirmation", reply: HOLD_REPLY };
  if (POLICY_RE.test(value)) return { reason: "booking_policy", reply: POLICY_HOLD_REPLY };
  if (CHILD_SEAT_RE.test(value)) return { reason: "child_seat_request", reply: CHILD_SEAT_HOLD_REPLY };
  if (DISCOUNT_REQUEST_RE.test(value)) return { reason: "special_request", reply: DISCOUNT_HOLD_REPLY };
  if (COMPLAINT_RE.test(value)) return { reason: "customer_complaint", reply: COMPLAINT_HOLD_REPLY };
  if (SPECIAL_REQUEST_RE.test(value)) return { reason: "special_request", reply: SPECIAL_HOLD_REPLY };
  return null;
}

export function isAvailabilityQuestion(text, previousService = null) {
  const value = String(text || "").trim();
  if (/(?:日曆|檔期|有空).{0,12}(?:正式保留|算預訂成功|代表什麼|是什麼意思)/i.test(value)) {
    return false;
  }
  return AVAILABILITY_RE.test(value) || Boolean(previousService && AVAILABILITY_RANGE_FOLLOWUP_RE.test(value));
}

export function needsHumanBookingGate(text) {
  return Boolean(detectHumanGate(text));
}

export function inferService(text, previousService = null) {
  const hasCampsite = CAMPSITE_RE.test(text || "");
  const hasCampervan = CAMPERVAN_RE.test(text || "");
  if (
    previousService === "campervan" &&
    hasCampsite &&
    !hasCampervan &&
    /(?:一定要|需要|可以|能不能|想要|安排|找|建議).{0,12}(?:住|停|去)?(?:正規)?露營區|(?:第一晚|新手).{0,10}(?:住|選)?(?:正規)?露營區|露營區.{0,12}(?:過夜|接電|補水|洗澡|熟悉設備)/i.test(text || "")
  ) {
    return "campervan";
  }
  if (hasCampsite && !hasCampervan) return "campsite";
  if (hasCampervan && !hasCampsite) return "campervan";
  return previousService;
}

function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter((item) => item && (item.role === "user" || item.role === "assistant"))
    .slice(-20)
    .map((item) => ({ role: item.role, content: String(item.content || "").slice(0, 1600) }));
}

function extractWorkersAiText(result) {
  if (typeof result?.response === "string") return result.response.trim();
  if (typeof result?.result?.response === "string") return result.result.response.trim();
  return "";
}

function relevantPage(text, service) {
  const value = String(text || "");
  if (service === "campervan") {
    if (/保險|押金|事故|車損|刮傷|撞到/.test(value)) return "https://van.joyforest.tw/pages/campervan-insurance";
    if (/教學|操作|怎麼用|使用說明|駕駛|安全|衛浴|冷氣|充電|補水|床/.test(value)) return "https://van.joyforest.tw/pages/booking-guide";
    if (/預約|預訂|送車|交車地點/.test(value)) return "https://van.joyforest.tw/booking";
    return "https://van.joyforest.tw/pages/campervan";
  }
  if (service === "campsite") {
    if (/派對|抓周|求婚|活動|時租|佈置/.test(value)) return "https://camp.8-ways.com/pages/party-event-space.html";
    if (/空房|檔期|價格|費用|多少錢/.test(value)) return "https://camp.8-ways.com/pages/availability.html";
    if (/熱氣球房/.test(value)) return "https://camp.8-ways.com/pages/balloon-tent";
    if (/雲朵房/.test(value)) return "https://camp.8-ways.com/pages/cloud-tent";
    if (/設備|廚房|烤肉|衛浴|浴巾|餐點|早餐|晚餐/.test(value)) return "https://camp.8-ways.com/pages/facilities.html";
    return "https://camp.8-ways.com/";
  }
  return "https://camp.8-ways.com/\n露營車：https://van.joyforest.tw/";
}

function ensureRelevantPage(reply, text, service) {
  if (!reply || /https?:\/\//i.test(reply)) return reply;
  return `${reply.trim()}\n\n相關資訊：${relevantPage(text, service)}`;
}

function fallbackReply(text, service) {
  const value = String(text || "");
  if (/電話|聯絡/.test(value) && service === "campervan") return "您好～可以直接在這個 LINE 官方帳號留言，或來電 0911-252-302；國際旅客也可使用 WhatsApp：+886 911 252 302。\n\n露營車預約：https://van.joyforest.tw/booking";
  if (/電話|聯絡/.test(value)) return "您好～很高興收到您的訊息！可以直接在這裡留言，或來電 0911-252-302。\n\n露營區：https://camp.8-ways.com/\n露營車：https://van.joyforest.tw/";
  if (/寵物|狗狗|貓咪|毛孩/.test(value) && service === "campervan") return "您好～露營車目前公開規則確認可帶中小型犬，需事先告知並完成基本美容，寵物清潔費 NT$800／次；其他寵物種類會再依當次狀況確認。\n\n詳細說明：https://van.joyforest.tw/pages/booking-guide";
  if (/寵物|狗狗|貓咪|毛孩/.test(value)) return "您好～謝謝您詢問毛孩同行！露營區兩個房型都可以帶毛孩，預訂前請告知種類、數量與體型；毛孩請勿上床、沙發及寢具。\n\n詳細說明：https://camp.8-ways.com/pages/faq.html";
  if (/入住|退房|幾點/.test(value) && service !== "campervan") return "您好～露營區下午 3:00 入住，中午 12:00 退房。若想提早入住或延後退房，小編會再幫您跟老闆確認。\n\n住宿說明：https://camp.8-ways.com/pages/faq.html";
  if (/幾人|人數|六人|6人|床型|幾張床/.test(value) && service !== "campervan") return "您好～兩個房型都可安排 1～6 人入住，4 人最舒適。熱氣球房有雙人床、雙人沙發床，第 5、6 位加設雙人床墊；雲朵房有 2 張雙人床，第 5、6 位加設雙人床墊。\n\n房型介紹：https://camp.8-ways.com/";
  if (/駕照|幾人|人數|床|設備|衛浴|冷氣|冰箱|清水/.test(value) && service === "campervan") return "您好～露營車是自排自走式，一般小客車駕照即可駕駛，合法乘坐 6 人；車內有兩張雙人床、冷暖氣、冰箱、簡易衛浴與約 110 公升清水。建議睡 5 位成人或 4 位成人加 2 位兒童。\n\n車款與設備：https://van.joyforest.tw/pages/campervan";
  if (/價格|費用|多少錢/.test(value) && service === "campervan") return "您好～謝謝您詢問！露營車平日 3 天 2 夜／48 小時 NT$11,800 起，實際費用會依日期、交還車時間、送車地點、天數與加購項目確認。\n\n價格與車款：https://van.joyforest.tw/pages/campervan";
  if (/價格|費用|多少錢/.test(value)) return "您好～謝謝您詢問！露營區週日～週四每晚官網訂房價為熱氣球房 NT$5,800、雲朵房 NT$5,000。各日期房價請查看空房日曆。\n\n空房與價格：https://camp.8-ways.com/pages/availability.html";
  if (/網址|官網|介紹|資料/.test(value)) return "您好～很高興收到您的訊息！\n露營區官網：https://camp.8-ways.com/\n露營車官網：https://van.joyforest.tw/\n\n想看房型、設備、檔期或租車資訊，都可以直接告訴小編。";
  return null;
}

export async function generateLineAssistantReply(env, { text, history, previousService }) {
  let service = inferService(text, previousService);
  if (service !== "campervan" && (ROOM_ACCESS_REVIEW_RE.test(text) || ROOM_ACCESS_INFO_RE.test(text))) {
    service = "campsite";
    const english = /[A-Za-z]/.test(text) && !/[\u3400-\u9fff]/.test(text);
    if (ROOM_ACCESS_REVIEW_RE.test(text)) return { reply: english ? ROOM_ACCESS_REVIEW_REPLY_EN : ROOM_ACCESS_REVIEW_REPLY, pause: true, pauseReason: "room_access_review", service };
    const reply = english ? ROOM_ACCESS_INFO_REPLY_EN : ROOM_ACCESS_INFO_REPLY;
    return {
      reply,
      pause: false,
      service,
      history: [
        ...sanitizeHistory(history),
        { role: "user", content: text },
        { role: "assistant", content: reply }
      ].slice(-20)
    };
  }
  let retrievedEntries = [];
  try {
    retrievedEntries = await findRelevantLineKnowledge(env, { text, service });
  } catch (error) {
    console.error("D1 knowledge lookup failed", error);
  }
  if (
    retrievedEntries[0]?.score >= 6 &&
    (!retrievedEntries[1] || retrievedEntries[0].score > retrievedEntries[1].score)
  ) {
    const reply = directKnowledgeReply(retrievedEntries[0]);
    return {
      reply,
      pause: false,
      service,
      history: [
        ...sanitizeHistory(history),
        { role: "user", content: text },
        { role: "assistant", content: reply }
      ].slice(-20)
    };
  }
  const deterministicReply = fallbackReply(text, service);
  if (deterministicReply) {
    return {
      reply: deterministicReply,
      pause: false,
      service,
      history: [
        ...sanitizeHistory(history),
        { role: "user", content: text },
        { role: "assistant", content: deterministicReply }
      ].slice(-20)
    };
  }

  const messages = [
    {
      role: "system",
      content: buildAssistantInstructions({
        today: taipeiToday(),
        serviceContext: service === "campsite" ? "露營區" : service === "campervan" ? "露營車" : null,
        retrievedKnowledge: formatRetrievedKnowledge(retrievedEntries)
      })
    },
    ...sanitizeHistory(history),
    { role: "user", content: String(text || "").slice(0, 2400) }
  ];

  let reply = "";
  if (env.AI?.run) {
    const result = await Promise.race([
      env.AI.run(env.CLOUDFLARE_AI_MODEL || "@cf/meta/llama-3.1-8b-instruct-fast", {
        messages,
        max_tokens: 320,
        temperature: 0.2
      }),
      new Promise((resolve) => setTimeout(() => resolve(null), 6500))
    ]);
    reply = extractWorkersAiText(result);
  }
  if (!reply) return { reply: REVIEW_HOLD_REPLY, pause: true, pauseReason: "unmatched_question", service };
  if (/\bNEEDS_REVIEW\b/i.test(reply) || UNSAFE_OUTPUT_RE.test(reply)) {
    return { reply: REVIEW_HOLD_REPLY, pause: true, pauseReason: "assistant_output_review", service };
  }
  reply = ensureRelevantPage(reply, text, service);

  return {
    reply: reply.slice(0, 4800),
    pause: false,
    service,
    history: [...sanitizeHistory(history), { role: "user", content: text }, { role: "assistant", content: reply }].slice(-20)
  };
}

export function createHumanGateResult(text) {
  const gate = detectHumanGate(text) || { reason: "manual_review", reply: null };
  return { reply: gate.reply, pause: true, pauseReason: gate.reason };
}

export function createImageHumanGateResult() {
  return { reply: IMAGE_HOLD_REPLY, pause: true, pauseReason: "image_or_payment_confirmation" };
}

export function createErrorHumanGateResult() {
  return { reply: REVIEW_HOLD_REPLY, pause: true, pauseReason: "assistant_error" };
}
