// Open Kiosk 2차 발표 자료 (v8) 생성 스크립트
const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const lu = require("react-icons/lu");
const path = require("path");

const A = (f) => path.join(process.env.ASSETS || path.join(__dirname, "assets"), f);
const OUT = process.argv[2] || "Open-Kiosk-IR.pptx";

// 1차 발표 자료와 같은 색
const DARK = "253028", LIME = "D9F78B", GREEN = "466F2C", CARD = "F1F5EA",
  LINE = "CED6C4", BODY = "4F5A4B", MUTED = "8A9483", SOFT = "B9C2B1",
  WARN = "B5532F", LAV = "ECE8F6", WHITE = "FFFFFF", LIMEBG = "F1F8DC";
const FONT = "Malgun Gothic";
const W = 13.333, H = 7.5, MX = 0.6, CW = W - 2 * MX;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "Open Kiosk 2차 투자 발표";
pres.author = "Open Kiosk 3조";
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

async function icon(name, color, size = 256) {
  const svg = ReactDOMServer.renderToStaticMarkup(
    React.createElement(lu[name], { color: "#" + color, size: String(size) }));
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}

const T = (s, text, o) => s.addText(text, Object.assign({ isTextBox: true, fontFace: FONT, margin: 0, valign: "top", color: DARK }, o));
const box = (s, x, y, w, h, fill, o = {}) => s.addShape(pres.shapes.ROUNDED_RECTANGLE,
  Object.assign({ x, y, w, h, fill: { color: fill }, line: { color: fill, width: 0 }, rectRadius: 0.08 }, o));

let page = 0;
function footer(s, dark) {
  page++;
  T(s, "OPEN KIOSK  ·  2차 투자 발표  ·  2026.12", { x: MX, y: 7.05, w: 6, h: 0.25, fontSize: 9, color: dark ? "8A9483" : MUTED });
  T(s, String(page), { x: W - MX - 1, y: 7.05, w: 1, h: 0.25, fontSize: 9, align: "right", color: dark ? "8A9483" : MUTED });
}
function light(tag, title, sub) {
  const s = pres.addSlide();
  s.background = { color: WHITE };
  s.addShape(pres.shapes.OVAL, { x: MX, y: 0.47, w: 0.1, h: 0.1, fill: { color: GREEN }, line: { color: GREEN, width: 0 } });
  T(s, tag, { x: MX + 0.18, y: 0.4, w: 8, h: 0.25, fontSize: 11, bold: true, color: GREEN, charSpacing: 1 });
  T(s, title, { x: MX, y: 0.72, w: CW, h: 0.6, fontSize: 25, bold: true, valign: "middle", fit: "none" });
  if (sub) T(s, sub, { x: MX, y: 1.32, w: CW, h: 0.35, fontSize: 14, color: BODY });
  footer(s, false);
  return s;
}
function source(s, text) { T(s, text, { x: MX, y: 6.62, w: CW, h: 0.32, fontSize: 9, color: MUTED }); }
function divider(num, title, sub, notes) {
  const s = pres.addSlide();
  s.background = { color: DARK };
  T(s, num, { x: 0.9, y: 2.35, w: 3, h: 0.9, fontSize: 54, bold: true, color: LIME });
  T(s, title, { x: 0.9, y: 3.3, w: 11, h: 0.75, fontSize: 34, bold: true, color: WHITE });
  T(s, sub, { x: 0.9, y: 4.15, w: 11, h: 0.5, fontSize: 17, color: SOFT });
  footer(s, true);
  s.addNotes(notes);
  return s;
}
// 큰 숫자 + 설명 한 줄
function stat(s, x, y, w, big, bigColor, label, small, o = {}) {
  const bw = o.bw || 2.0;
  T(s, big, { x, y, w: bw, h: 0.75, fontSize: o.size || 32, bold: true, color: bigColor, valign: "middle" });
  T(s, label, { x: x + bw + 0.15, y: y + 0.02, w: w - bw - 0.15, h: 0.4, fontSize: 14, bold: true, color: o.labelColor || DARK, valign: "middle" });
  if (small) T(s, small, { x: x + bw + 0.15, y: y + 0.4, w: w - bw - 0.15, h: 0.35, fontSize: 12, color: o.smallColor || BODY });
}
async function iconCircle(s, x, y, d, name, bg, fg) {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: bg }, line: { color: bg, width: 0 } });
  const p = d * 0.25;
  s.addImage({ data: await icon(name, fg), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p });
}
function table(s, rows, o) {
  const head = rows[0].map((t, i) => ({ text: t, options: { bold: true, color: WHITE, fill: { color: DARK }, align: i === 0 ? "left" : (o.headAlign || "center") } }));
  const body = rows.slice(1).map((r, ri) => r.map((t, i) => {
    const last = o.boldLast && ri === rows.length - 2;
    return { text: t, options: { color: DARK, bold: last || (o.boldFirstCol && i === 0), fill: { color: last ? LIMEBG : (ri % 2 ? "F7F8F2" : WHITE) }, align: i === 0 ? "left" : (o.align || "center") } };
  }));
  s.addTable([head, ...body], Object.assign({ fontFace: FONT, fontSize: 13, border: { type: "solid", color: LINE, pt: 0.75 }, valign: "middle", margin: [0.05, 0.12, 0.05, 0.12] }, o.t));
}

(async () => {
  // 1 표지 ----------------------------------------------------------------
  {
    const s = pres.addSlide(); s.background = { color: DARK };
    T(s, "[·] openkiosk", { x: 0.9, y: 0.65, w: 4, h: 0.45, fontSize: 18, bold: true, color: WHITE });
    box(s, 0.9, 1.7, 2.1, 0.46, LIME, { rectRadius: 0.23 });
    T(s, "2차 투자 발표", { x: 0.9, y: 1.7, w: 2.1, h: 0.46, fontSize: 14, bold: true, align: "center", valign: "middle", color: DARK });
    T(s, "말하면 화면이 바뀌는\nAI 음성 키오스크", { x: 0.9, y: 2.4, w: 6.2, h: 1.6, fontSize: 38, bold: true, color: WHITE, lineSpacingMultiple: 1.05 });
    T(s, "키오스크 앞에서 막히는 손님,\n그 손님을 도우러 일을 멈추는 사장님을 위해 만들었습니다", { x: 0.9, y: 4.25, w: 6.2, h: 0.8, fontSize: 15, color: SOFT, lineSpacingMultiple: 1.2 });
    T(s, "말로 찾고  ·  터치로 고르고  ·  한 잔만 고치고", { x: 0.9, y: 5.2, w: 6.2, h: 0.4, fontSize: 15, bold: true, color: LIME });
    T(s, "정보추출과 텍스트마이닝  ·  3조  ·  2026.12.10", { x: 0.9, y: 6.6, w: 6, h: 0.3, fontSize: 11, color: MUTED });
    s.addImage({ path: A("cover140.png"), x: 7.35, y: 1.55, w: 5.4, h: 5.4 * 1080 / 1881 });
    T(s, "실제 체험판 화면  ·  “글씨 좀 키워 줘요” 뒤 글자·사진 140%", { x: 7.35, y: 4.75, w: 5.4, h: 0.3, fontSize: 10, color: MUTED });
    page++;
    s.addNotes("[발표자 A · 약 15초]\n안녕하세요, 3조입니다. 저희는 말하면 화면이 바뀌는 AI 음성 키오스크, Open Kiosk를 만들고 있습니다. 오늘은 1차 발표 이후 이 제품을 실제로 팔 수 있는지 확인한 결과를 말씀드리겠습니다.\n\n[참고] 표지 화면은 체험판에서 “글씨가 작아요, 사진도 키워 줘요”를 입력해 재현한 실제 화면입니다.");
  }

  // 2 문제 ----------------------------------------------------------------
  {
    const s = light("PROBLEM", "키오스크 앞에서 손님은 막히고, 사장님은 일손을 놓습니다");
    // 손님
    box(s, MX, 1.6, 5.95, 4.25, CARD);
    await iconCircle(s, MX + 0.3, 1.85, 0.6, "LuUser", DARK, LIME);
    T(s, "손님", { x: MX + 1.05, y: 1.83, w: 4, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    T(s, "옵션 화면에서 막혀 주문을 포기합니다", { x: MX + 1.05, y: 2.13, w: 4.8, h: 0.35, fontSize: 16, bold: true });
    stat(s, MX + 0.3, 2.95, 5.4, "54%", WARN, "고령층의 키오스크 이용률", "일반 국민 74.5%보다 20%p 낮음 (2025)", { bw: 1.55 });
    stat(s, MX + 0.3, 4.05, 5.4, "63%", WARN, "써 본 55세 이상도 여전히 불편", "이유 1위는 옵션 설정(51%), 2위는 뒷사람 눈치", { bw: 1.55 });
    T(s, "옵션을 잘못 고르면 지우고 처음부터 다시 골라야 합니다", { x: MX + 0.3, y: 5.2, w: 5.4, h: 0.4, fontSize: 13, color: BODY });
    // 사장님
    const rx = MX + 6.25;
    box(s, rx, 1.6, 5.88, 4.25, CARD);
    await iconCircle(s, rx + 0.3, 1.85, 0.6, "LuCoffee", DARK, LIME);
    T(s, "개인 카페 사장님", { x: rx + 1.05, y: 1.83, w: 4, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    T(s, "만들던 음료를 내려놓고 도우러 갑니다", { x: rx + 1.05, y: 2.13, w: 4.7, h: 0.35, fontSize: 16, bold: true });
    stat(s, rx + 0.3, 2.95, 5.3, "10,320원", DARK, "2026년 최저시급", "주문 도울 사람을 따로 두기 어렵습니다", { bw: 2.15, size: 28 });
    stat(s, rx + 0.3, 4.05, 5.3, "2026.1.28", DARK, "키오스크 접근성 의무 전면 적용", "소규모 매장은 보조 SW 등으로 대응 가능", { bw: 2.15, size: 28 });
    T(s, "결국 주문을 돕는 일은 사장님 몫으로 남습니다", { x: rx + 0.3, y: 5.2, w: 5.3, h: 0.4, fontSize: 13, color: BODY });
    box(s, MX, 6.0, CW, 0.52, LAV);
    T(s, "말 한마디로 화면을 바꿀 수 있다면, 손님은 혼자 끝내고 사장님은 하던 일을 계속합니다", { x: MX + 0.3, y: 6.0, w: CW - 0.6, h: 0.52, fontSize: 15, bold: true, valign: "middle" });
    source(s, "출처: 과기정통부·NIA 2025 디지털정보격차 실태조사(머니투데이 2026-03-27 재인용) · 서울AI재단 2025 시민 디지털역량 실태조사 · 고용노동부 고시 제2025-47호 · 보건복지부 장차법 시행령(2025-11 개정 보도)");
    s.addNotes("[발표자 A · 약 35초]\n카페에서 이런 장면 자주 보셨을 겁니다. 어르신이 키오스크 앞에서 옵션 화면을 못 넘기고 서 계시면, 혼자 커피를 내리던 사장님이 음료를 내려놓고 도우러 갑니다.\n숫자로 보면, 고령층의 키오스크 이용률은 54%로 일반 국민보다 20%포인트 낮습니다. 써 본 분들도 63%가 여전히 불편하다고 했고, 가장 큰 이유가 옵션 설정이었습니다.\n사장님은 최저시급 1만 320원 시대에 주문만 도울 사람을 두기 어렵고, 올해 1월부터는 접근성 의무도 적용됩니다. 결국 주문을 돕는 일은 사장님 몫입니다. 저희는 손님이 말 한마디로 화면을 바꿔 혼자 주문을 끝내게 하자는 데서 출발했습니다.\n\n[참고] 이용률 74.5/55.3/54.2%는 보도 재인용. 63.3%는 서울 55세 이상 키오스크 이용 경험자 중 불편 응답, 옵션 설정 50.9%·뒷사람 눈치 47.2%. 소규모·50㎡ 미만 매장은 호환 보조기기·SW, 보조인력, 호출벨 중 하나로 대응 가능(2025.11 개정 보도). Open Kiosk가 그 SW로 인정되는지는 확인 전.");
  }

  // 왜 지금 ---------------------------------------------------------------
  {
    const s = light("WHY NOW", "2026년, 접근성 의무와 무인 주문이 함께 커지고 있습니다");
    const tl = [["2024.12", "초고령사회 진입", "65세 이상 20%"], ["2024.1–2025.1", "새 키오스크 접근성 의무", "공공 → 복지·문화 → 소규모 순"], ["2025.11", "시행령 개정", "소규모 매장은 보조 SW·보조인력·호출벨로 대응 가능"], ["2026.1.28", "기존 키오스크까지 전면 적용", "시정명령 불이행 시 과태료 최대 3천만 원"]];
    const cw = (CW - 0.9) / 4;
    s.addShape(pres.shapes.LINE, { x: MX + 0.2, y: 1.85, w: CW - 0.4, h: 0, line: { color: LINE, width: 2 } });
    tl.forEach(([d, a, b], i) => {
      const x = MX + i * (cw + 0.3), hi = i === 3;
      s.addShape(pres.shapes.OVAL, { x: x + 0.05, y: 1.72, w: 0.26, h: 0.26, fill: { color: hi ? GREEN : LIME }, line: { color: WHITE, width: 2 } });
      box(s, x, 2.15, cw, 1.75, hi ? DARK : CARD);
      T(s, d, { x: x + 0.25, y: 2.3, w: cw - 0.5, h: 0.3, fontSize: 13, bold: true, color: hi ? LIME : GREEN });
      T(s, a, { x: x + 0.25, y: 2.65, w: cw - 0.5, h: 0.45, fontSize: 15, bold: true, color: hi ? WHITE : DARK });
      T(s, b, { x: x + 0.25, y: 3.12, w: cw - 0.5, h: 0.7, fontSize: 12, color: hi ? SOFT : BODY });
    });
    const st = [["83.7만 대", "전국 키오스크 (2025)", "1년 새 16.3% 증가"], ["6.4%", "글자 확대를 지원하는 키오스크", "나머지 93.6%는 확대 미지원"], ["4.5% → 13.0%", "외식업체 무인주문기 도입률", "2021 → 2025"], ["10,320원", "2026 최저시급", "인건비 부담 → 무인화 가속"]];
    st.forEach(([a, b, c], i) => {
      const x = MX + i * (cw + 0.3), hi = i === 1;
      box(s, x, 4.15, cw, 1.75, hi ? LIMEBG : "F7F8F2");
      T(s, a, { x: x + 0.25, y: 4.3, w: cw - 0.5, h: 0.6, fontSize: 22, bold: true, color: hi ? GREEN : DARK });
      T(s, b, { x: x + 0.25, y: 4.95, w: cw - 0.5, h: 0.35, fontSize: 13, bold: true });
      T(s, c, { x: x + 0.25, y: 5.3, w: cw - 0.5, h: 0.4, fontSize: 12, color: BODY });
    });
    box(s, MX, 6.0, CW, 0.5, LAV);
    T(s, "키오스크는 늘어나는데, 글자를 키울 수 있는 기기는 100대 중 6대뿐입니다", { x: MX + 0.3, y: 6.0, w: CW - 0.6, h: 0.5, fontSize: 15, bold: true, valign: "middle" });
    source(s, "출처: 행정안전부(2024-12-24) · 보건복지부 장차법 시행령(2023-03-28, 2025-11 개정 보도) · 과기정통부 2025 키오스크 정보접근성 현황조사(디지털데일리 2026-09-27) · 농식품부 2025 외식업체 경영실태조사 · 고용노동부 고시 제2025-47호");
    s.addNotes("[발표자 A · 약 45초]\n왜 지금인지 말씀드리겠습니다. 2024년 말 우리나라는 초고령사회에 들어섰습니다. 같은 해부터 새로 설치하는 키오스크에 접근성 의무가 단계적으로 생겼고, 올해 1월 28일부터는 기존 키오스크까지 적용됩니다. 작년 11월 개정으로 작은 매장은 보조 소프트웨어나 보조 인력, 호출벨 중 하나로 대응할 수 있게 됐습니다.\n그런데 전국 키오스크 83만 7천 대 가운데 글자를 키울 수 있는 기기는 6.4%뿐입니다. 반면 외식업체의 무인주문기 도입률은 4년 만에 세 배가 됐습니다. 최저시급이 오르면서 무인화는 계속될 겁니다. 기기는 늘고, 쓰기 어려운 손님도 늘어나는 상황입니다.\n\n[참고] Open Kiosk가 ‘호환 보조 SW’로 인정되는지는 과기정통부 확인 전. 개인 카페는 법 의무보다 시간 절약을 앞세움(working-style). 2026-01 장애계 헌법소원 제기, 결정 미확인.");
  }
  // 3 1차 → 2차, 오늘의 흐름 ------------------------------------------------
  {
    const s = light("ROADMAP", "1차에서는 제품을 만들었고, 2차에서는 팔 수 있는지 확인했습니다");
    box(s, MX, 1.6, 4.3, 4.85, DARK);
    T(s, "1차 발표  ·  만든 것", { x: MX + 0.35, y: 1.85, w: 3.6, h: 0.35, fontSize: 14, bold: true, color: LIME });
    const made = [["말·터치·키보드, 한 장바구니", "입력을 바꿔도 주문이 이어집니다"], ["글자 160%, 그림 150%, 4개 언어", "고대비와 읽어주기까지"], ["AI는 제안, 확정은 손님", "서버가 메뉴·가격을 다시 검증"]];
    made.forEach(([a, b], i) => {
      const y = 2.45 + i * 1.25;
      T(s, a, { x: MX + 0.35, y, w: 3.7, h: 0.4, fontSize: 15, bold: true, color: WHITE });
      T(s, b, { x: MX + 0.35, y: y + 0.42, w: 3.7, h: 0.35, fontSize: 12.5, color: SOFT });
    });
    s.addImage({ data: await icon("LuArrowRight", GREEN), x: MX + 4.42, y: 3.78, w: 0.45, h: 0.45 });
    T(s, "2차 발표  ·  오늘 답할 질문", { x: MX + 5.05, y: 1.6, w: 6, h: 0.35, fontSize: 14, bold: true, color: GREEN });
    const rows = [["01", "서비스 고도화", "말로 화면까지 바꾸고, 주문은 주방까지 이어지는가"], ["02", "사용자 테스트", "실제 사람 23명이 써 보면, 말이 터치보다 나은가"], ["03", "창업 전략 · BM", "누가 얼마를 내고, 몇 곳이면 손익이 맞는가"], ["04", "서비스 런치 · 투자", "12주 안에 돈을 내는 첫 매장을 어떻게 만드는가"]];
    rows.forEach(([n, a, b], i) => {
      const y = 2.05 + i * 1.12, x = MX + 5.05;
      box(s, x, y, CW - 5.05, 0.96, CARD);
      s.addShape(pres.shapes.OVAL, { x: x + 0.25, y: y + 0.18, w: 0.6, h: 0.6, fill: { color: LIME }, line: { color: LIME, width: 0 } });
      T(s, n, { x: x + 0.25, y: y + 0.18, w: 0.6, h: 0.6, fontSize: 15, bold: true, align: "center", valign: "middle" });
      T(s, a, { x: x + 1.1, y: y + 0.1, w: 5.5, h: 0.4, fontSize: 16, bold: true, valign: "middle" });
      T(s, b, { x: x + 1.1, y: y + 0.5, w: 5.9, h: 0.35, fontSize: 13, color: BODY });
    });
    source(s, "1차 발표 자료는 docs/pitch-deck/files/versions/ 에 보관 · 이번 발표의 숫자 중 테스트 결과 외에는 모두 검증 전 가설입니다");
    s.addNotes("[발표자 A · 약 20초]\n1차 발표에서는 말, 터치, 키보드가 한 장바구니로 이어지는 제품을 보여 드렸습니다. 오늘은 네 가지 질문에 답하겠습니다. 제품을 어디까지 고도화했는지, 실제 사람이 써 보니 어땠는지, 누가 얼마를 낼지, 그리고 어떻게 출시할지입니다.");
  }

  // 4 구간 01 ---------------------------------------------------------------
  divider("01", "서비스 고도화", "말하면 화면이 바뀌고, 주문은 주방까지 이어집니다", "[발표자 A · 약 3초]\n먼저 서비스 고도화입니다.");

  // 주문 연산 추출 (정보추출) ------------------------------------------------------
  {
    const s = light("CORE TECH  ·  정보추출", "손님의 말을 7가지 ‘제한된 주문 연산’으로 뽑아냅니다", "1차에서 만든 핵심입니다. 품목, 수량, 온도, 옵션, 그리고 ‘어느 잔’인지를 추출합니다");
    const ex = [["“아이스 아메리카노 두 잔 주세요”", '{"type":"add", "product_id":"americano",\n "temperature":"iced", "quantity":2}', "차가운 2잔 · 7,000원"],
      ["“그중 한 잔만 따뜻한 걸로”", '{"type":"split_temperature",\n "line_id":"L1", "quantity":1, "temperature":"hot"}', "차가운 1 + 따뜻한 1"],
      ["“차가운 거에 헤이즐넛 시럽 추가”", '{"type":"addons", "line_id":"L1",\n "addons":["hazelnut"]}', "차가운 잔만 +500원 · 7,500원"]];
    ex.forEach(([u, j, r], i) => {
      const y = 1.95 + i * 1.4;
      box(s, MX, y, 2.95, 1.2, CARD);
      T(s, "손님 발화", { x: MX + 0.2, y: y + 0.12, w: 2.6, h: 0.25, fontSize: 10.5, bold: true, color: GREEN });
      T(s, u, { x: MX + 0.2, y: y + 0.38, w: 2.6, h: 0.75, fontSize: 13.5, bold: true });
      box(s, MX + 3.1, y, 3.75, 1.2, DARK);
      T(s, j, { x: MX + 3.22, y: y + 0.1, w: 3.55, h: 1.0, fontSize: 11, fontFace: "Courier New", color: LIME, valign: "middle" });
      box(s, MX + 7.0, y, 2.0, 1.2, LIMEBG);
      T(s, r, { x: MX + 7.1, y: y + 0.1, w: 1.8, h: 1.0, fontSize: 12.5, bold: true, valign: "middle", align: "center" });
    });
    const rx = MX + 9.25, rw = CW - 9.25;
    const d = [["스키마 강제", "add · remove · quantity · temperature · split_temperature · addons · clear"], ["맥락 입력", "메뉴 JSON + 현재 장바구니 + 최근 4개 발화"], ["규칙 + LLM", "‘글씨 크게’·메뉴 이동은 규칙으로 즉시, 주문이 섞이면 LLM"], ["사후 검증", "없는 메뉴·불가 온도·잘못된 수량은 전체 거절"]];
    d.forEach(([a, b], i) => {
      const y = 1.95 + i * 1.03;
      T(s, a, { x: rx, y, w: rw, h: 0.3, fontSize: 13, bold: true, color: GREEN });
      T(s, b, { x: rx, y: y + 0.3, w: rw, h: 0.65, fontSize: 12, color: BODY });
    });
    source(s, "구현: src/ai.mjs(Responses API + JSON Schema strict), src/cart.mjs(applyOperations) · 합성 음성 4개를 실제 음성 인식·주문 해석 API로 처리한 31초 연속 시연(docs/VALIDATION.md)");
    s.addNotes("[발표자 A · 약 50초]\n이 과목과 가장 관련 있는 부분입니다. 손님 말에서 품목, 수량, 온도, 옵션, 그리고 “그중 한 잔”이 가리키는 대상 줄까지 뽑아서, 일곱 가지로 제한된 주문 연산으로 바꿉니다. “아이스 아메리카노 두 잔”은 add 연산이 되고, “그중 한 잔만 따뜻한 걸로”는 첫 번째 줄에서 한 잔을 hot으로 나누는 split_temperature가 됩니다. “차가운 거에 시럽”은 그 줄에만 옵션을 붙입니다.\n모델에는 메뉴, 지금 장바구니, 최근 네 마디만 주고, 출력은 JSON 스키마로 강제합니다. “글씨 크게” 같은 화면 명령은 규칙으로 바로 처리해서 AI를 부르지 않습니다. 그리고 결과는 서버가 다시 검사합니다.\n\n[참고] 2차에서 추가된 것: 메뉴 탐색 의도(“배고픈데” → 브런치)는 주문이 아니라 탐색으로 분류해 장바구니를 건드리지 않음(public/js/menu-intent.js).");
  }
  // 안전장치 ---------------------------------------------------------------
  {
    const s = light("TRUST BY DESIGN", "AI는 제안만 하고, 확정은 사람이 합니다: 6가지 안전장치");
    const g = [["LuSearch", "메뉴 근거 검증", "없는 메뉴, 품절, 불가능한 온도·옵션, 1–20 밖 수량은 거절"], ["LuWallet", "가격은 서버가 계산", "모델·브라우저가 보낸 가격은 무시하고 등록 메뉴로 재계산"], ["LuShieldCheck", "전부 아니면 전무", "여러 변경 중 하나라도 틀리면 기존 장바구니 그대로"], ["LuClock", "충돌 방지", "늦게 도착한 음성 결과가 최신 화면 선택을 덮지 못함(409)"], ["LuCircleCheck", "최종 확정은 손님", "확인 화면 + 별도 확인 발화. “담아줘”는 확정이 아님"], ["LuHandHelping", "민감한 질문은 직원에게", "알레르기·당뇨 관련 요청은 추천을 멈추고 직원 안내"]];
    const cw = (CW - 0.6) / 3;
    for (let i = 0; i < 6; i++) {
      const x = MX + (i % 3) * (cw + 0.3), y = 1.6 + Math.floor(i / 3) * 2.05;
      box(s, x, y, cw, 1.85, i === 4 ? DARK : CARD);
      await iconCircle(s, x + 0.25, y + 0.25, 0.6, g[i][0], i === 4 ? LIME : DARK, i === 4 ? DARK : LIME);
      T(s, g[i][1], { x: x + 1.0, y: y + 0.3, w: cw - 1.2, h: 0.5, fontSize: 16, bold: true, valign: "middle", color: i === 4 ? WHITE : DARK });
      T(s, g[i][2], { x: x + 0.25, y: y + 1.0, w: cw - 0.5, h: 0.75, fontSize: 13, color: i === 4 ? SOFT : BODY });
    }
    box(s, MX, 5.8, CW, 0.62, LAV);
    T(s, "AI가 틀려도 장바구니는 망가지지 않고, 잘못된 주문이 확정되지 않습니다. 원음과 대화 원문은 저장하지 않습니다", { x: MX + 0.3, y: 5.8, w: CW - 0.6, h: 0.62, fontSize: 14.5, bold: true, valign: "middle" });
    source(s, "모든 항목은 자동 테스트로 검증(tests/cart, server, menu, hands-free) · 해외 사례: Taco Bell AI 드라이브스루 물 18,000잔 장난 주문 후 재검토(2026-07), McDonald’s–IBM 자동 주문 테스트 종료(2024-06)");
    s.addNotes("[발표자 A · 약 45초]\n투자자께서 가장 먼저 물으실 질문이 “AI가 엉뚱한 주문을 넣으면?”일 겁니다. 해외에서도 드라이브스루 AI가 물 1만 8천 잔 장난 주문을 받아 문제가 된 적이 있습니다. 저희는 여섯 가지 안전장치를 뒀습니다. 없는 메뉴나 이상한 수량은 거절하고, 가격은 서버가 다시 계산하고, 하나라도 틀리면 장바구니를 그대로 둡니다. 늦게 온 음성 결과가 최신 화면 선택을 덮지 못하게 하고, 마지막 확정은 반드시 손님이 합니다. 알레르기 같은 질문은 직원에게 넘깁니다. 모두 자동 테스트로 확인합니다.");
  }
  // 5 말하면 바뀌는 메뉴판 ------------------------------------------------------
  {
    const s = light("SERVICE UPGRADE  ·  1", "“글씨 좀 키워 줘요” 한마디면 메뉴판이 바뀝니다", "1차에서는 말로 주문을 담았다면, 이제는 화면 크기와 메뉴도 말로 바꿉니다");
    const rows = [
      ["처음 열린 메뉴판", "한 줄에 음료 세 가지", "v7_2.png", 1302 / 305, false],
      ["“글씨가 작아요. 사진도 키워 줘요”", "글자와 사진이 140%로 커집니다", "v7_3.png", 1242 / 251, true],
      ["“배고픈데요”", "크기는 그대로, 브런치 메뉴로 넘어갑니다", "v7_4.png", 1242 / 251, true],
    ];
    for (let i = 0; i < rows.length; i++) {
      const [a, b, img, ar, mic] = rows[i];
      const y = 1.9 + i * 1.55;
      box(s, MX, y, 4.6, 1.35, i === 0 ? "F7F8F2" : CARD);
      if (mic) await iconCircle(s, MX + 0.25, y + 0.35, 0.62, "LuMic", DARK, LIME);
      else T(s, "", { x: MX, y, w: 0.1, h: 0.1 });
      const tx = MX + (mic ? 1.05 : 0.3);
      T(s, a, { x: tx, y: y + 0.22, w: 4.6 - (tx - MX) - 0.15, h: 0.5, fontSize: 15, bold: true, valign: "middle" });
      T(s, b, { x: tx, y: y + 0.75, w: 4.6 - (tx - MX) - 0.15, h: 0.35, fontSize: 13, color: i ? GREEN : BODY, bold: !!i });
      const h = 1.35, w = Math.min(h * ar, CW - 4.85);
      s.addImage({ path: A(img), x: MX + 4.85, y, w, h: w / ar });
    }
    source(s, "Open Kiosk 체험판 실제 화면  ·  합성 음성으로 검증한 문장을 글자로 입력해 촬영  ·  화면 전환만으로 상품을 담지 않습니다");
    s.addNotes("[발표자 A · 약 30초]\n처음 열린 메뉴판에는 음료가 한 줄에 세 개씩 보입니다. 손님이 “글씨가 작아요, 사진도 키워 줘요”라고 말하면 두 번째 화면처럼 글자와 사진이 140%로 커집니다. 이어서 “배고픈데요”라고 하면 크기는 그대로 두고 메뉴만 브런치로 바뀝니다. 손님은 편한 순간에 화면을 눌러 그대로 주문하면 됩니다.\n\n[참고] 합성 음성 시연 기록에서 “나 배고픈데”, “달달한 거 먹고 싶은데”는 각각 브런치와 디저트를 열었고 글자·사진은 140%를 유지(docs/VALIDATION.md). 12월 7일 최신 화면은 같은 문장을 키보드로 넣어 재현.");
  }

  // 6 주방까지 ---------------------------------------------------------------
  {
    const s = light("SERVICE UPGRADE  ·  2", "말로 담고 손으로 고쳐도, 주방엔 한 잔씩 정확히 갑니다");
    const steps = [["LuMic", "말로 담기", "“아이스 아메리카노 두 잔”"], ["LuPointer", "손으로 고치기", "한 잔만 ‘따뜻하게’ 버튼"], ["LuChefHat", "주방에 도착", "차갑게 1잔 + 따뜻하게 1잔"]];
    const cw = 3.7, gap = (CW - 3 * cw) / 2;
    for (let i = 0; i < 3; i++) {
      const x = MX + i * (cw + gap);
      box(s, x, 1.6, cw, 1.55, i === 2 ? DARK : CARD);
      await iconCircle(s, x + 0.25, 1.85, 0.6, steps[i][0], i === 2 ? LIME : DARK, i === 2 ? DARK : LIME);
      T(s, steps[i][1], { x: x + 1.05, y: 1.85, w: cw - 1.2, h: 0.35, fontSize: 13, bold: true, color: i === 2 ? LIME : GREEN });
      T(s, steps[i][2], { x: x + 1.05, y: 2.2, w: cw - 1.2, h: 0.75, fontSize: 15, bold: true, color: i === 2 ? WHITE : DARK });
      if (i < 2) s.addImage({ data: await icon("LuArrowRight", GREEN), x: x + cw + gap / 2 - 0.17, y: 2.2, w: 0.34, h: 0.34 });
    }
    const iw = 7.9, ih = iw * 484 / 1738;
    s.addImage({ path: A("v7_5.png"), x: MX, y: 3.5, w: iw, h: ih });
    T(s, "주방 화면 실제 캡처 · 주문 #001", { x: MX, y: 3.55 + ih, w: iw, h: 0.3, fontSize: 10, color: MUTED });
    const rx = MX + iw + 0.35, rw = CW - iw - 0.35;
    box(s, rx, 3.5, rw, ih, CARD);
    await iconCircle(s, rx + 0.25, 3.72, 0.5, "LuWallet", DARK, LIME);
    T(s, "결제는 쓰던 카드 단말기 그대로", { x: rx + 0.25, y: 4.35, w: rw - 0.45, h: 0.4, fontSize: 15, bold: true });
    T(s, "카운터는 번호와 금액만 확인합니다. 새 결제 장비가 필요 없습니다.", { x: rx + 0.25, y: 4.78, w: rw - 0.45, h: 0.7, fontSize: 13, color: BODY });
    box(s, MX, 6.0, CW, 0.52, LAV);
    T(s, "저희가 줄이려는 건 결제가 아니라, 메뉴 찾기와 주문 수정을 돕는 시간입니다", { x: MX + 0.3, y: 6.0, w: CW - 0.6, h: 0.52, fontSize: 15, bold: true, valign: "middle" });
    source(s, "12월 7일 로컬 시연, 360×740 화면  ·  실제 카드 승인과 POS 자동 전송은 아직 시험 전 (토스플레이스 외부 주문 생성은 별도 승인 필요)");
    s.addNotes("[발표자 A · 약 25초]\n화면이 바뀌어도 주문은 하나로 이어집니다. 말로 아이스 아메리카노 두 잔을 담고, 화면에서 한 잔만 따뜻하게 바꿔 보겠습니다. 카운터에서 7천 원 결제를 확인하면 주방에는 보시는 것처럼 온도별로 한 잔씩 뜹니다. 결제는 쓰던 단말기로 받으니, 저희가 줄이려는 건 결제가 아니라 메뉴 찾기와 주문 수정을 돕는 시간입니다.\n\n[참고] 미결제 추천 조합 9,500원을 취소하자 주문 합계와 확인액이 모두 7,000원으로 맞음(docs/VALIDATION.md). 파일럿은 카운터 결제 연계 + POS 재입력을 감수(docs/PAYMENT_POS.md).");
  }

  // 점주 보고서 ------------------------------------------------------------
  {
    const s = light("SERVICE UPGRADE  ·  3  ·  점주 화면", "추천한 메뉴가 주문까지 이어졌는지, 점주가 바로 봅니다", "예시: 아메리카노에 에그 토스트를 함께 추천했을 때 (앱에 내장된 가상 매장 데이터)");
    const f = [["195회", "추천을 보여 줌"], ["52회", "장바구니에 담음"], ["27회", "두 메뉴 모두 주문 (13.8%)"]];
    const cw = (CW - 0.6) / 3;
    for (let i = 0; i < 3; i++) {
      const x = MX + i * (cw + 0.3);
      box(s, x, 1.95, cw, 1.6, i === 2 ? DARK : CARD);
      T(s, f[i][0], { x: x + 0.3, y: 2.1, w: cw - 0.6, h: 0.8, fontSize: 36, bold: true, color: i === 2 ? LIME : DARK });
      T(s, f[i][1], { x: x + 0.3, y: 2.95, w: cw - 0.6, h: 0.4, fontSize: 14, color: i === 2 ? WHITE : BODY });
      if (i < 2) s.addImage({ data: await icon("LuArrowRight", GREEN), x: x + cw + 0.02, y: 2.6, w: 0.26, h: 0.26 });
    }
    T(s, "AI 보고서가 다음 달에 해 볼 일 한 가지를 제안합니다", { x: MX, y: 3.8, w: CW, h: 0.35, fontSize: 14, bold: true, color: GREEN });
    const iw = CW, ih = iw * 170 / 1658;
    s.addImage({ path: A("v7_6.png"), x: MX, y: 4.2, w: iw, h: ih });
    box(s, MX, 5.75, CW, 0.62, LAV);
    T(s, "숫자는 서버 집계를 그대로 쓰고, 표본이 적으면 결론을 보류합니다. 손님 신원은 저장하지 않습니다", { x: MX + 0.3, y: 5.75, w: CW - 0.6, h: 0.62, fontSize: 14.5, bold: true, valign: "middle" });
    source(s, "가상 예시(2026-10-02~10-31) · 제안 문구는 미리 쓴 예시 · 27회는 주문에 포함된 횟수로 추가 매출과 다릅니다 · src/report-examples.mjs");
    s.addNotes("[발표자 A · 약 25초]\n주문이 쌓이면 점주도 쓸 데가 생깁니다. 예시 보고서를 보면 아메리카노에 에그 토스트를 함께 추천한 195번 중 52번은 장바구니에 담겼고, 끝까지 둘 다 주문된 건 27번입니다. 보고서는 이걸 보고 다음 달에 시험해 볼 한 가지를 제안합니다. 가격은 그대로 두고 평일 점심에 토스트를 먼저 보여 주는 식입니다. 화면의 숫자는 가상 예시입니다.\n\n[참고] 추천 195회 중 27회가 주문에 포함돼 13.8%. 카드 노출은 방문객 수가 아님. 실제 추천은 예산과 품절 조건을 우선. Plus 요금제 기능.");
  }
  // 추가 사례 ---------------------------------------------------------------
  {
    const s = light("USE CASES", "외국인 손님도, 배고픈 손님도, 화면이 잘 안 보이는 손님도");
    const c = [["LuMessageSquare", "외국인 관광객", "실제 API 확인", ["“Two iced americanos, please.”", "영어 화면으로 자동 전환 · 2잔 7,000원", "“One latte” → “Hot or iced?” → “Hot.”", "최근 발화를 이어 라테 추가 · 11,200원"]],
      ["LuCoffee", "배고픈 손님", "실제 API 확인", ["“나 배고픈데.”", "브런치 메뉴로 이동 · 장바구니 그대로", "“달지 않은 커피와 브런치, 만 원 안에서”", "아메리카노 + 에그 토스트 9,500원 추천, 서버가 품절·예산 재검증"]],
      ["LuSearch", "화면을 보기 어려운 손님", "설계 흐름 · 당사자 검증 전", ["“메뉴 읽어줘” / “내 주문 읽어줘”", "선택한 언어로 안내 음성", "Tab · Enter · Alt+O", "스크린리더 포커스 유지, 확인 화면 → 별도 확인 발화"]]];
    const cw = (CW - 0.6) / 3;
    for (let i = 0; i < 3; i++) {
      const [ic, t, tag, it] = c[i], x = MX + i * (cw + 0.3);
      box(s, x, 1.6, cw, 4.85, CARD);
      await iconCircle(s, x + 0.25, 1.82, 0.6, ic, DARK, LIME);
      T(s, t, { x: x + 1.0, y: 1.82, w: cw - 1.2, h: 0.35, fontSize: 16, bold: true });
      T(s, tag, { x: x + 1.0, y: 2.17, w: cw - 1.2, h: 0.3, fontSize: 11, bold: true, color: i === 2 ? WARN : GREEN });
      it.forEach((v, k) => {
        const y = 2.75 + k * 0.9, q = k % 2 === 0;
        if (q) box(s, x + 0.2, y, cw - 0.4, 0.75, WHITE);
        T(s, v, { x: x + 0.35, y: y + 0.05, w: cw - 0.7, h: 0.65, fontSize: q ? 13.5 : 12.5, bold: q, color: q ? DARK : BODY, valign: "middle" });
      });
    }
    source(s, "외국인·배고픈 손님 흐름: docs/VALIDATION.md 실제 OpenAI 연결 기록 · 세 번째 흐름은 구현된 기능의 설계 시나리오이며 시각장애 당사자 테스트 전");
    s.addNotes("[발표자 A · 약 40초]\n다른 손님들도 보겠습니다. 외국인이 영어로 “Two iced americanos”라고 말하면 화면이 영어로 바뀌고, 이어서 “One latte”라고 하면 “Hot or iced?”라고 되물은 뒤 라테를 더합니다. 배고프다고 하면 장바구니는 그대로 두고 브런치 메뉴를 보여 주고, “만 원 안에서 커피랑 브런치”라고 하면 서버가 품절과 예산을 다시 확인한 조합만 추천합니다. 이 두 흐름은 실제 API로 확인했습니다. 읽어주기와 키보드 주문은 구현했지만, 시각장애 당사자 검증은 아직입니다.");
  }
  // 7 막힌 곳 고친 것 ----------------------------------------------------------
  {
    const s = light("SERVICE UPGRADE  ·  4", "사람에게 보이기 전에, 손님이 막히는 네 곳부터 고쳤습니다", "AI 가상 사용자가 손님과 직원 역할로 화면을 직접 써 보게 했습니다");
    const fixes = [["화면을 키우니 주문 버튼이 밀려 안 보임", "메뉴를 끝까지 내려도 주문 버튼은 아래에 고정"], ["언어를 바꾸는 곳을 찾기 어려움", "지구본 옆에 ‘Language’ 표시"], ["두 잔 중 한 잔만 고치기 어려움", "‘한 잔만 바꾸기’ 버튼 추가"], ["새 주문이 뜰 때마다 주방 버튼이 움직임", "먼저 받은 주문을 위에 고정"]];
    const cw = (CW - 0.3) / 2;
    fixes.forEach(([a, b], i) => {
      const x = MX + (i % 2) * (cw + 0.3), y = 1.9 + Math.floor(i / 2) * 1.6;
      box(s, x, y, cw, 1.4, CARD);
      T(s, "막힌 곳", { x: x + 0.3, y: y + 0.2, w: 1.2, h: 0.3, fontSize: 11, bold: true, color: WARN });
      T(s, a, { x: x + 1.35, y: y + 0.17, w: cw - 1.6, h: 0.36, fontSize: 14, color: BODY });
      T(s, "바꾼 점", { x: x + 0.3, y: y + 0.8, w: 1.2, h: 0.3, fontSize: 11, bold: true, color: GREEN });
      T(s, b, { x: x + 1.35, y: y + 0.76, w: cw - 1.6, h: 0.36, fontSize: 15, bold: true });
    });
    const st = [["117개", "자동 테스트 통과"], ["0건", "9개 화면 × 4가지 크기 실행 오류"], ["4/6 → 4/4", "가상 사용자 과제 완료 (재점검)"]];
    const sw = (CW - 0.6) / 3;
    st.forEach(([a, b], i) => {
      const x = MX + i * (sw + 0.3);
      box(s, x, 5.25, sw, 1.15, i === 0 ? DARK : LIMEBG);
      T(s, a, { x: x + 0.3, y: 5.38, w: sw - 0.6, h: 0.5, fontSize: 24, bold: true, color: i === 0 ? LIME : DARK });
      T(s, b, { x: x + 0.3, y: 5.88, w: sw - 0.6, h: 0.35, fontSize: 12.5, color: i === 0 ? SOFT : BODY });
    });
    source(s, "12월 6~7일 가상 사용자 점검(실제 사람 아님, docs/user-test/BLIND_TEST_2026-12-06.md)  ·  과제와 조건이 달라 개선율은 계산하지 않음  ·  실제 참여자 결과는 다음 장");
    s.addNotes("[발표자 A · 약 25초]\n사람에게 보이기 전에, AI 가상 사용자에게 손님과 직원 역할을 맡겨 화면을 써 보게 했습니다. 예를 들어 글자를 키웠더니 정작 주문 버튼이 화면 밖으로 밀렸습니다. 그래서 주문 버튼을 아래에 고정했고, 한 잔만 바꾸는 버튼도 따로 만들었습니다. 자동 테스트 117개가 통과합니다. 그럼 실제 사람은 어땠을까요?\n\n[참고] 가상 사용자는 첫 6개 과제 중 4개, 재점검 4개 중 4개를 마침. 320/360/768/1,280px로 9개 경로 실행 오류 없음. 마이크 인식률 자료 아님.");
  }

  // 라이브 시연 ---------------------------------------------------------------
  {
    const s = light("LIVE DEMO  ·  약 4분", "직접 보여 드리겠습니다");
    const st = [["1", "“글씨가 작아요. 사진도 키워 줘요”", "글자·사진 140%"], ["2", "“배고픈데요”", "같은 크기로 브런치 메뉴"], ["3", "“아이스 아메리카노 두 잔이요”", "장바구니에 2잔"], ["4", "화면에서 ‘한 잔만 따뜻하게’", "차갑게 1 + 따뜻하게 1"], ["5", "“만 원 안에서 커피랑 브런치 추천해 줘”", "추천 조합 고르기"], ["6", "주문 확인 → 손님이 확정", "주방 화면에 주문 번호"], ["7", "점주 화면", "주문·추천 리포트"]];
    st.forEach(([n, a, b], i) => {
      const y = 1.55 + i * 0.66;
      s.addShape(pres.shapes.OVAL, { x: MX, y: y + 0.07, w: 0.44, h: 0.44, fill: { color: i === 3 ? GREEN : LIME }, line: { color: LIME, width: 0 } });
      T(s, n, { x: MX, y: y + 0.07, w: 0.44, h: 0.44, fontSize: 13, bold: true, align: "center", valign: "middle", color: i === 3 ? WHITE : DARK });
      T(s, a, { x: MX + 0.65, y, w: 4.6, h: 0.58, fontSize: 14.5, bold: true, valign: "middle" });
      T(s, b, { x: MX + 5.3, y, w: 2.1, h: 0.58, fontSize: 12.5, color: GREEN, valign: "middle" });
    });
    const rx = MX + 7.6, rw = CW - 7.6;
    s.addImage({ path: A("demo-poster.jpg"), x: rx, y: 1.6, w: rw, h: rw * 1080 / 1920 });
    const iy = 1.6 + rw * 1080 / 1920 + 0.2;
    box(s, rx, iy, rw, 6.45 - iy, CARD);
    T(s, "준비와 플랜 B", { x: rx + 0.25, y: iy + 0.12, w: rw - 0.5, h: 0.3, fontSize: 12.5, bold: true, color: GREEN });
    T(s, "노트북에 키오스크·주방·점주 탭을 미리 열어 둡니다. 마이크가 안 되면 31초 합성 음성 시연 영상으로 대신합니다", { x: rx + 0.25, y: iy + 0.45, w: rw - 0.5, h: 6.3 - iy - 0.5, fontSize: 12.5, color: BODY });
    source(s, "팀 서버에서 동작하는 체험판 · 데모 AI 예산은 하루 한도가 있으므로 발표 당일 한도를 높여 둡니다(LAUNCH_CHECKLIST H) · 발표장 스피커 소리가 마이크로 다시 들어가지 않게 점검");
    s.addNotes("[발표자 A · 시연 약 4분]\n이제 실제로 보여 드리겠습니다.\n1) 키오스크 첫 화면에서 “글씨가 작아요, 사진도 키워 줘요”라고 말합니다. 글자와 사진이 140%로 커집니다.\n2) “배고픈데요.” 크기는 그대로, 브런치 메뉴가 열립니다.\n3) “아이스 아메리카노 두 잔이요.” 장바구니에 두 잔이 담깁니다.\n4) 화면에서 한 잔만 따뜻하게 버튼을 누릅니다. 말로 담고 손으로 고쳐도 같은 장바구니입니다.\n5) “만 원 안에서 커피랑 브런치 추천해 줘.” 추천 조합 중 하나를 고릅니다. 자동으로 담기지 않습니다.\n6) 주문 확인 화면에서 손님이 직접 확정합니다. 옆 탭의 주방 화면에 주문 번호가 뜨고, 온도별로 한 잔씩 보입니다.\n7) 점주 화면에서 주문과 추천 리포트를 보여 드립니다.\n\n[플랜 B] 마이크·네트워크가 안 되면 31초 시연 영상(public/media/voice-order-demo.mp4)을 틀고 같은 순서로 설명. 오프라인 대본 HTML 5쪽에 영상이 들어 있음.");
  }
  // 8 구간 02 ---------------------------------------------------------------
  divider("02", "사용자 테스트", "실제 사람 23명이 같은 주문을 터치와 말로 해 봤습니다", "[발표자 A · 약 3초]\n두 번째, 사용자 테스트입니다.");

  // 측정 지표와 과업 ----------------------------------------------------------
  {
    const s = light("TEST DESIGN", "성공은 ‘직원 도움 없이 주문을 끝냈는가’로 잽니다");
    const k = [["혼자 주문 완료율", "타인의 조작 없이 의도한 품목·옵션·수량을 확인한 과제 ÷ 시작한 과제", "목표 70%"], ["한 잔 수정 성공률", "처음부터 다시 담지 않고 의도대로 고친 과제 ÷ 수정 과제", "목표 80%"], ["잘못된 최종 확정", "의도와 다른 내용으로 확정된 건수", "목표 0건"], ["도움 요청 사유", "요청 자체를 실패로 보지 않고 이유를 기록해 개선", "관찰"]];
    k.forEach(([a, b, c], i) => {
      const y = 1.6 + i * 1.18;
      box(s, MX, y, 6.0, 1.05, i === 0 ? DARK : CARD);
      T(s, a, { x: MX + 0.25, y: y + 0.12, w: 3.8, h: 0.35, fontSize: 15, bold: true, color: i === 0 ? WHITE : DARK });
      T(s, c, { x: MX + 4.2, y: y + 0.12, w: 1.6, h: 0.35, fontSize: 13, bold: true, align: "right", color: i === 0 ? LIME : GREEN });
      T(s, b, { x: MX + 0.25, y: y + 0.5, w: 5.5, h: 0.5, fontSize: 12, color: i === 0 ? SOFT : BODY });
    });
    const rx = MX + 6.3, rw = CW - 6.3;
    T(s, "손님 역할 과업 (1인 약 20분)", { x: rx, y: 1.6, w: rw, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    table(s, [["과업", "내용", "방식"], ["T1", "따뜻한 아메리카노 한 잔", "터치"], ["T2", "아이스 카페라테 두 잔", "음성"], ["T3", "그중 한 잔만 따뜻하게", "음성"], ["T4", "글씨 키워서 초코라떼 한 잔", "자유"], ["T5", "샌드위치 재료 물어보기", "자유"], ["T6", "주문 후 ‘어디서 무엇을?’", "구두"]], { align: "left", headAlign: "left", t: { x: rx, y: 1.95, w: rw, colW: [0.75, rw - 1.75, 1.0], rowH: 0.5, fontSize: 12.5 } });
    T(s, "녹화·녹음 없음 · 이름·연락처는 기록하지 않음 · 사용성 설문(SUS) 함께 수집", { x: rx, y: 5.6, w: rw, h: 0.5, fontSize: 12, color: BODY });
    source(s, "지표 정의: docs/PROJECT_BRIEF.md · 과업과 진행: docs/USER_TEST_PLAN.md · 장애 상황을 흉내 낸 시험은 당사자 시험을 대체하지 않습니다");
    s.addNotes("[발표자 A · 약 45초]\n사용자 테스트는 무엇을 잴지부터 정했습니다. 가장 중요한 지표는 손님이 직원 도움 없이 주문을 끝냈는가입니다. 여기에 처음부터 다시 담지 않고 한 잔만 고쳤는지, 잘못된 주문이 확정됐는지를 봅니다. 도움 요청은 실패로 세지 않고 왜 도움을 청했는지 기록합니다.\n과업은 여섯 개입니다. 터치로 한 잔 주문, 말로 두 잔 주문, 그중 한 잔만 따뜻하게 고치기, 글씨를 키워 주문하기, 재료 물어보기, 그리고 주문 후 어디서 결제하는지 말하기입니다. 녹화와 녹음은 하지 않았습니다.");
  }
  // 가상 사용자 점검 ------------------------------------------------------------
  {
    const s = light("PRE-TEST  ·  AI 가상 사용자", "사람 시험 전에, 코드를 못 보는 AI 5명에게 화면만 주고 주문시켰습니다");
    table(s, [["참여자", "페르소나", "환경"], ["P1", "68세, 노안, 키오스크를 피하는 편", "10인치 태블릿 가로, 터치"], ["P2", "54세 저시력(교정 0.2)", "고대비 + 200% 확대, 흐림 필터"], ["P3", "35세 전맹, 스크린리더", "키보드만, 접근성 트리만"], ["P4", "29세 외국인, 한글 못 읽음", "휴대폰 360×740, 영어, 느린 3G"], ["P5", "카페 아르바이트생", "카운터 노트북 + 주방용 휴대폰"]], { align: "left", headAlign: "left", t: { x: MX, y: 1.6, w: 7.2, colW: [0.9, 3.2, 3.1], rowH: 0.52, fontSize: 12.5 } });
    const rx = MX + 7.5, rw = CW - 7.5;
    T(s, "1회차 → 고친 뒤 2회차", { x: rx, y: 1.6, w: rw, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    const r = [["주문 과업 혼자 완료", "4/6 → 4/4"], ["영어 전환까지 걸린 시간", "60초 → 8초"], ["잘못된 최종 확정", "0건 → 0건"], ["결제 안내 이해", "4/4 → 2/2"]];
    r.forEach(([a, b], i) => {
      const y = 1.98 + i * 0.68;
      box(s, rx, y, rw, 0.58, i === 1 ? DARK : CARD);
      T(s, a, { x: rx + 0.2, y, w: rw - 2.0, h: 0.58, fontSize: 13, valign: "middle", color: i === 1 ? WHITE : DARK });
      T(s, b, { x: rx + rw - 1.85, y, w: 1.65, h: 0.58, fontSize: 15, bold: true, align: "right", valign: "middle", color: i === 1 ? LIME : GREEN });
    });
    box(s, MX, 4.95, CW, 1.45, LIMEBG);
    T(s, "찾은 문제 12건을 고쳤습니다", { x: MX + 0.3, y: 5.05, w: 5, h: 0.35, fontSize: 14, bold: true, color: GREEN });
    T(s, "치명 4건: 확대하면 메뉴가 한 줄로 눌림 · ‘담기’ 버튼이 화면 밖 · 영어 전환 위치를 못 찾음 · 주방 연결 길이 없음\n높음 4건, 중간 4건: 고대비 선택 표시, 한 잔만 바꾸기, 주방 버튼 밀림, 휴대폰 장바구니 가림, ‘아니요’ 버튼, 포커스 복귀 등", { x: MX + 0.3, y: 5.42, w: CW - 0.6, h: 0.9, fontSize: 12.5, lineSpacingMultiple: 1.1 });
    source(s, "실제 사람 시험이 아닙니다 · AI 키 없는 환경이라 음성 과업은 제외 · 에이전트가 페르소나로 답한 SUS(46 → 65.8)는 사람 점수와 비교 불가 · docs/user-test/BLIND_TEST_2026-12-06.md");
    s.addNotes("[발표자 A · 약 45초]\n사람에게 보이기 전에 한 가지를 더 했습니다. 코드와 문서를 볼 수 없는 AI 에이전트 다섯에게 각자 다른 사람의 조건을 줬습니다. 노안이 있는 68세, 고대비와 200% 확대를 쓰는 저시력자, 키보드와 스크린리더만 쓰는 전맹, 한글을 못 읽는 관광객, 그리고 카페 아르바이트생입니다. 이들은 화면만 보고 주문해야 합니다.\n첫 회차에 치명적인 문제 네 개가 나왔습니다. 확대하면 메뉴가 한 줄로 눌리고, 담기 버튼이 화면 밖으로 나가고, 영어 전환을 60초 동안 못 찾았습니다. 열두 건을 고친 뒤 새 에이전트로 다시 돌렸더니 주문 과업은 모두 혼자 끝냈고, 영어 전환은 8초가 됐습니다. 물론 실제 사람 시험은 아닙니다.");
  }
  // 9 사용자 테스트 결과 ---------------------------------------------------------
  {
    const s = light("USER TEST  ·  12월 7일  ·  23명", "터치로 못 끝낸 어르신 3명 중 2명이 말로는 주문을 마쳤습니다", "23명이 같은 주문을 터치와 음성으로 각각 해 봤습니다");
    box(s, MX, 1.85, 7.3, 4.6, "F7F8F2");
    T(s, "나이대별 주문 성공률 (%)", { x: MX + 0.3, y: 1.98, w: 5, h: 0.3, fontSize: 13, bold: true });
    s.addChart(pres.charts.BAR, [
      { name: "터치", labels: ["20~30세 (10명)", "40~60세 (10명)", "60~90세 (3명)"], values: [100, 60, 0] },
      { name: "음성", labels: ["20~30세 (10명)", "40~60세 (10명)", "60~90세 (3명)"], values: [100, 90, 67] },
    ], {
      x: MX + 0.15, y: 2.3, w: 7.0, h: 4.05, barDir: "col", barGapWidthPct: 60,
      chartColors: [SOFT, GREEN], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0\"%\"",
      dataLabelFontSize: 13, dataLabelFontBold: true, dataLabelColor: DARK, dataLabelFontFace: FONT,
      catAxisLabelFontFace: FONT, catAxisLabelFontSize: 13, catAxisLabelColor: DARK,
      valAxisHidden: true, valAxisMaxVal: 115, valAxisMinVal: 0, valGridLine: { style: "none" }, catGridLine: { style: "none" },
      showLegend: true, legendPos: "t", legendFontFace: FONT, legendFontSize: 12, legendColor: BODY,
    });
    const rx = MX + 7.6, rw = CW - 7.6;
    box(s, rx, 1.85, rw, 1.6, DARK);
    T(s, "0명 → 2명", { x: rx + 0.3, y: 2.0, w: rw - 0.6, h: 0.7, fontSize: 34, bold: true, color: LIME });
    T(s, "60~90세 3명 · 터치로는 아무도 못 끝냈지만 말로는 2명 성공", { x: rx + 0.3, y: 2.72, w: rw - 0.6, h: 0.6, fontSize: 13, color: WHITE });
    box(s, rx, 3.6, rw, 1.3, CARD);
    T(s, "16명 → 21명", { x: rx + 0.3, y: 3.72, w: rw - 0.6, h: 0.6, fontSize: 28, bold: true });
    T(s, "전체 23명 중 성공  ·  70% → 91%", { x: rx + 0.3, y: 4.35, w: rw - 0.6, h: 0.35, fontSize: 13, color: BODY });
    box(s, rx, 5.05, rw, 1.4, LAV);
    T(s, "다음 시험", { x: rx + 0.3, y: 5.17, w: rw - 0.6, h: 0.3, fontSize: 12, bold: true, color: GREEN });
    T(s, "세 매장 120명, 방식 순서를 사람마다 바꿔 진행\n기준: 혼자 주문 완료 70%, 잘못 확정 0건", { x: rx + 0.3, y: 5.47, w: rw - 0.6, h: 0.85, fontSize: 13, bold: true, lineSpacingMultiple: 1.1 });
    source(s, "1차 소규모 탐색 시험 · 60~90세는 3명뿐이라 일반화할 수 없고 통계적 차이를 주장하지 않습니다 · 결과 docs/user-test/RESULTS_2026-12-07.md");
    s.addNotes("[발표자 A · 약 35초]\n12월 7일, 실제 사람 23명에게 같은 주문을 터치와 음성으로 각각 해 보게 했습니다. 20~30대는 두 방식 모두 전원 성공했습니다. 40~60대는 터치로 6명, 말로 9명이 마쳤습니다. 그리고 60세가 넘는 세 분은 터치로는 아무도 주문을 마치지 못했지만, 말로는 두 분이 마쳤습니다. 전체로는 16명에서 21명으로 늘었습니다.\n아직 23명이고 어르신은 세 분뿐이라 일반화할 수는 없습니다. 그래서 이번 결과에서 무엇을 배웠는지 정리했습니다.\n\n[참고] 인원 환산: 터치 16/23(69.6%), 음성 21/23(91.3%), 60세 이상 터치 0/3, 음성 2/3(팀 집계 66%). 과업·성공 기준·순서는 기록 보완 중. 다음 시험은 매장당 40명, 일반 주문 200건 계획.");
  }

  // 배운 점과 다음 시험 ---------------------------------------------------------
  {
    const s = light("WHAT WE LEARNED", "23명에게서 배운 것, 그리고 120명 시험에서 확인할 것");
    const col = [["이번 시험의 한계", WARN, ["60세 이상이 3명뿐", "터치·음성 순서 미기록(익숙해진 효과 가능)", "매장 소음 조건을 재지 않음", "과업·성공 기준 기록 보완 중"]],
      ["다음 시험 설계", GREEN, ["세 매장, 120명", "절반은 터치부터, 절반은 음성부터", "처음 보는 메뉴 + 한 잔 수정 과업 포함", "외장 마이크로 인식률·재질문 비율 측정"]],
      ["아직 못 고친 것", DARK, ["영어 화면에서 재료·원산지가 한국어로 나옴", "‘바닐라 추가’ 같은 옵션이 없다는 안내 없음", "주방 ‘준비 시작’ 되돌리기 없음", "느린 3G에서 첫 화면 약 8초"]]];
    const cw = (CW - 0.6) / 3;
    col.forEach(([t, c, it], i) => {
      const x = MX + i * (cw + 0.3);
      box(s, x, 1.6, cw, 4.15, i === 1 ? LIMEBG : CARD);
      T(s, t, { x: x + 0.3, y: 1.8, w: cw - 0.6, h: 0.4, fontSize: 17, bold: true, color: c });
      s.addText(it.map((v, k) => ({ text: v, options: { bullet: { indent: 14 }, breakLine: k < it.length - 1 } })), { isTextBox: true, x: x + 0.3, y: 2.4, w: cw - 0.5, h: 3.2, fontFace: FONT, fontSize: 14, color: DARK, margin: 0, valign: "top", paraSpaceAfter: 12 });
    });
    box(s, MX, 5.9, CW, 0.55, DARK);
    T(s, [{ text: "다음 시험 합격선  ", options: { color: SOFT } }, { text: "혼자 주문 완료 70%  ·  한 잔 수정 80%  ·  잘못 확정 0건", options: { color: LIME, bold: true } }], { x: MX + 0.3, y: 5.9, w: CW - 0.6, h: 0.55, fontSize: 15, valign: "middle" });
    source(s, "docs/user-test/RESULTS_2026-12-07.md · docs/USER_TEST_PLAN.md · 가상 사용자 점검의 남은 과제(BLIND_TEST_2026-12-06.md)");
    s.addNotes("[발표자 A · 약 45초]\n이번 시험의 한계도 분명히 말씀드리겠습니다. 어르신은 세 분뿐이었고, 터치와 음성 중 무엇을 먼저 했는지 기록하지 않아서 두 번째라 익숙해졌을 가능성을 배제하지 못합니다. 매장 소음도 재지 않았습니다.\n그래서 다음 시험은 세 매장에서 120명으로 넓히고, 절반은 터치부터, 절반은 음성부터 하게 하겠습니다. 처음 보는 메뉴와 한 잔 수정 과업을 넣고, 외장 마이크로 인식률도 재겠습니다. 합격선은 혼자 주문 완료 70%, 한 잔 수정 80%, 잘못 확정 0건입니다. 영어 화면의 재료 표기처럼 아직 못 고친 것도 그 전에 고치겠습니다. 여기서부터는 이 제품을 누구에게, 어떻게 팔지 말씀드리겠습니다.\n\n> 발표자 B에게 넘깁니다.");
  }
  // 10 구간 03 --------------------------------------------------------------
  divider("03", "창업 전략 · BM", "누구에게, 얼마에 팔고, 몇 곳이면 남는가", "[발표자 B · 약 3초]\n세 번째, 창업 전략과 비즈니스 모델입니다.");

  // 시장 규모 -------------------------------------------------------------
  {
    const s = light("MARKET SIZE", "첫 목표는 보조 SW로 의무에 대응할 수 있는 소규모 매장입니다");
    const m = [["TAM", "연 2,911억 원", "전국 키오스크 836,616대 × 월 29,000원 × 12", "키오스크 1대마다 접근성 레이어가 필요하다는 가정", CARD, 12.13],
      ["SAM", "연 230억 원", "보조 SW로 의무 대응이 가능한 소규모 사업장 약 66,000곳 × 월 29,000원 × 12", "2025.11 시행령 개정 대상 추정(보도)", LIMEBG, 10.0],
      ["SOM", "ARR 7.2억 원 (3년 차)", "유료 매장 1,500곳(SAM의 2.3%) × 평균 월 40,000원 × 12", "개인 카페 중심, 수도권 파일럿 → 파트너 채널", DARK, 7.8]];
    m.forEach(([k, v, a, b, bg, w], i) => {
      const y = 1.6 + i * 1.5, dk = bg === DARK;
      box(s, MX, y, w, 1.32, bg);
      T(s, k, { x: MX + 0.3, y: y + 0.15, w: 1.0, h: 0.4, fontSize: 15, bold: true, color: dk ? LIME : GREEN });
      T(s, v, { x: MX + 1.3, y: y + 0.1, w: 4.5, h: 0.5, fontSize: 22, bold: true, color: dk ? WHITE : DARK });
      T(s, a, { x: MX + 1.3, y: y + 0.62, w: w - 1.5, h: 0.32, fontSize: 12.5, color: dk ? WHITE : DARK });
      T(s, b, { x: MX + 1.3, y: y + 0.93, w: w - 1.5, h: 0.3, fontSize: 11.5, color: dk ? SOFT : BODY });
    });
    const rx = MX + 10.3, rw = CW - 10.3;
    box(s, rx, 4.6, rw, 1.32, "F7F8F2");
    T(s, "참고", { x: rx + 0.2, y: 4.7, w: rw - 0.4, h: 0.3, fontSize: 11, bold: true, color: GREEN });
    T(s, "커피음료점 93,551곳 (국세청, 2026.4)", { x: rx + 0.2, y: 5.0, w: rw - 0.4, h: 0.8, fontSize: 12, bold: true });
    source(s, "1차 발표의 시장 추정 · 공식 국내 키오스크 시장 규모(원화)를 찾지 못해 설치 대수로 추정 · 월 40,000원은 요금제 혼합 가정 · 출처: 과기정통부 2025 키오스크 정보접근성 현황조사, 헤럴드경제 2025-11-10");
    s.addNotes("[발표자 B · 약 40초]\n시장부터 보겠습니다. 전국 키오스크 83만 7천 대 모두에 월 2만 9천 원짜리 접근성 레이어를 붙인다고 하면 연 2,900억 원입니다. 저희가 먼저 노리는 건 그중 보조 소프트웨어로 의무에 대응할 수 있는 소규모 매장 약 6만 6천 곳, 연 230억 원입니다. 3년 차에 그중 1,500곳, 2.3%를 유료 고객으로 만들면 연 반복 매출 7억 2천만 원입니다. 그럼 그 첫 고객은 누구일까요?\n\n[참고] 836,616 × 29,000 × 12 = 2,911억. 66,000 × 29,000 × 12 = 229.7억. 1,500 × 40,000 × 12 = 7.2억.");
  }
  // 11 첫 고객 --------------------------------------------------------------
  {
    const s = light("TARGET CUSTOMER", "손님을 도우러 음료를 내려놓는 사장님이 첫 고객입니다", "혼자 주문 받고 직접 만드는 개인 카페·음식점에 4주 무료 체험을 제안합니다");
    const cols = [
      ["LuStore", "누구에게", "개인 카페·음식점", ["사장님이 주문도 받고 음료도 만듦", "이미 쓰는 태블릿에 설치", "카드 단말기는 그대로"]],
      ["LuTimer", "무엇을 줄이나", "주문을 돕는 시간", ["메뉴 찾기·주문을 도운 시간", "결제 확인과 POS 재입력 시간", "같은 요일·시간대로 전후 비교"]],
      ["LuChartColumn", "시장 규모 (참고)", "93,551곳", ["전국 커피음료점 (국세청, 2026.4)", "프랜차이즈 포함, 전부가 고객은 아님", "200곳이면 손익분기, 약 0.2%"]],
    ];
    const cw = (CW - 0.6) / 3;
    for (let i = 0; i < 3; i++) {
      const [ic, lab, head, items] = cols[i];
      const x = MX + i * (cw + 0.3);
      box(s, x, 1.9, cw, 3.85, i === 2 ? LIMEBG : CARD);
      await iconCircle(s, x + 0.3, 2.15, 0.6, ic, DARK, LIME);
      T(s, lab, { x: x + 1.05, y: 2.27, w: cw - 1.3, h: 0.35, fontSize: 13, bold: true, color: GREEN, valign: "middle" });
      T(s, head, { x: x + 0.3, y: 2.95, w: cw - 0.6, h: 0.6, fontSize: i === 2 ? 30 : 22, bold: true, valign: "middle" });
      s.addText(items.map((t, k) => ({ text: t, options: { bullet: { indent: 14 }, breakLine: k < items.length - 1 } })), { isTextBox: true, x: x + 0.3, y: 3.75, w: cw - 0.5, h: 1.8, fontFace: FONT, fontSize: 14, color: BODY, margin: 0, valign: "top", paraSpaceAfter: 8 });
    }
    box(s, MX, 5.95, CW, 0.55, LAV);
    T(s, "음성 주문은 이미 있습니다(아임유 등). 저희가 점주에게 보여 드릴 숫자는 ‘하루에 줄어든 응대 시간’입니다", { x: MX + 0.3, y: 5.95, w: CW - 0.6, h: 0.55, fontSize: 14.5, bold: true, valign: "middle" });
    source(s, "점주 인터뷰 전 가설 · 인터뷰 질문지 docs/pilot/OWNER_INTERVIEW.md · 커피음료점 수: 국세청 100대 생활업종 통계(자유일보 보도)");
    s.addNotes("[발표자 B · 약 30초]\n저희가 먼저 만나려는 분은 주문도 받고 커피도 직접 내리는 개인 카페 사장님입니다. 이미 쓰는 태블릿에 설치하고, 카드 단말기는 그대로 씁니다. 저희가 줄이려는 건 사장님이 손님을 도우러 일을 멈추는 시간입니다. 도입 전후로 같은 시간대의 응대 시간을 재서, 하루에 몇 분이 줄었는지를 보여 드리겠습니다. 그럼 하루 몇 분이 줄어야 구독료를 낼 만할까요?\n\n[참고] 전국 커피음료점 93,551곳은 시장 범위를 보여 주는 참고치. 모든 사업장이 구매한다는 가정 아님. 첫 고객상은 인터뷰 전 가설.");
  }

  // 경쟁 지도 --------------------------------------------------------------
  {
    const s = light("COMPETITION", "대화형 AI 키오스크는 대부분 전용 기기를 새로 사야 합니다");
    const ox = MX + 0.4, oy = 1.65, ow = 8.0, oh = 4.6;
    box(s, ox, oy, ow, oh, "F7F8F2");
    s.addShape(pres.shapes.LINE, { x: ox + ow / 2, y: oy + 0.15, w: 0, h: oh - 0.3, line: { color: SOFT, width: 1.5 } });
    s.addShape(pres.shapes.LINE, { x: ox + 0.15, y: oy + oh / 2, w: ow - 0.3, h: 0, line: { color: SOFT, width: 1.5 } });
    T(s, "대화형 AI 주문 ↑", { x: ox + ow / 2 + 0.1, y: oy + 0.1, w: 2.5, h: 0.3, fontSize: 11, bold: true, color: BODY });
    T(s, "화면·버튼 중심 ↓", { x: ox + ow / 2 + 0.1, y: oy + oh - 0.4, w: 2.5, h: 0.3, fontSize: 11, bold: true, color: BODY });
    T(s, "← 전용 하드웨어 필요", { x: ox + 0.15, y: oy + oh / 2 + 0.05, w: 2.6, h: 0.3, fontSize: 11, bold: true, color: BODY });
    T(s, "기존 태블릿에 SW로 설치 →", { x: ox + ow - 2.85, y: oy + oh / 2 + 0.05, w: 2.7, h: 0.3, fontSize: 11, bold: true, color: BODY, align: "right" });
    const dots = [[0.9, 0.7, "Square AI Kiosk (미국, 2026.10)", DARK], [0.9, 1.25, "국내 AI 음성 키오스크 (잇다·아임유 등)", DARK], [0.6, 1.8, "드라이브스루 AI (SoundHound·Presto)", DARK], [0.6, 3.0, "배리어프리 키오스크 (LG·비버·T6B)", MUTED], [0.6, 3.55, "토스플레이스 접근성 모드", MUTED], [4.4, 3.35, "테이블오더 (티오더 35만 대+·배민오더)", MUTED]];
    dots.forEach(([dx, dy, t, c]) => {
      s.addShape(pres.shapes.OVAL, { x: ox + dx, y: oy + dy + 0.08, w: 0.18, h: 0.18, fill: { color: c }, line: { color: c, width: 0 } });
      T(s, t, { x: ox + dx + 0.28, y: oy + dy, w: 3.3, h: 0.34, fontSize: 12, color: DARK, valign: "middle" });
    });
    box(s, ox + 4.6, oy + 0.75, 3.1, 0.95, LIME);
    T(s, "Open Kiosk", { x: ox + 4.8, y: oy + 0.8, w: 2.8, h: 0.4, fontSize: 16, bold: true });
    T(s, "대화형 + 기존 태블릿에 설치", { x: ox + 4.8, y: oy + 1.18, w: 2.8, h: 0.35, fontSize: 12, color: DARK });
    const rx = MX + 8.7, rw = CW - 8.7;
    const c = [["오른쪽 위가 비어 있습니다", "기존 태블릿에 설치하는 대화형 주문 제품은 공개 자료에서 찾지 못했습니다"], ["가장 큰 설치 기반은 테이블오더", "35만 대 이상, 손님용 음성 주문은 확인 못 함 → 연동 상대"], ["속도가 중요합니다", "국내 LLM 음성 키오스크가 빠르게 나오고 있습니다"]];
    c.forEach(([a, b], i) => {
      const y = 1.65 + i * 1.55;
      box(s, rx, y, rw, 1.4, i === 0 ? DARK : CARD);
      T(s, a, { x: rx + 0.25, y: y + 0.15, w: rw - 0.5, h: 0.4, fontSize: 14, bold: true, color: i === 0 ? LIME : DARK });
      T(s, b, { x: rx + 0.25, y: y + 0.58, w: rw - 0.5, h: 0.75, fontSize: 12, color: i === 0 ? SOFT : BODY });
    });
    source(s, "출처: tossplace.com · venturesquare.net · 복지뉴스 · kioskmarketplace.com · mt.co.kr · imupos.com (1차 발표 조사) · 위치는 팀 판단");
    s.addNotes("[발표자 B · 약 40초]\n경쟁 지도를 보겠습니다. 세로축은 대화형 AI로 주문하는가, 가로축은 전용 기기가 필요한가입니다. 미국의 Square AI 키오스크와 국내 AI 음성 키오스크는 대화형이지만 전용 기기를 사야 합니다. 배리어프리 키오스크와 토스플레이스 접근성 모드도 전용 단말이 필요합니다. 테이블오더는 설치 기반이 가장 크지만 손님용 음성 주문은 확인하지 못했습니다. 기존 태블릿에 깔리는 대화형 주문, 오른쪽 위 칸이 비어 있습니다. 다만 국내 LLM 음성 키오스크가 빠르게 나오고 있어 속도가 중요합니다.");
  }
  // 12 왜 우리 --------------------------------------------------------------
  {
    const s = light("WHY US", "말과 터치를 섞어도 한 잔만 고치는 제품은 찾지 못했습니다", "대화형 음성 주문은 이미 있습니다. 차이는 설치 방식과 ‘부분 수정’입니다");
    const rows = [["", "Open Kiosk", "국내 AI 음성\n키오스크", "배리어프리\n키오스크", "테이블오더"],
      ["대화형 음성 주문", "●", "●", "○", "○"],
      ["같은 메뉴 중 한 잔만 수정", "●", "?", "○", "○"],
      ["말·터치를 한 장바구니로", "●", "?", "○", "○"],
      ["기존 태블릿에 SW로 설치", "●", "○", "○", "○"],
      ["점자·촉각 입력", "○", "?", "●", "○"]];
    const head = rows[0].map((t, i) => ({ text: t, options: { bold: true, color: i === 1 ? DARK : WHITE, fill: { color: i === 1 ? LIME : DARK }, align: i ? "center" : "left", fontSize: 12.5 } }));
    const body = rows.slice(1).map((r, ri) => r.map((t, i) => ({ text: t, options: { bold: i <= 1, color: i === 1 ? GREEN : (t === "?" ? MUTED : DARK), fill: { color: i === 1 ? LIMEBG : (ri % 2 ? "F7F8F2" : WHITE) }, align: i ? "center" : "left", fontSize: i ? 16 : 13.5 } })));
    s.addTable([head, ...body], { x: MX, y: 1.9, w: 7.9, colW: [2.9, 1.25, 1.25, 1.25, 1.25], rowH: [0.62, 0.6, 0.6, 0.6, 0.6, 0.6], fontFace: FONT, border: { type: "solid", color: LINE, pt: 0.75 }, valign: "middle", margin: [0.04, 0.1, 0.04, 0.12] });
    T(s, "●  지원    ○  확인된 기능 없음    ?  공개 자료로 확인 못 함", { x: MX, y: 5.7, w: 7.9, h: 0.3, fontSize: 11, color: BODY });
    const rx = MX + 8.2, rw = CW - 8.2;
    box(s, rx, 1.9, rw, 4.1, DARK);
    T(s, "핵심 기술  ·  실험 단계", { x: rx + 0.3, y: 2.1, w: rw - 0.6, h: 0.3, fontSize: 12, bold: true, color: LIME });
    T(s, "말하는 사이에 화면을 눌러도, 바뀐 잔만 다시 묻습니다", { x: rx + 0.3, y: 2.45, w: rw - 0.6, h: 0.85, fontSize: 15.5, bold: true, color: WHITE });
    T(s, "말과 터치를 함께 받기 때문에 생기는 문제를 정면으로 풉니다", { x: rx + 0.3, y: 3.45, w: rw - 0.6, h: 0.8, fontSize: 13, color: SOFT });
    T(s, "선행 특허가 비워 둔 자리 → 다음 두 장", { x: rx + 0.3, y: 5.2, w: rw - 0.6, h: 0.5, fontSize: 13, bold: true, color: LIME });
    source(s, "출처: 각사 공식 페이지·보도·판매점 자료(1차 발표 비교표) · 위치는 팀 판단 · 국내 AI 음성 키오스크: 잇다·비아이씨엔에스·아임유 · 재질문 비교는 별도 실험 코드");
    s.addNotes("[발표자 B · 약 30초]\n음성 주문 키오스크는 이미 있습니다. 하지만 대부분 전용 기기를 새로 사야 하고, 두 잔 중 한 잔만 말로 고치거나 말과 터치를 섞어 한 장바구니로 이어 가는 기능은 공개 자료에서 확인하지 못했습니다. 저희는 기존 태블릿에 소프트웨어로 설치됩니다.\n그리고 말과 터치를 함께 받기 때문에 생기는 문제를 기술로 풀었습니다. 다음 두 장에서 보여 드리겠습니다.\n\n[참고] 물음표는 기능이 없다는 뜻이 아니라 공개 자료로 확인하지 못했다는 뜻. 점자·촉각 입력이 없어 인증 하드웨어를 대체하지 않음(보완재).");
  }

  // 특허 1: 선행특허가 비워 둔 곳 -----------------------------------------------
  {
    const s = light("TECH MOAT  ·  특허 1", "선행 특허 4건은 ‘대답을 기다리는 사이 바뀐 주문’을 비워 뒀습니다", "음성 주문, 확인 질문, 음성·터치 결합은 이미 있습니다. 둘이 겹치는 순간은 아무도 다루지 않았습니다");
    const cols = ["", "KR 10-2923919\n아이컴시스", "US 11,355,120\nConverseNow", "US 9,123,341\nBosch", "WO 2019/161009\nJetson", "Open Kiosk"];
    const rows = [
      ["음성으로 주문 변경", "있음", "있음", "있음", "있음", "있음"],
      ["주문 확인 질문", "있음", "있음", "일부", "있음", "있음"],
      ["확인을 기다리는 사이 터치로 주문 변경", "없음", "없음", "없음", "없음", "처리"],
      ["바뀐 잔만 골라 다시 묻기", "없음", "없음", "없음", "없음", "빈틈 1"],
      ["안 바뀐 잔에는 받은 대답 그대로 적용", "없음", "없음", "없음", "없음", "빈틈 2"],
      ["잔이 쪼개지고 합쳐져도 유지되는 잔 번호", "없음", "없음", "없음", "없음", "빈틈 3"],
    ];
    const head = cols.map((t, i) => ({ text: t, options: { bold: true, fontSize: 11.5, color: i === 5 ? DARK : WHITE, fill: { color: i === 5 ? LIME : DARK }, align: i ? "center" : "left" } }));
    const body = rows.map((r, ri) => r.map((t, i) => {
      const gap = ri >= 2;
      let color = DARK, fill = ri % 2 ? "F7F8F2" : WHITE;
      if (i >= 1 && i <= 4 && t === "없음") { color = gap ? WARN : MUTED; }
      if (i >= 1 && i <= 4 && t !== "없음") color = BODY;
      if (i === 5) { fill = gap ? LIMEBG : CARD; color = gap ? GREEN : DARK; }
      if (i === 0 && ri >= 3) { fill = "FBF3EE"; }
      return { text: t, options: { color, fill: { color: fill }, bold: i === 0 || i === 5, fontSize: i === 0 ? 13 : 13, align: i ? "center" : "left" } };
    }));
    s.addTable([head, ...body], { x: MX, y: 1.9, w: CW, colW: [3.93, 1.64, 1.64, 1.64, 1.64, 1.64], rowH: [0.62, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], fontFace: FONT, border: { type: "solid", color: LINE, pt: 0.75 }, valign: "middle", margin: [0.03, 0.08, 0.03, 0.12] });
    const cw = (CW - 0.3) / 2;
    box(s, MX, 5.6, cw, 0.85, CARD);
    T(s, [{ text: "흔한 방식 A  ", options: { bold: true, color: WARN } }, { text: "질문할 때의 주문에 대답을 그대로 적용 → 이미 바뀐 잔에 시럽이 들어감", options: { color: DARK } }], { x: MX + 0.25, y: 5.6, w: cw - 0.5, h: 0.85, fontSize: 13, valign: "middle" });
    box(s, MX + cw + 0.3, 5.6, cw, 0.85, CARD);
    T(s, [{ text: "흔한 방식 B  ", options: { bold: true, color: WARN } }, { text: "주문이 바뀌면 대답을 버리고 처음부터 다시 질문 → 손님이 같은 말을 반복", options: { color: DARK } }], { x: MX + cw + 0.55, y: 5.6, w: cw - 0.5, h: 0.85, fontSize: 13, valign: "middle" });
    source(s, "Google Patents 원문의 청구항·상세한 설명 1차 검토(KIPRIS·전문 검색 대체 아님) · B는 온라인 장바구니 재확인과 지금 Open Kiosk의 409 거절 방식 · 등록 가능성 판단 아님");
    s.addNotes("[발표자 B · 약 30초]\n그럼 기술로는 무엇이 다를까요. 선행 특허 네 건을 청구항까지 읽어 봤습니다. 음성으로 주문을 바꾸는 것, 확인 질문을 하는 것, 음성과 터치를 합치는 것은 모두 이미 있습니다. 그런데 키오스크가 “시럽 넣을까요?”라고 묻고 기다리는 사이에 손님이 화면을 눌러 주문을 바꾸는 상황은 네 건 모두 다루지 않았습니다. 지금 흔한 방법은 둘 중 하나입니다. 바뀐 잔에 대답을 잘못 적용하거나, 전부 버리고 처음부터 다시 묻는 겁니다. 이 빈칸 세 개가 저희가 들어갈 자리입니다.\n\n[참고] KR10-2923919: 통화 음성을 키오스크 터치로 대행, 불일치 시 전체 확인 화면 재표시. US11355120: 발화로 장바구니 변경량 예측. US9123341: 음성·터치를 시간 구간으로 동기화해 모호성 해소. WO2019/161009: 음성·터치로 주문 확인. 그 밖에 US20220277282A1(직원이 POS에서 고친 뒤 음성 재개), US8396831B2(조건에 새로 맞는 항목 재검사)도 검토. 출처는 /patent/출원_전략과_절차.md 2장.");
  }
  // 특허 2: 빈틈에 넣는 것 ---------------------------------------------------
  {
    const s = light("TECH MOAT  ·  특허 2", "빈틈에 넣을 것: 바뀐 잔만 다시 묻고, 나머지는 대답을 그대로 씁니다");
    // 시나리오 (왼쪽)
    T(s, "예: 아이스 아메리카노 두 잔을 담은 손님", { x: MX, y: 1.5, w: 7.3, h: 0.35, fontSize: 14, bold: true, color: GREEN });
    const sc = [
      ["LuMic", "키오스크", "“두 잔 모두 시럽 넣을까요?”", "질문한 순간의 잔 번호 1·2와 상태를 기억"],
      ["LuPointer", "그 사이 화면", "손님이 2번 잔을 ‘따뜻하게’로 바꿈", "줄이 둘로 쪼개져도 잔 번호는 그대로"],
      ["LuMessageSquare", "손님", "“네, 넣어 주세요”", "1번 잔은 그대로 → 시럽 적용"],
      ["LuCircleCheck", "키오스크", "“따뜻하게 바꾼 잔에도 넣을까요?”", "바뀐 2번 잔만 다시 질문"],
    ];
    for (let i = 0; i < sc.length; i++) {
      const y = 1.95 + i * 1.05, last = i === 3;
      box(s, MX, y, 7.3, 0.9, last ? DARK : CARD);
      await iconCircle(s, MX + 0.2, y + 0.17, 0.56, sc[i][0], last ? LIME : DARK, last ? DARK : LIME);
      T(s, sc[i][1], { x: MX + 0.95, y: y + 0.1, w: 1.5, h: 0.3, fontSize: 11, bold: true, color: last ? LIME : GREEN });
      T(s, sc[i][2], { x: MX + 0.95, y: y + 0.38, w: 3.6, h: 0.42, fontSize: 14, bold: true, color: last ? WHITE : DARK });
      T(s, sc[i][3], { x: MX + 4.6, y: y + 0.1, w: 2.55, h: 0.7, fontSize: 12, color: last ? SOFT : BODY, valign: "middle" });
    }
    // 우리가 넣는 것 (오른쪽)
    const rx = MX + 7.6, rw = CW - 7.6;
    box(s, rx, 1.5, rw, 3.25, LIMEBG);
    T(s, "핵심 청구 (빈틈 1·2·3을 채움)", { x: rx + 0.25, y: 1.62, w: rw - 0.5, h: 0.3, fontSize: 12.5, bold: true, color: GREEN });
    const core = [["잔마다 고정 번호", "줄이 쪼개지고 합쳐져도 유지 (빈틈 3)"], ["질문 순간을 기억", "기준 버전 · 대상 잔 · 속성"], ["대답을 나눠 적용", "바뀐 잔만 다시 질문 (빈틈 1·2)"]];
    core.forEach(([a, b], i) => {
      const y = 2.0 + i * 0.88;
      T(s, a, { x: rx + 0.25, y, w: rw - 0.5, h: 0.36, fontSize: 14.5, bold: true });
      T(s, b, { x: rx + 0.25, y: y + 0.36, w: rw - 0.5, h: 0.3, fontSize: 12, color: BODY });
    });
    box(s, rx, 4.9, rw, 1.1, CARD);
    T(s, "덧붙일 청구", { x: rx + 0.25, y: 5.0, w: rw - 0.5, h: 0.3, fontSize: 12.5, bold: true, color: GREEN });
    T(s, "두 잔 중 한 잔에만 조리 요청 · 최종 확인 때 바뀐 부분만 다시 읽기", { x: rx + 0.25, y: 5.3, w: rw - 0.5, h: 0.75, fontSize: 13, bold: true });
    box(s, MX, 6.12, CW, 0.42, DARK);
    T(s, [{ text: "모의 상황 12개  ", options: { color: SOFT } }, { text: "다시 묻기 10회 → 7회", options: { color: LIME, bold: true } }, { text: "   ·   엉뚱한 잔을 고친 경우 0건   ·   명세서 초안 청구항 14개", options: { color: WHITE } }], { x: MX + 0.25, y: 6.12, w: CW - 0.5, h: 0.42, fontSize: 13, valign: "middle" });
    source(s, "실험 단계 · 제품 미적용(별도 비교 코드) · 명세서 초안: 독립항 1개 + 종속항, 청구항 14개");
    s.addNotes("[발표자 B · 약 35초]\n예를 들어 아이스 아메리카노 두 잔을 담은 손님에게 키오스크가 “두 잔 모두 시럽 넣을까요?”라고 묻습니다. 그 사이 손님이 화면에서 한 잔을 따뜻하게 바꿨습니다. 손님이 “네”라고 하면, 저희는 바뀌지 않은 첫 잔에는 시럽을 넣고, 바뀐 잔만 “따뜻하게 바꾼 잔에도 넣을까요?”라고 다시 묻습니다.\n이게 가능하려면 잔마다 고정 번호가 있어야 합니다. 지금 코드는 한 잔만 바꾸면 줄이 쪼개지면서 번호가 바뀌거든요. 그래서 잔 번호, 질문 순간의 기억, 대답을 나눠 적용하기, 이 세 가지를 핵심으로 명세서 초안을 써 두었습니다. 모의 상황 12개에서 다시 묻는 횟수가 10번에서 7번으로 줄었고, 엉뚱한 잔을 고친 적은 없었습니다.\n\n[참고] 실험 단계, 제품 미적용(별도 비교 코드). 청구항 1(방법) 거절 시 2(잔 번호 이동·병합)·3(응답 슬롯 기준 판정)을 합치는 것이 1차 후퇴선. 응답 슬롯과 무관한 변경(예: 시럽 질문 중 사이즈 변경)은 다시 묻지 않음. 실제 출원은 하지 않기로 함.");
  }
  // 13 요금 ----------------------------------------------------------------
  {
    const s = light("PRICING", "Plus 월 5만 9천 원은 사장님의 하루 12분 값입니다", "한 달 25일 영업, 시간당 12,000원(1분에 200원)으로 환산했습니다");
    const plans = [["Essential", "29,000원", "하루 5.8분", "음성·터치 주문, 화면 확대, 메뉴 확인", false], ["Plus", "59,000원", "하루 11.8분", "Essential에 주방 접수, 품절 관리, 점주 보고서 추가", true]];
    plans.forEach(([n, p, t, f, hi], i) => {
      const x = MX + i * 3.85, w = 3.6;
      box(s, x, 1.9, w, 3.85, hi ? DARK : CARD);
      T(s, n, { x: x + 0.3, y: 2.1, w: w - 0.6, h: 0.35, fontSize: 15, bold: true, color: hi ? LIME : GREEN });
      T(s, [{ text: p, options: { fontSize: 30, bold: true } }, { text: " / 월", options: { fontSize: 14 } }], { x: x + 0.3, y: 2.5, w: w - 0.6, h: 0.7, color: hi ? WHITE : DARK, valign: "middle" });
      box(s, x + 0.3, 3.35, 1.9, 0.45, hi ? LIME : WHITE, { rectRadius: 0.22 });
      T(s, t, { x: x + 0.3, y: 3.35, w: 1.9, h: 0.45, fontSize: 14, bold: true, align: "center", valign: "middle" });
      T(s, f, { x: x + 0.3, y: 4.05, w: w - 0.6, h: 1.4, fontSize: 14, color: hi ? SOFT : BODY });
    });
    const rx = MX + 7.75, rw = CW - 7.75;
    T(s, "원가로 다시 확인한 최소 요금", { x: rx, y: 1.9, w: rw, h: 0.35, fontSize: 14, bold: true, color: GREEN });
    const opt = [["Essential", "약 28,900원", "→ 제안 29,000원"], ["Plus", "약 56,700원", "→ 제안 59,000원"]];
    opt.forEach(([a, b, c], i) => {
      const y = 2.35 + i * 1.45;
      box(s, rx, y, rw, 1.3, CARD);
      T(s, a, { x: rx + 0.3, y: y + 0.15, w: rw - 0.6, h: 0.3, fontSize: 13, color: BODY });
      T(s, b, { x: rx + 0.3, y: y + 0.45, w: rw - 0.6, h: 0.45, fontSize: 22, bold: true });
      T(s, c, { x: rx + 0.3, y: y + 0.9, w: rw - 0.6, h: 0.3, fontSize: 12.5, bold: true, color: GREEN });
    });
    T(s, "음성 원가가 2.5배여도 기본형 25%, Plus 45%가 남는 최소 금액", { x: rx, y: 5.25, w: rw, h: 0.55, fontSize: 12, color: BODY });
    box(s, MX, 5.95, CW, 0.55, LAV);
    T(s, "하루 12분이 생기면, 그 시간에 음료를 더 만들고 다음 손님을 받을 수 있습니다", { x: MX + 0.3, y: 5.95, w: CW - 0.6, h: 0.55, fontSize: 15, bold: true, valign: "middle" });
    source(s, "부가세 포함 제안가 · 12,000원은 비교용 시간 가치(법정 임금 아님) · 지불 의향은 점주 인터뷰로 확인 전 · 도입 비용은 다음 장");
    s.addNotes("[발표자 B · 약 30초]\n요금은 두 가지입니다. 한 시간에 1만 2천 원이면 1분에 200원이니, 한 달 25일 영업 기준으로 기본형 2만 9천 원은 하루 6분, 플러스 5만 9천 원은 하루 12분 값입니다. 사장님이 직접 일하는 매장이라면 12분이 줄어도 인건비가 바로 줄지는 않지만, 그 시간에 음료를 더 만들고 다음 손님을 받을 수 있습니다.\n이 가격은 저희 원가로도 확인했습니다. 음성 원가가 2.5배로 뛰어도 남는 최소 금액이 각각 2만 8천9백 원과 5만 6천7백 원이라, 그보다 조금 높게 정했습니다.\n\n[참고] Plus 1년: 보유 기기 708,000원, 장비 포함 1,426,500원(첫 납부 777,500원 + 정상 11개월). 높은 음성 원가에서도 기여이익률 25%·45%를 남기도록 역산.");
  }

  // 도입 방식 --------------------------------------------------------------
  {
    const s = light("HOW TO START", "태블릿이 있으면 구독료만, 없으면 장비까지 한 번에", "목돈이 부담스러운 매장을 위해 월납과 2년 선납안도 준비했습니다");
    table(s, [["도입 방식", "Essential 첫해", "Plus 첫해", "두 번째 해"], ["보유 기기 사용", "348,000원", "708,000원", "월 구독료만"], ["장비 일시 구매 (748,000원)", "1,081,500원", "1,426,500원", "월 구독료만"], ["장비 월납안 (24회)", "744,000원", "1,104,000원", "월 33,000원 추가"], ["장비 + 2년 구독 선납안", "1,380,000원\n(2년치)", "2,100,000원\n(2년치)", "추가 납부 0원"]], { t: { x: MX, y: 1.9, w: 8.3, colW: [2.6, 1.85, 1.85, 2.0], rowH: [0.6, 0.6, 0.6, 0.6, 0.75], fontSize: 13.5 } });
    const rx = MX + 8.6, rw = CW - 8.6;
    box(s, rx, 1.9, rw, 1.45, CARD);
    T(s, "장비에 들어가는 것", { x: rx + 0.25, y: 2.02, w: rw - 0.5, h: 0.3, fontSize: 12.5, bold: true, color: GREEN });
    T(s, "11인치 태블릿, 거치대, 외장 마이크, 전원 장치, 설치", { x: rx + 0.25, y: 2.35, w: rw - 0.5, h: 0.85, fontSize: 13.5, bold: true });
    box(s, rx, 3.5, rw, 1.45, DARK);
    T(s, "약 7만 8천 원", { x: rx + 0.25, y: 3.62, w: rw - 0.5, h: 0.5, fontSize: 24, bold: true, color: LIME });
    T(s, "장비 한 세트를 팔 때 남는 금액 (매출 680,000원 기준)", { x: rx + 0.25, y: 4.15, w: rw - 0.5, h: 0.65, fontSize: 12, color: SOFT });
    box(s, MX, 5.35, CW, 0.62, LAV);
    T(s, "카드 단말기와 계산대는 그대로 씁니다. 첫 달 구독료 반값은 장비 일시 구매에만 드립니다", { x: MX + 0.3, y: 5.35, w: CW - 0.6, h: 0.62, fontSize: 14.5, bold: true, valign: "middle" });
    source(s, "부가세 포함 · 체험판 견적은 보유 기기와 일시 구매만 제공 · 월납·선납, 장비 원가(기기 464,682 · 배송·설치 70,000 · 지원 45,000 · 수수료 22,440원)와 해지 조건은 확정 전 예시");
    s.addNotes("[발표자 B · 약 25초]\n도입은 세 가지 길이 있습니다. 태블릿이 있으면 구독료만 내면 되고, 플러스 1년이면 70만 8천 원입니다. 장비가 없으면 74만 8천 원에 설치까지 해 드리고 첫 달 구독료는 반값입니다. 목돈이 부담스러운 매장에는 장비값을 24번에 나눠 내거나, 2년치를 한 번에 내는 안을 준비했습니다. 장비 한 세트를 팔면 저희에게 약 7만 8천 원이 남습니다.\n\n[참고] 회사가 설치비와 장비값을 회수하는 데 약 20개월이 걸려 월납을 24회로 잡음. 월납 6회 후 해지 시 장비 회수 후 손실분(예: 44,682원)만 받는 안 검토.");
  }
  // 음성 수요 --------------------------------------------------------------
  {
    const s = light("VOICE DEMAND", "카페 주문 100건 중 약 15건이 음성으로 들어온다고 봤습니다", "연령별 거래 비중 × 키오스크 선호율 × 음성 선택률 25%(팀 가정)");
    table(s, [["카페 주문 100건", "주문 구성", "키오스크 선호율", "키오스크 예상", "음성 사용 예상"], ["20~50대", "89.4건", "약 63%", "56.4건", "14.1건"], ["60대 이상", "10.6건", "38%", "4.0건", "1.0건"], ["전체", "100건", "약 60%", "60.4건", "15.1건"]], { boldLast: true, t: { x: MX, y: 1.95, w: 8.3, colW: [2.1, 1.55, 1.55, 1.55, 1.55], rowH: 0.62, fontSize: 14 } });
    const rx = MX + 8.6, rw = CW - 8.6;
    box(s, rx, 1.95, rw, 2.48, DARK);
    T(s, "15건 / 100건", { x: rx + 0.25, y: 2.1, w: rw - 0.5, h: 0.6, fontSize: 28, bold: true, color: LIME });
    T(s, "음성 선택률을 10~40%로 바꾸면 약 6~24건", { x: rx + 0.25, y: 2.75, w: rw - 0.5, h: 0.6, fontSize: 13, color: WHITE });
    T(s, "Plus 매장 월 600건 가정의 근거", { x: rx + 0.25, y: 3.6, w: rw - 0.5, h: 0.6, fontSize: 12, color: SOFT });
    box(s, MX, 4.75, CW, 1.2, CARD);
    T(s, "음성 원가가 2.5배가 돼도 남는지 확인했습니다", { x: MX + 0.3, y: 4.87, w: CW - 0.6, h: 0.35, fontSize: 14, bold: true, color: GREEN });
    T(s, "주문 한 건(손님 3번 말하기 + 키오스크 2번 답하기)에 10.5원 → 26.1원이 들어도 Plus는 월 25,206원, Essential은 6,664원이 남습니다", { x: MX + 0.3, y: 5.25, w: CW - 0.6, h: 0.6, fontSize: 14, bold: true });
    source(s, "서울시 2025년 4분기 골목상권 추정매출(커피·음료 20대 이상 14,693,190건) · 한국소비자원 2022 키오스크 조사 · 음성 선택률 25%·단가는 팀 가정 · 월 600건엔 매장당 AI 한도 상향 필요");
    s.addNotes("[발표자 B · 약 25초]\n음성 처리비를 잡으려면 손님이 얼마나 말로 주문할지 알아야 합니다. 서울시 자료에서 카페 거래 100건 중 60대 이상은 약 11건입니다. 연령대별 키오스크 선호율에 음성 선택률 25%를 곱하면 100건 중 약 15건입니다. 보수적으로 음성 한 건 원가가 2.5배가 돼도 플러스는 매달 2만 5천 원 넘게 남습니다.\n\n[참고] 높은 원가에서 기본형 25%, Plus 45% 이익률을 남기는 최소 구독료는 약 28,900원과 56,700원 → 제안가 29,000원, 59,000원. 계산: 직접비 ÷ [(1−목표 이익률)÷1.1−0.03].");
  }
  // 14 수익과 손익분기 ------------------------------------------------------------
  {
    const s = light("UNIT ECONOMICS", "Plus 한 곳에서 월 3만 5천 원이 남고, 200곳이면 손익분기");
    box(s, MX, 1.6, 6.9, 4.85, "F7F8F2");
    T(s, "Plus 매장 한 곳의 한 달 (추정)", { x: MX + 0.3, y: 1.78, w: 6, h: 0.35, fontSize: 14, bold: true });
    const items = [["구독 매출 (부가세 제외)", 53636, GREEN], ["결제 수수료", -1770, WARN], ["음성 처리비 (월 600건)", -6300, WARN], ["서버와 고객 지원", -11000, WARN], ["월 기여이익", 34566, DARK]];
    const scale = 3.0 / 53636;
    items.forEach(([l, v, c], i) => {
      const y = 2.35 + i * 0.78, last = i === items.length - 1;
      T(s, l, { x: MX + 0.3, y, w: 2.5, h: 0.5, fontSize: 13.5, bold: last, valign: "middle", color: last ? DARK : BODY });
      const bw = Math.max(Math.abs(v) * scale, 0.06);
      s.addShape(pres.shapes.RECTANGLE, { x: MX + 2.85, y: y + 0.08, w: bw, h: 0.34, fill: { color: c }, line: { color: c, width: 0 } });
      T(s, (v < 0 ? "−" : "") + Math.abs(v).toLocaleString("en-US") + "원", { x: MX + 2.95 + bw, y, w: 1.6, h: 0.5, fontSize: 13.5, bold: true, valign: "middle", color: c });
    });
    const rx = MX + 7.2, rw = CW - 7.2;
    const st = [["197곳", "손익분기 매장 수", "두 요금제를 반씩 판다고 가정 · 연 운영비 5,400만 원(2명 급여 + 관리비)", DARK, LIME, WHITE],
      ["20만 원", "매장 한 곳 유치비", "방문 영업 3회 + 설치 1회 · Plus는 약 5.8개월에 회수", CARD, DARK, BODY],
      ["약 0.2%", "200곳이 전국 커피음료점에서 차지하는 비율", "필요한 매장 수가 시장에 비해 작습니다", CARD, DARK, BODY]];
    st.forEach(([a, b, c, bg, fg, sc], i) => {
      const y = 1.6 + i * 1.65;
      box(s, rx, y, rw, 1.5, bg);
      T(s, a, { x: rx + 0.3, y: y + 0.15, w: 1.9, h: 0.6, fontSize: 28, bold: true, color: fg, valign: "middle" });
      T(s, b, { x: rx + 2.2, y: y + 0.2, w: rw - 2.4, h: 0.5, fontSize: 14, bold: true, color: bg === DARK ? WHITE : DARK, valign: "middle" });
      T(s, c, { x: rx + 0.3, y: y + 0.82, w: rw - 0.6, h: 0.6, fontSize: 12, color: sc });
    });
    source(s, "단순 추정 · 음성 주문 월 600건, 건당 10.5원 가정 · 실측 전 · 장비 이익, 신규 영업비, 세금 제외 · 근거 docs/BUSINESS_MODEL.md");
    s.addNotes("[발표자 B · 약 35초]\n플러스 5만 9천 원에서 부가세를 빼면 약 5만 4천 원입니다. 여기서 결제 수수료, 음성 처리비, 서버와 고객 지원 비용을 빼면 매장 한 곳에서 한 달에 약 3만 5천 원이 남습니다.\n저희 두 사람 급여와 관리비를 합치면 1년에 5천4백만 원이 듭니다. 두 요금제를 반씩 판다고 치면 197곳, 약 200곳이면 손익분기를 넘습니다. 전국 커피음료점의 0.2% 정도입니다. 새 매장 한 곳을 데려오는 데는 20만 원 정도 드는데, 플러스라면 여섯 달 안에 돌려받습니다.\n\n[참고] 월평균 기여이익 22,955원. 54,000,000 ÷ 275,460 → 197. 200곳 1년 유지 시 약 109만 원 남음. 반반 평균 회수 약 8.7개월. 음성 원가가 2.5배(26.1원)여도 Plus는 25,206원 남음(음성 수요 장).");
  }

  // 점주 인터뷰 ------------------------------------------------------------
  {
    const s = light("CUSTOMER VALIDATION", "돈을 낼지는 말이 아니라 행동으로 확인합니다", "점주 인터뷰 질문지(60분)를 준비했습니다. 아직 정식 인터뷰는 하지 않았습니다");
    const sec = [["A", "매장 기본 정보", "5분"], ["B", "주문 과정의 어려움: 가장 최근 한 번", "12분"], ["C", "누가 돈을 내고 결정하나", "10분"], ["D", "장비: 보유·구매·렌털", "8분"], ["E", "시연과 반응 (여기서 처음 보여 줌)", "7분"], ["F", "가격: 고민할 만한 값", "10분"], ["G", "약속 받기", "5분"]];
    sec.forEach(([a, b, c], i) => {
      const y = 1.9 + i * 0.6;
      box(s, MX, y, 6.3, 0.5, i === 1 || i === 6 ? LIMEBG : CARD);
      T(s, a, { x: MX + 0.2, y, w: 0.4, h: 0.5, fontSize: 14, bold: true, color: GREEN, valign: "middle" });
      T(s, b, { x: MX + 0.65, y, w: 4.6, h: 0.5, fontSize: 13.5, bold: i === 1 || i === 6, valign: "middle" });
      T(s, c, { x: MX + 5.3, y, w: 0.85, h: 0.5, fontSize: 12, color: BODY, align: "right", valign: "middle" });
    });
    const rx = MX + 6.6, rw = CW - 6.6;
    box(s, rx, 1.9, rw, 2.0, DARK);
    T(s, "약속의 강도", { x: rx + 0.25, y: 2.02, w: rw - 0.5, h: 0.3, fontSize: 12.5, bold: true, color: LIME });
    T(s, "소개·날짜 확정·사전 신청  >  파일럿 수락  >  “좋네요”", { x: rx + 0.25, y: 2.4, w: rw - 0.5, h: 0.5, fontSize: 15, bold: true, color: WHITE });
    T(s, "칭찬은 검증으로 세지 않습니다", { x: rx + 0.25, y: 3.0, w: rw - 0.5, h: 0.35, fontSize: 12.5, color: SOFT });
    table(s, [["가설", "3~5곳 인터뷰 후 바꾸는 조건"], ["Essential 29,000원", "과반이 ‘고민할 만한 값’을 더 낮게 말함"], ["장비 748,000원 일시불", "렌털·보유 기기 선호가 다수"], ["돈 내는 사람은 점주", "본사·학교·지원금이 결정"]], { align: "left", headAlign: "left", t: { x: rx, y: 4.1, w: rw, colW: [2.3, rw - 2.3], rowH: 0.5, fontSize: 12.5 } });
    source(s, "docs/pilot/OWNER_INTERVIEW.md · 표본이 작아 ‘과반’은 방향을 보는 용도 · 최근 사례와 횟수가 안 나오면 ‘문제가 크다’는 가설은 그 매장에서 약한 것으로 봅니다");
    s.addNotes("[발표자 B · 약 45초]\n솔직히 말씀드리면 아직 점주 정식 인터뷰는 하지 못했습니다. 그래서 질문지를 먼저 만들었습니다. 핵심은 두 가지입니다. 첫째, 의견이 아니라 가장 최근에 있었던 한 번을 묻습니다. 어떤 손님이었는지, 몇 분 걸렸는지, 뒤 손님은 어땠는지요. 구체적인 사례가 안 나오면 그 매장에서는 문제가 크지 않은 겁니다. 둘째, 마지막에 약속을 받습니다. “좋네요”는 검증으로 세지 않고, 시작 날짜를 정하거나 사전 신청을 하거나 다른 사장님을 소개해 주는 것만 셉니다.\n세 곳에서 다섯 곳을 만난 뒤, 가격과 장비 방식과 지불 주체 가설을 바꿀지 정하겠습니다.");
  }
  // 15 구간 04 --------------------------------------------------------------
  divider("04", "서비스 런치 · 투자 제안", "12주 안에 돈을 내는 첫 매장 두 곳", "[발표자 B · 약 3초]\n마지막으로 서비스 런치와 투자 제안입니다.");

  // 파일럿 4주 -------------------------------------------------------------
  {
    const s = light("PILOT DESIGN", "첫 매장 4주: 키오스크 없는 1주를 먼저 재고, 같은 시간대와 비교합니다", "파일럿 기간 비용 0원 · 기존 계산·POS 흐름은 그대로");
    const w = [["0주", "준비", "점주 인터뷰 60분, 메뉴·가격·옵션 등록, 태블릿 위치, 직원 10분 안내"], ["1주", "기준 측정", "키오스크 없이 평소 주문을 관찰. 도움·재설명·정정 횟수와 시간 기록"], ["2–3주", "운영", "카운터 옆에 태블릿 설치. 손님은 기존 주문과 키오스크 중 선택"], ["4주", "정리", "같은 시간대 관찰 반복, 점주·직원 인터뷰, 지불 의향 확인"]];
    const cw = (CW - 0.9) / 4;
    w.forEach(([a, b, c], i) => {
      const x = MX + i * (cw + 0.3), hi = i === 1;
      box(s, x, 1.9, cw, 2.3, hi ? DARK : CARD);
      T(s, a, { x: x + 0.25, y: 2.05, w: cw - 0.5, h: 0.4, fontSize: 20, bold: true, color: hi ? LIME : GREEN });
      T(s, b, { x: x + 0.25, y: 2.48, w: cw - 0.5, h: 0.35, fontSize: 15, bold: true, color: hi ? WHITE : DARK });
      T(s, c, { x: x + 0.25, y: 2.9, w: cw - 0.5, h: 1.2, fontSize: 12.5, color: hi ? SOFT : BODY });
    });
    T(s, "매장이 안심할 장치", { x: MX, y: 4.4, w: 6, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    const g = ["‘직원에게 도움 요청’ 버튼 상시 표시", "AI가 끊겨도 화면 터치 주문 유지", "매장별 하루 AI 요청 한도로 비용 폭주 방지", "손님 이름·연락처·음성 원본 저장 안 함"];
    const gw = (CW - 0.9) / 4;
    g.forEach((t, i) => {
      const x = MX + i * (gw + 0.3);
      box(s, x, 4.75, gw, 0.85, LIMEBG);
      T(s, t, { x: x + 0.2, y: 4.75, w: gw - 0.4, h: 0.85, fontSize: 13, bold: true, valign: "middle" });
    });
    box(s, MX, 5.8, CW, 0.62, LAV);
    T(s, "4주 뒤 결과를 그대로 보여 드리고, 계속 쓸지와 얼마면 쓸지는 점주님이 정합니다", { x: MX + 0.3, y: 5.8, w: CW - 0.6, h: 0.62, fontSize: 15, bold: true, valign: "middle" });
    source(s, "docs/pilot/PILOT_PROPOSAL.md · 성공 기준(도움 시간 감소, 혼자 완료 70%, 잘못 확정 0에 가깝게)은 점주와 합의해 확정 · 파일럿은 카운터 결제 + POS 재입력");
    s.addNotes("[발표자 B · 약 45초]\n첫 매장에서는 4주를 이렇게 씁니다. 0주에는 인터뷰와 메뉴 등록을 하고, 1주차에는 키오스크 없이 평소 주문을 관찰합니다. 손님을 돕느라 몇 번, 몇 초를 썼는지가 기준선입니다. 2~3주차에 카운터 옆에 태블릿을 두고, 손님이 기존 방식과 키오스크 중 고르게 합니다. 4주차에 같은 시간대를 다시 관찰해 비교합니다.\n매장이 걱정하지 않도록, 도움 요청 버튼은 늘 보이고, AI가 끊겨도 터치 주문은 계속되며, 하루 AI 사용량에는 한도가 있습니다. 결과는 그대로 보여 드리고, 계속 쓸지는 사장님이 정합니다.");
  }
  // 16 런치 계획 -------------------------------------------------------------
  {
    const s = light("LAUNCH PLAN", "12주 안에 돈을 내는 첫 매장 두 곳을 만듭니다", "매장 신청부터 키오스크, 주방 접수, 점주 화면까지 체험판에서 동작합니다");
    const ph = [["1~4주", "카페 1곳", ["방문 한 번에 설치", "같은 시간대 도입 전후 응대 시간 측정"]], ["5~8주", "총 3곳", ["개인 음식점까지 확대, 주문 600건 관찰", "별도로 120명 사용자 시험"]], ["9~12주", "유료 2곳", ["절약한 시간과 견적을 점주에게 제시", "첫 구독료 납부와 계속 사용 확인"]]];
    const cw = (CW - 0.6) / 3;
    s.addShape(pres.shapes.LINE, { x: MX + 0.5, y: 2.2, w: CW - 1, h: 0, line: { color: LINE, width: 2 } });
    ph.forEach(([w, t, it], i) => {
      const x = MX + i * (cw + 0.3);
      s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: 1.95, w: 0.5, h: 0.5, fill: { color: i === 2 ? GREEN : LIME }, line: { color: WHITE, width: 3 } });
      T(s, String(i + 1), { x: x + 0.3, y: 1.95, w: 0.5, h: 0.5, fontSize: 14, bold: true, align: "center", valign: "middle", color: i === 2 ? WHITE : DARK });
      box(s, x, 2.65, cw, 2.15, i === 2 ? DARK : CARD);
      T(s, w, { x: x + 0.3, y: 2.82, w: cw - 0.6, h: 0.3, fontSize: 13, bold: true, color: i === 2 ? LIME : GREEN });
      T(s, t, { x: x + 0.3, y: 3.12, w: cw - 0.6, h: 0.5, fontSize: 22, bold: true, color: i === 2 ? WHITE : DARK });
      s.addText(it.map((v, k) => ({ text: v, options: { bullet: { indent: 14 }, breakLine: k < it.length - 1 } })), { isTextBox: true, x: x + 0.3, y: 3.75, w: cw - 0.5, h: 0.95, fontFace: FONT, fontSize: 13, color: i === 2 ? SOFT : BODY, margin: 0, valign: "top", paraSpaceAfter: 6 });
    });
    box(s, MX, 5.0, 7.75, 1.45, LIMEBG);
    T(s, "출시 전에 남은 일", { x: MX + 0.3, y: 5.13, w: 4, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    const todo = ["공개 HTTPS 주소 배포", "구독료 결제 연결", "매장 마이크·소음 점검"];
    todo.forEach((t, i) => {
      const x = MX + 0.3 + i * 2.45;
      box(s, x, 5.55, 2.3, 0.6, WHITE, { rectRadius: 0.3 });
      T(s, t, { x, y: 5.55, w: 2.3, h: 0.6, fontSize: 13, bold: true, align: "center", valign: "middle" });
    });
    const iw = CW - 8.05, ih = iw * 1720 / 2880;
    s.addImage({ path: A("ops.png"), x: MX + 8.05, y: 5.0, w: iw, h: Math.min(ih, 1.45), sizing: { type: "cover", w: iw, h: 1.45 } });
    T(s, "점주 운영 화면 (체험판)", { x: MX + 8.05, y: 6.47, w: iw, h: 0.25, fontSize: 10, color: MUTED });
    s.addNotes("[발표자 B · 약 30초]\n지금 체험판에서는 매장 신청부터 키오스크, 주방 접수, 점주 화면까지 동작합니다. 첫 4주는 카페 한 곳에 직접 찾아가 설치하고, 같은 시간대의 응대 시간을 도입 전후로 잽니다. 다음 4주에는 음식점까지 세 곳으로 넓히고 120명 사용자 시험을 합니다. 마지막 4주에는 절약한 시간과 견적을 보여 드리고, 실제로 첫 구독료를 내는지 확인합니다. 그 전에 공개 주소 배포와 구독 결제 연결을 마치겠습니다.\n\n[참고] 12주는 설치 기간이 아니라 영업과 검증 기간. 현재 실운영 매장과 납부 실적은 없음. 로컬 체험 경로 /pilot, /kiosk, /kitchen, /dashboard.");
  }

  // 출시 준비 현황 -----------------------------------------------------------
  {
    const s = light("LAUNCH READINESS", "매장에 들어갈 준비: 된 것과 남은 것");
    const done = ["매장 신청 페이지와 체험 계정 (/pilot)", "매장 계정과 기기 연결(6자리 코드)", "주문 → 카운터 결제 확인 → 주방 접수", "매장별 AI 비용 한도와 서버 상태 확인", "발표용 시연 매장(9주치 가상 주문)", "자동 테스트 117개 통과"];
    const left = ["공개 HTTPS 주소 (지금은 팀 서버)", "구독료 결제 수단과 약정", "매장 마이크·소음 점검", "영어 화면의 재료·원산지 번역", "백업 자동화와 장애 알림", "토스플레이스 등 POS 연동 (제휴 승인 필요)"];
    const cw = (CW - 0.3) / 2;
    [[done, "된 것", "LuCircleCheck", CARD], [left, "남은 것", "LuWrench", LIMEBG]].forEach(([it, t, ic, bg], i) => {
      const x = MX + i * (cw + 0.3);
      box(s, x, 1.6, cw, 4.85, bg);
      T(s, t, { x: x + 0.3, y: 1.78, w: cw - 0.6, h: 0.4, fontSize: 18, bold: true, color: i ? WARN : GREEN });
      it.forEach((v, k) => {
        const y = 2.35 + k * 0.66;
        box(s, x + 0.25, y, cw - 0.5, 0.56, WHITE);
        T(s, v, { x: x + 0.45, y, w: cw - 0.9, h: 0.56, fontSize: 14, valign: "middle" });
      });
    });
    source(s, "docs/LAUNCH_CHECKLIST.md · docs/DEPLOYMENT_PLAN.md · docs/PAYMENT_POS.md · 현재 실운영 매장과 납부 실적은 없습니다");
    s.addNotes("[발표자 B · 약 40초]\n지금 어디까지 준비됐는지 보여 드리겠습니다. 매장 신청, 매장 계정, 기기 연결, 주문부터 주방 접수까지, 그리고 매장별 AI 비용 한도는 만들어 두었습니다. 자동 테스트 117개가 통과합니다.\n남은 것도 분명합니다. 지금은 팀 서버에서만 돌기 때문에 공개 주소가 필요하고, 돈을 받으려면 구독 결제 수단이 있어야 합니다. 매장 마이크와 소음 점검, 영어 화면의 재료 번역도 첫 매장 전에 끝내겠습니다. POS 연동은 제휴 승인이 필요해서, 첫 파일럿은 직원이 다시 입력하는 방식으로 갑니다.");
  }
  // 리스크 ----------------------------------------------------------------
  {
    const s = light("RISKS", "알고 있는 위험과 대응");
    const r = [["점주가 돈을 낼 만큼 문제가 크지 않을 수 있음", "인터뷰에서 최근 사례·횟수로 확인, 행동 약속만 셈. 답이 다르면 고객층·가격 변경"], ["시끄러운 매장에서 음성 인식", "외장 마이크로 인식률·재질문 비율 측정. 음성이 실패해도 같은 장바구니에서 터치로 이어짐"], ["큰 POS사가 같은 기능을 넣음", "싸우기보다 연동. 개인 매장 현장 데이터(어디서 막히고 언제 말하는지)를 먼저 쌓음"], ["OpenAI 가격 상승·모델 변경", "음성 원가 2.5배에도 Plus 기여이익 25,206원. 매장별 AI 한도. AI가 끊겨도 터치 주문"], ["서버·인터넷 장애", "서버가 멈추면 원래 카운터 주문으로. 결제는 기존 단말기라 영향 없음. 가동률 99% 기준"], ["개인정보", "녹음 원본·전체 대화록 보관 안 함. 공개 운영 전 음성 처리 경로와 보관 기간 안내"]];
    table(s, [["위험", "대응"], ...r], { align: "left", headAlign: "left", boldFirstCol: true, t: { x: MX, y: 1.6, w: CW, colW: [4.3, CW - 4.3], rowH: [0.5, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75], fontSize: 13 } });
    source(s, "docs/pitch-deck/QNA.md Q5·Q7·Q10·Q21·Q22 · docs/pilot/PILOT_PROPOSAL.md(가장 큰 위험)");
    s.addNotes("[발표자 B · 약 45초]\n저희가 아는 위험도 말씀드리겠습니다. 가장 큰 위험은 사장님이 공감은 해도 돈을 낼 만큼 문제가 크지 않을 수 있다는 겁니다. 그래서 인터뷰에서 말보다 행동을 확인합니다. 시끄러운 매장에서 음성이 안 될 수 있지만, 실패해도 터치로 바로 이어집니다. 큰 POS 회사가 같은 기능을 넣으면 연동하는 쪽으로 가고, 저희는 현장 데이터를 먼저 쌓겠습니다. AI 비용이 두 배 반이 돼도 플러스는 남고, AI나 서버가 멈춰도 매장은 원래 방식으로 주문과 결제를 이어 갈 수 있습니다.");
  }
  // 17 투자 제안 -------------------------------------------------------------
  {
    const s = light("THE ASK", "12주 매장 시험에 3,000만 원을 요청합니다", "개발 한 명, 설치·영업 한 명. 사용자 시험은 둘이 함께합니다");
    s.addChart(pres.charts.DOUGHNUT, [{ name: "사용처", labels: ["팀 인건비", "기기와 매장 연동", "현장 시험과 예비비"], values: [1200, 1100, 700] }], {
      x: MX, y: 1.85, w: 3.4, h: 3.4, holeSize: 62, chartColors: [DARK, GREEN, LIME], showLegend: false, showValue: false, showPercent: false, dataLabelColor: WHITE, dataBorder: { pt: 2, color: WHITE },
    });
    T(s, [{ text: "3,000", options: { fontSize: 26, bold: true, breakLine: true } }, { text: "만 원 · 12주", options: { fontSize: 12, color: BODY } }], { x: MX + 0.7, y: 3.12, w: 2.0, h: 0.9, align: "center", valign: "middle" });
    const al = [[DARK, "팀 인건비", "1,200만 원", "2명 × 3개월, 월 200만 원"], [GREEN, "기기와 매장 연동", "1,100만 원", "접근성·POS 검토 600 · 시험 장비·설치 500"], [LIME, "현장 시험과 예비비", "700만 원", "참여자 모집·매장 운영 400 · 예비비 300"]];
    al.forEach(([c, a, b, d], i) => {
      const y = 1.95 + i * 1.12;
      s.addShape(pres.shapes.OVAL, { x: MX + 3.75, y: y + 0.08, w: 0.22, h: 0.22, fill: { color: c }, line: { color: c === LIME ? GREEN : c, width: 1 } });
      T(s, a, { x: MX + 4.1, y, w: 2.2, h: 0.38, fontSize: 14, bold: true, valign: "middle" });
      T(s, b, { x: MX + 6.0, y, w: 1.45, h: 0.38, fontSize: 14, bold: true, align: "right", valign: "middle" });
      T(s, d, { x: MX + 4.1, y: y + 0.42, w: 3.4, h: 0.5, fontSize: 11.5, color: BODY });
    });
    const rx = MX + 7.85, rw = CW - 7.85;
    T(s, "12주 뒤, 숫자 세 개로 답하겠습니다", { x: rx, y: 1.85, w: rw, h: 0.4, fontSize: 15, bold: true, color: GREEN });
    const kp = [["LuClock", "하루에 줄어든 응대 시간", "같은 시간대 도입 전후 비교"], ["LuUsers", "혼자 주문 완료율 70%", "120명 시험, 잘못 확정 0건"], ["LuStore", "돈을 낸 매장 2곳", "첫 구독료 납부와 계속 사용"]];
    for (let i = 0; i < 3; i++) {
      const y = 2.35 + i * 1.08;
      box(s, rx, y, rw, 0.95, i === 2 ? DARK : CARD);
      await iconCircle(s, rx + 0.22, y + 0.2, 0.55, kp[i][0], i === 2 ? LIME : DARK, i === 2 ? DARK : LIME);
      T(s, kp[i][1], { x: rx + 0.95, y: y + 0.14, w: rw - 1.1, h: 0.38, fontSize: 15, bold: true, color: i === 2 ? WHITE : DARK, valign: "middle" });
      T(s, kp[i][2], { x: rx + 0.95, y: y + 0.52, w: rw - 1.1, h: 0.3, fontSize: 12, color: i === 2 ? SOFT : BODY });
    }
    box(s, MX, 5.75, CW, 0.62, LAV);
    T(s, "의무화로 생긴 수요 · 기존 태블릿에 설치하는 제품 · 실제 사람이 확인한 첫 신호, 이제 매장에서 증명하겠습니다", { x: MX + 0.3, y: 5.75, w: CW - 0.6, h: 0.62, fontSize: 14.5, bold: true, valign: "middle" });
    source(s, "사용 계획 초안 · 투자 유치와 유료 계약은 목표 단계 · 제휴사 승인이나 특허 등록을 성과로 전제하지 않습니다");
    s.addNotes("[발표자 B · 약 30초]\n12주 동안 쓸 3천만 원을 요청드립니다. 1천2백만 원은 저희 두 사람 인건비이고, 나머지는 기기와 매장 연동, 그리고 현장 시험에 씁니다. 12주 뒤에는 숫자 세 개로 답하겠습니다. 하루에 줄어든 응대 시간, 손님이 혼자 주문을 마친 비율, 그리고 실제로 돈을 낸 매장 수입니다.\n\n[참고] 연간 운영비 예시의 인건비와 투자금 인건비가 겹치는 기간은 중복 합산하지 않음. 1차 발표의 시드 3억 원·18개월 계획은 첫 12주 검증 단계로 좁힘.");
  }

  // 성장 로드맵 -------------------------------------------------------------
  {
    const s = light("ROADMAP", "12주 검증 다음은 소개와 반복 설치로 200곳까지");
    const p = [["12주", "유료 2곳", "투자 3,000만 원으로 첫 납부 확인"], ["2027 상반기", "5곳", "기존 점주 소개 vs 직접 방문 계약률 비교"], ["2027 하반기", "30곳", "설치 시간·유치 비용 줄이기"], ["2028 상반기", "100곳", "영업 인력은 계약·갱신 실적 보고 결정"], ["손익분기", "약 200곳", "두 요금제 반반 기준 197곳"]];
    const cw = (CW - 1.2) / 5;
    s.addShape(pres.shapes.LINE, { x: MX + 0.3, y: 2.1, w: CW - 0.6, h: 0, line: { color: LINE, width: 2 } });
    p.forEach(([a, b, c], i) => {
      const x = MX + i * (cw + 0.3), hi = i === 4;
      s.addShape(pres.shapes.OVAL, { x: x + 0.1, y: 1.95, w: 0.3, h: 0.3, fill: { color: hi ? GREEN : LIME }, line: { color: WHITE, width: 2 } });
      box(s, x, 2.45, cw, 2.4, hi ? DARK : CARD);
      T(s, a, { x: x + 0.2, y: 2.6, w: cw - 0.4, h: 0.35, fontSize: 13, bold: true, color: hi ? LIME : GREEN });
      T(s, b, { x: x + 0.2, y: 3.0, w: cw - 0.4, h: 0.55, fontSize: 24, bold: true, color: hi ? WHITE : DARK });
      T(s, c, { x: x + 0.2, y: 3.65, w: cw - 0.4, h: 1.1, fontSize: 12.5, color: hi ? SOFT : BODY });
    });
    box(s, MX, 5.1, CW, 1.3, LIMEBG);
    T(s, "그다음 단계 (1차 발표 계획)", { x: MX + 0.3, y: 5.22, w: 6, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    T(s, "시드 3억 원 · 18개월 · 유료 150곳 · 장애 당사자 60명 검증 → 3년 차 유료 1,500곳, ARR 7.2억 원", { x: MX + 0.3, y: 5.58, w: CW - 0.6, h: 0.6, fontSize: 15, bold: true });
    source(s, "docs/pitch-deck/QNA.md Q14 · 1차 발표 투자 포인트(시드 3억 원) · 모두 목표이며 실적이 아닙니다");
    s.addNotes("[발표자 B · 약 40초]\n12주 뒤의 그림입니다. 첫 12주에 두 곳의 첫 납부를 확인하면, 내년 상반기 5곳, 하반기 30곳, 2028년 상반기 100곳을 목표로 합니다. 그동안 기존 사장님이 소개해 준 매장과 직접 찾아간 매장의 계약률을 비교해, 어느 쪽에 힘을 쓸지 정합니다. 손익분기는 약 200곳입니다. 그다음은 1차 발표에서 말씀드린 시드 단계로, 18개월 동안 유료 150곳과 장애 당사자 60명 검증을 목표로 합니다.");
  }
  // 팀 --------------------------------------------------------------------
  {
    const s = light("TEAM", "만드는 사람과 파는 사람이 함께 매장에 들어갑니다");
    const t = [["LuWrench", "발표자 A  ·  제품·기술", ["음성 명령과 화면 전환, 주문 연산 추출", "장바구니 검증과 안전장치", "사용자 테스트 설계와 가상 사용자 점검"]], ["LuStore", "발표자 B  ·  사업·현장", ["장비 호환, 설치, 영업", "요금·손익 모델과 파일럿 제안", "점주 인터뷰와 투자 제안"]]];
    const cw = (CW - 0.3) / 2;
    for (let i = 0; i < 2; i++) {
      const x = MX + i * (cw + 0.3);
      box(s, x, 1.6, cw, 3.1, CARD);
      await iconCircle(s, x + 0.3, 1.85, 0.7, t[i][0], DARK, LIME);
      T(s, t[i][1], { x: x + 1.2, y: 1.95, w: cw - 1.5, h: 0.5, fontSize: 18, bold: true, valign: "middle" });
      s.addText(t[i][2].map((v, k) => ({ text: v, options: { bullet: { indent: 14 }, breakLine: k < 2 } })), { isTextBox: true, x: x + 0.35, y: 2.85, w: cw - 0.7, h: 1.7, fontFace: FONT, fontSize: 15, color: DARK, margin: 0, valign: "top", paraSpaceAfter: 10 });
    }
    const st = [["5주", "11월 5일 시작부터 지금까지"], ["9개 화면", "사이트·키오스크·주방·점주"], ["117개", "자동 테스트"], ["23명", "실제 사용자 시험"]];
    const sw = (CW - 0.9) / 4;
    st.forEach(([a, b], i) => {
      const x = MX + i * (sw + 0.3);
      box(s, x, 4.95, sw, 1.4, i === 3 ? DARK : LIMEBG);
      T(s, a, { x: x + 0.25, y: 5.05, w: sw - 0.5, h: 0.6, fontSize: 26, bold: true, color: i === 3 ? LIME : DARK });
      T(s, b, { x: x + 0.25, y: 5.7, w: sw - 0.5, h: 0.5, fontSize: 12.5, color: i === 3 ? SOFT : BODY });
    });
    source(s, "AI 코딩 도구로 개발 · 외부 npm 없이 Node 내장 기능 + SQLite · 사용자 시험과 점주 인터뷰는 함께 진행");
    s.addNotes("[발표자 B · 약 30초]\n역할은 이렇게 나눴습니다. 제품 쪽은 음성 명령과 화면 전환, 주문 연산 추출과 검증을 맡고, 사업 쪽은 장비, 설치, 영업과 사업 모델을 맡습니다. 사용자 시험과 점주 인터뷰는 함께 나갑니다. 11월 5일에 시작해 5주 만에 화면 9개, 자동 테스트 117개, 실제 사용자 23명까지 왔습니다.\n\n[참고] 팀원 이름·인원은 발표 때 직접 소개(슬라이드엔 역할만).");
  }
  // 18 맺음 ----------------------------------------------------------------
  {
    const s = pres.addSlide(); s.background = { color: DARK };
    T(s, "[·] openkiosk", { x: 0.9, y: 0.65, w: 4, h: 0.45, fontSize: 18, bold: true, color: WHITE });
    T(s, "말로 찾고, 터치로 고르고,\n혼자 주문을 끝냅니다", { x: 0.9, y: 2.0, w: 6.2, h: 1.6, fontSize: 34, bold: true, color: WHITE, lineSpacingMultiple: 1.05 });
    T(s, "누구나 자기에게 편한 방식으로 주문을 마치는 카페를 만들겠습니다", { x: 0.9, y: 3.85, w: 6.0, h: 0.8, fontSize: 15, color: SOFT });
    T(s, "감사합니다", { x: 0.9, y: 4.9, w: 6, h: 0.6, fontSize: 26, bold: true, color: LIME });
    T(s, "github.com/Yoon-Jeong-ho/open-kiosk  ·  3조", { x: 0.9, y: 6.6, w: 6, h: 0.3, fontSize: 11, color: MUTED });
    s.addImage({ path: A("brunch.png"), x: 7.35, y: 1.75, w: 5.4, h: 5.4 * 1080 / 1881 });
    T(s, "“배고픈데요” 뒤 브런치 메뉴로 바뀐 실제 화면", { x: 7.35, y: 4.95, w: 5.4, h: 0.3, fontSize: 10, color: MUTED });
    page++;
    s.addNotes("[발표자 B · 약 12초]\n메뉴를 크게 보고 싶을 때도, 뭘 먹을지 고를 때도 손님이 말하면 화면이 바뀌고, 주문은 손으로 이어 가면 됩니다. 누구나 자기에게 편한 방식으로 주문을 마치는 카페를 만들겠습니다. 감사합니다.\n\n[참고] 이후 부록은 질의응답용입니다.");
  }



  await pres.writeFile({ fileName: OUT });
  console.log("wrote", OUT, "slides", page);
})();