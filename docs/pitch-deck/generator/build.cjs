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

  // 안전장치 (2차에서 더한 것) ---------------------------------------------------
  {
    const s = light("TRUST BY DESIGN  ·  2차에서 더한 것", "2차에서는 손님이 말을 섞고, 묻고, 망설이는 순간을 막았습니다");
    box(s, MX, 1.45, CW, 0.5, "F7F8F2");
    T(s, [{ text: "1차부터 있던 장치  ", options: { bold: true, color: GREEN } }, { text: "메뉴 근거 검증 · 가격은 서버가 계산 · 하나라도 틀리면 전부 거절 · 늦은 음성 결과 차단 · 최종 확정은 손님", options: { color: BODY } }], { x: MX + 0.3, y: 1.45, w: CW - 0.6, h: 0.5, fontSize: 12.5, valign: "middle" });
    const c = [["LuZoomIn", "옵션을 고르다 “글씨가 작아요”", "글자만 140%로 커지고 고르던 온도·수량은 그대로. 주문이 섞인 문장은 화면 요청으로 잘못 처리하지 않음"],
      ["LuCircleCheck", "“이대로 확정해요?”라고 물으면", "질문으로 보고 접수하지 않음. “네, 이대로 주문할게요” 뒤에만 주문 1건 생성"],
      ["LuCoffee", "“배고픈데요”", "브런치 메뉴만 열고 장바구니는 건드리지 않음. 탐색과 주문을 구분"],
      ["LuWallet", "“만 원 안에서 추천해 줘”", "실제 메뉴·품절·예산을 서버가 다시 확인, 모델이 말한 가격은 무시. 하나라도 틀리면 일부만 담기지 않음"],
      ["LuClock", "확정 직전에 가격·품절이 바뀌면", "최종 확정 순간에 다시 검증해 옛 가격으로 접수되지 않음"],
      ["LuHandHelping", "AI 연결이 끊기면", "안내 후 장바구니 그대로 터치로 계속. 도움 요청은 매장 운영 화면으로 전달"]];
    const cw = (CW - 0.6) / 3;
    for (let i = 0; i < 6; i++) {
      const x = MX + (i % 3) * (cw + 0.3), y = 2.15 + Math.floor(i / 3) * 1.85;
      box(s, x, y, cw, 1.68, i === 1 ? DARK : CARD);
      await iconCircle(s, x + 0.22, y + 0.2, 0.52, c[i][0], i === 1 ? LIME : DARK, i === 1 ? DARK : LIME);
      T(s, c[i][1], { x: x + 0.88, y: y + 0.2, w: cw - 1.05, h: 0.52, fontSize: 14.5, bold: true, valign: "middle", color: i === 1 ? WHITE : DARK });
      T(s, c[i][2], { x: x + 0.22, y: y + 0.85, w: cw - 0.44, h: 0.78, fontSize: 12, color: i === 1 ? SOFT : BODY });
    }
    box(s, MX, 5.92, CW, 0.55, LAV);
    T(s, "AI 가상 사용자 점검 두 번 모두 잘못된 최종 확정 0건 · 자동 테스트 50개(11월) → 117개(12월)", { x: MX + 0.3, y: 5.92, w: CW - 0.6, h: 0.55, fontSize: 14.5, bold: true, valign: "middle" });
    source(s, "docs/VALIDATION.md(2026-12-07 주문 중 확대 점검, 자동 검사 목록) · docs/user-test/BLIND_TEST_2026-12-06.md · 실제 매장 소음 환경의 음성 인식률은 아직 측정 전");
    s.addNotes("[발표자 A · 약 45초]\n1차에서 말씀드린 안전장치, 메뉴 검증과 서버 가격 계산, 손님의 최종 확정은 그대로입니다. 2차에서는 실제로 써 보니 생기는 순간들을 막았습니다.\n옵션을 고르다가 “글씨가 작아요”라고 해도 고르던 온도와 수량은 그대로 남습니다. “이대로 확정해요?”처럼 묻는 말은 주문으로 받지 않고, “네, 이대로 주문할게요”라고 해야 접수됩니다. “배고픈데요”는 메뉴만 보여 주고 장바구니는 건드리지 않습니다. 예산 추천은 서버가 품절과 금액을 다시 확인하고, 확정 직전에 가격이 바뀌면 다시 검사합니다. AI가 끊겨도 장바구니를 그대로 두고 터치로 이어 갑니다.\n그 결과 가상 사용자 점검 두 번 모두 잘못 확정된 주문은 없었고, 자동 테스트는 50개에서 117개로 늘었습니다.\n\n[참고] 해외 사례: Taco Bell AI 드라이브스루 물 18,000잔 장난 주문 후 재검토(2026-07), McDonald’s–IBM 자동 주문 테스트 종료(2024-06). ‘늦은 음성 결과 차단’은 지금 제품의 동작이고, 22·23쪽 특허 안은 이를 버리지 않고 합치는 확장(미구현).");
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
    const s = light("SERVICE UPGRADE  ·  2", "직원에게 따로 말하지 않아도, 요청 사항이 주방까지 갑니다");
    const steps = [["LuMic", "손님이 말하기", "“아이스 두 잔, 하나는 얼음 반만”"], ["LuShoppingCart", "그 잔에만 붙음", "차갑게 2잔 중 1잔 · 조리 요청 ‘얼음 반만’"], ["LuChefHat", "주방 주문표에 표시", "조리 요청  얼음 반만"]];
    const cw = 3.7, gap = (CW - 3 * cw) / 2;
    for (let i = 0; i < 3; i++) {
      const x = MX + i * (cw + gap);
      box(s, x, 1.6, cw, 1.55, i === 2 ? DARK : CARD);
      await iconCircle(s, x + 0.25, 1.85, 0.6, steps[i][0], i === 2 ? LIME : DARK, i === 2 ? DARK : LIME);
      T(s, steps[i][1], { x: x + 1.05, y: 1.85, w: cw - 1.2, h: 0.35, fontSize: 13, bold: true, color: i === 2 ? LIME : GREEN });
      T(s, steps[i][2], { x: x + 1.05, y: 2.2, w: cw - 1.2, h: 0.8, fontSize: 13.5, bold: true, color: i === 2 ? WHITE : DARK });
      if (i < 2) s.addImage({ data: await icon("LuArrowRight", GREEN), x: x + cw + gap / 2 - 0.17, y: 2.2, w: 0.34, h: 0.34 });
    }
    const iw = 7.0, ih = iw * 484 / 1738;
    s.addImage({ path: A("v7_5.png"), x: MX, y: 3.45, w: iw, h: ih });
    T(s, "주방 화면 실제 캡처 · 온도별로 한 잔씩, 요청이 있으면 그 잔 아래 ‘조리 요청’ 줄이 붙습니다", { x: MX, y: 3.5 + ih, w: iw, h: 0.5, fontSize: 10.5, color: MUTED });
    const rx = MX + iw + 0.3, rw = CW - iw - 0.3;
    box(s, rx, 3.45, rw, 2.35, CARD);
    T(s, "이런 말이 조리 요청이 됩니다", { x: rx + 0.25, y: 3.58, w: rw - 0.5, h: 0.35, fontSize: 14, bold: true, color: GREEN });
    const chips = ["얼음 반만", "덜 달게", "조금 덜 뜨겁게", "소스 따로"];
    chips.forEach((c, i) => {
      const x = rx + 0.25 + (i % 2) * ((rw - 0.6) / 2 + 0.1), y = 4.02 + Math.floor(i / 2) * 0.55;
      box(s, x, y, (rw - 0.6) / 2, 0.45, WHITE);
      T(s, "“" + c + "”", { x, y, w: (rw - 0.6) / 2, h: 0.45, fontSize: 13, bold: true, align: "center", valign: "middle" });
    });
    T(s, "시럽처럼 등록된 옵션은 옵션으로 담고, 나머지만 요청으로 남깁니다.", { x: rx + 0.25, y: 5.1, w: rw - 0.5, h: 0.65, fontSize: 11.5, color: BODY });
    box(s, MX, 6.0, CW, 0.52, LAV);
    T(s, "카운터에서 다시 설명할 필요 없이, 손님의 말이 그대로 주방 주문표에 남습니다", { x: MX + 0.3, y: 6.0, w: CW - 0.6, h: 0.52, fontSize: 15, bold: true, valign: "middle" });
    source(s, "구현: src/ai.mjs(note 연산), src/cart.mjs, 점주·주방 주문 카드 · 자동 테스트로 확인, 실제 매장 시험 전 · 결제는 쓰던 카드 단말기 그대로(POS 자동 전송은 별도 승인 필요)");
    s.addNotes("[발표자 A · 약 35초]\n말로 주문이 되니까, 요청 사항도 직원에게 따로 말할 필요가 없어졌습니다. “아이스 두 잔, 하나는 얼음 반만”이라고 하면 두 잔 중 한 잔에만 ‘얼음 반만’이 붙고, 주방 주문표에도 그 잔 아래 조리 요청으로 뜹니다. 덜 달게, 조금 덜 뜨겁게, 소스 따로 같은 말도 같은 방식입니다. 시럽처럼 메뉴에 있는 옵션은 옵션으로 담고, 메뉴에 없는 요청만 메모로 남깁니다. 카운터에서 다시 설명하는 시간이 줄어듭니다.\n\n[참고] 결제는 쓰던 카드 단말기로 받고, 카운터는 번호와 금액만 확인. 조리 요청은 직원에게 전달할 내용이며 조리를 보장하지 않는다고 손님에게 안내(src/ai.mjs). 화면에서도 잔별로 ‘조리 요청’ 버튼으로 입력 가능.");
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
      ["LuSearch", "화면을 보기 어려운 손님", "설계 흐름 · 당사자 검증 전", ["“메뉴 읽어줘” / “내 주문 읽어줘”", "선택한 언어로 안내 음성", "“다시 말해 줘”", "놓친 안내를 다시 들려줌 · 확인 화면도 소리로 읽고 별도 확인 발화"]]];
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
    s.addNotes("[발표자 A · 약 40초]\n다른 손님들도 보겠습니다. 외국인이 영어로 “Two iced americanos”라고 말하면 화면이 영어로 바뀌고, 이어서 “One latte”라고 하면 “Hot or iced?”라고 되물은 뒤 라테를 더합니다. 배고프다고 하면 장바구니는 그대로 두고 브런치 메뉴를 보여 주고, “만 원 안에서 커피랑 브런치”라고 하면 서버가 품절과 예산을 다시 확인한 조합만 추천합니다. 이 두 흐름은 실제 API로 확인했습니다. 화면을 보기 어려운 손님은 “메뉴 읽어 줘”, “내 주문 읽어 줘”로 듣고, 놓치면 “다시 말해 줘”라고 하면 됩니다. 이 기능은 구현했지만, 시각장애 당사자 검증은 아직입니다. 이제 직접 보여 드리겠습니다.");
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
    const k = [["혼자 주문 완료율", "타인의 조작 없이 의도한 품목·옵션·수량을 확인한 과제 ÷ 시작한 과제", "목표 70%"], ["주문까지 걸린 시간", "과업 카드를 다 읽은 순간부터 최종 확인까지, 나이대별로 따로 봄", "T1 60초 이내"], ["잘못된 최종 확정", "의도와 다른 내용으로 확정된 건수", "목표 0건"], ["도움 요청 사유", "요청 자체를 실패로 보지 않고 이유를 기록해 개선", "관찰"]];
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
    T(s, "녹화·녹음 없음 · 사용성 설문(SUS) 함께 수집", { x: rx, y: 5.6, w: rw, h: 0.5, fontSize: 12, color: BODY });
    source(s, "지표 정의: docs/USER_TEST_PLAN.md 5절(시간은 T1 중앙값 기준) · 과업과 진행: docs/USER_TEST_PLAN.md · 장애 상황을 흉내 낸 시험은 당사자 시험을 대체하지 않습니다");
    s.addNotes("[발표자 A · 약 45초]\n사용자 테스트는 무엇을 잴지부터 정했습니다. 가장 중요한 지표는 손님이 직원 도움 없이 주문을 끝냈는가입니다. 여기에 주문까지 몇 초가 걸렸는지를 나이대별로 따로 보고, 잘못된 주문이 확정됐는지를 봅니다. 따뜻한 아메리카노 한 잔이면 60초 안에 끝나는 게 목표입니다. 도움 요청은 실패로 세지 않고 왜 도움을 청했는지 기록합니다.\n과업은 여섯 개입니다. 터치로 한 잔 주문, 말로 두 잔 주문, 그중 한 잔만 따뜻하게 고치기, 글씨를 키워 주문하기, 재료 물어보기, 그리고 주문 후 어디서 결제하는지 말하기입니다. 녹화와 녹음은 하지 않았습니다.");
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
    s.addNotes("[발표자 A · 약 45초]\n사람에게 보이기 전에 AI로 먼저 점검했습니다. 코드와 문서를 볼 수 없는 AI 에이전트 다섯에게 각자 다른 사람의 조건을 줬습니다. 노안이 있는 68세, 고대비와 200% 확대를 쓰는 저시력자, 키보드와 스크린리더만 쓰는 전맹, 한글을 못 읽는 관광객, 그리고 카페 아르바이트생입니다. 이들은 화면만 보고 주문해야 합니다.\n첫 회차에 치명적인 문제 네 개가 나왔습니다. 확대하면 메뉴가 한 줄로 눌리고, 담기 버튼이 화면 밖으로 나가고, 영어 전환을 60초 동안 못 찾았습니다. 주문 버튼을 아래에 고정하고 한 잔만 바꾸는 버튼을 따로 만드는 등 열두 건을 고친 뒤 새 에이전트로 다시 돌렸더니 주문 과업은 모두 혼자 끝냈고, 영어 전환은 8초가 됐습니다. 물론 실제 사람 시험은 아닙니다.");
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
    T(s, [{ text: "다음 시험 합격선  ", options: { color: SOFT } }, { text: "혼자 주문 완료 70%  ·  한 잔 주문 60초 이내  ·  잘못 확정 0건", options: { color: LIME, bold: true } }], { x: MX + 0.3, y: 5.9, w: CW - 0.6, h: 0.55, fontSize: 15, valign: "middle" });
    source(s, "docs/user-test/RESULTS_2026-12-07.md · docs/USER_TEST_PLAN.md · 가상 사용자 점검의 남은 과제(BLIND_TEST_2026-12-06.md)");
    s.addNotes("[발표자 A · 약 45초]\n이번 시험의 한계도 분명히 말씀드리겠습니다. 어르신은 세 분뿐이었고, 터치와 음성 중 무엇을 먼저 했는지 기록하지 않아서 두 번째라 익숙해졌을 가능성을 배제하지 못합니다. 매장 소음도 재지 않았습니다.\n그래서 다음 시험은 세 매장에서 120명으로 넓히고, 절반은 터치부터, 절반은 음성부터 하게 하겠습니다. 처음 보는 메뉴와 한 잔 수정 과업을 넣고, 외장 마이크로 인식률도 재겠습니다. 합격선은 혼자 주문 완료 70%, 한 잔 주문 60초 이내, 잘못 확정 0건입니다. 영어 화면의 재료 표기처럼 아직 못 고친 것도 그 전에 고치겠습니다. 여기서부터는 이 제품을 누구에게, 어떻게 팔지 말씀드리겠습니다.\n\n> 발표자 B에게 넘깁니다.");
  }
  // 10 구간 03 --------------------------------------------------------------
  divider("03", "창업 전략 · BM", "누구에게, 얼마에 팔고, 몇 곳이면 남는가", "[발표자 B · 약 3초]\n세 번째, 창업 전략과 비즈니스 모델입니다.");

  // 시장 규모 -------------------------------------------------------------
  {
    const s = light("MARKET SIZE", "첫 목표는 보조 SW로 의무에 대응할 수 있는 소규모 매장입니다");
    const m = [["TAM", "연 4,919억 원", "전국 키오스크 836,616대 × 월 49,000원 × 12", "키오스크 1대마다 접근성 레이어가 필요하다는 가정", CARD, 12.13],
      ["SAM", "연 388억 원", "보조 SW로 의무 대응이 가능한 소규모 사업장 약 66,000곳 × 월 49,000원 × 12", "2025.11 시행령 개정 대상 추정(보도)", LIMEBG, 10.0],
      ["SOM", "ARR 약 10억 원 (3년 차)", "유료 매장 1,500곳(SAM의 2.3%) × 평균 월 55,800원 × 12", "개인 카페 중심, 수도권 파일럿 → 파트너 채널", DARK, 7.8]];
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
    source(s, "1차 발표의 시장 추정 · 공식 국내 키오스크 시장 규모(원화)를 찾지 못해 설치 대수로 추정 · 월 55,800원은 통계 비율(Essential 83%·Plus 17%) 평균 · 1차 발표는 월 2.9만 원 기준 TAM 2,911억, SOM 7.2억 · 출처: 과기정통부 2025 키오스크 정보접근성 현황조사, 헤럴드경제 2025-11-10");
    s.addNotes("[발표자 B · 약 40초]\n시장부터 보겠습니다. 전국 키오스크 83만 7천 대 모두에 월 4만 9천 원짜리 음성 주문 레이어를 붙인다고 하면 연 4,900억 원입니다. 저희가 먼저 노리는 건 그중 보조 소프트웨어로 의무에 대응할 수 있는 소규모 매장 약 6만 6천 곳, 연 388억 원입니다. 3년 차에 그중 1,500곳, 2.3%를 유료 고객으로 만들면 연 반복 매출 약 10억 원입니다. 평균 단가는 손익분기와 같은 통계 비율로 잡았습니다. 그럼 그 첫 고객은 누구일까요?\n\n[참고] 836,616 × 49,000 × 12 = 4,919억. 66,000 × 49,000 × 12 = 388억. 평균 단가 0.83×49,000 + 0.17×89,000 = 55,800원. 1,500 × 55,800 × 12 = 10.04억. 1차 발표는 월 2.9만 원 기준.");
  }
  // 11 첫 고객 --------------------------------------------------------------
  {
    const s = light("TARGET CUSTOMER", "손님을 도우러 음료를 내려놓는 사장님이 첫 고객입니다", "혼자 주문 받고 직접 만드는 개인 카페·음식점에 4주 무료 체험을 제안합니다");
    const cols = [
      ["LuStore", "누구에게", "개인 카페·음식점", ["사장님이 주문도 받고 음료도 만듦", "이미 쓰는 태블릿에 설치", "카드 단말기는 그대로"]],
      ["LuTimer", "무엇을 줄이나", "주문을 돕는 시간", ["메뉴 찾기·주문을 도운 시간", "결제 확인과 POS 재입력 시간", "앱 기록 + 도입 전 POS 기록으로 확인"]],
      ["LuChartColumn", "시장 규모 (참고)", "93,551곳", ["전국 커피음료점 (국세청, 2026.4)", "프랜차이즈 포함, 전부가 고객은 아님", "손익분기 약 131곳, 약 0.14%"]],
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
    s.addNotes("[발표자 B · 약 30초]\n저희가 먼저 만나려는 분은 주문도 받고 커피도 직접 내리는 개인 카페 사장님입니다. 이미 쓰는 태블릿에 설치하고, 카드 단말기는 그대로 씁니다. 저희가 줄이려는 건 사장님이 손님을 도우러 일을 멈추는 시간입니다. 키오스크로 손님이 혼자 끝낸 주문과 도움 요청을 앱이 세고, 매장의 POS 기록과 맞춰 하루에 몇 분이 줄었는지 보여 드리겠습니다. 그럼 이미 있는 제품들과는 무엇이 다를까요?\n\n[참고] 전국 커피음료점 93,551곳은 시장 범위를 보여 주는 참고치. 모든 사업장이 구매한다는 가정 아님. 첫 고객상은 인터뷰 전 가설.");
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
    const s = light("TECH MOAT  ·  특허 1", "선행 특허는 ‘한 주문을 여럿이 동시에 고치는 순간’을 비워 뒀습니다", "손님의 말, 손님의 손, 직원의 손이 같은 주문을 고칩니다. 지금은 이때 하나를 버리거나 처음부터 다시 묻습니다");
    const cols = ["", "KR 10-2923919\n아이컴시스", "US 11,355,120\nConverseNow", "US 2022/0277282\nConverseNow", "US 9,123,341\nBosch", "WO 2019/161009\nJetson", "Open Kiosk"];
    const rows = [
      ["음성으로 주문 변경, 확인 질문", "있음", "있음", "있음", "있음", "있음", "있음"],
      ["직원이 AI 주문을 뒤에서 고침", "없음", "없음", "있음", "없음", "없음", "확장"],
      ["늦게 온 음성 결과를 버리지 않고 새 주문에 합침", "없음", "없음", "없음", "일부", "없음", "빈틈 1"],
      ["대답을 기다리는 사이 바뀐 잔만 다시 묻기", "없음", "없음", "없음", "없음", "없음", "빈틈 2"],
      ["직원이 고친 잔만 손님 언어·음성으로 확인", "없음", "없음", "없음", "없음", "없음", "빈틈 3"],
      ["잔이 쪼개지고 합쳐져도 유지되는 잔 번호", "없음", "없음", "없음", "없음", "없음", "기반"],
    ];
    const head = cols.map((t, i) => ({ text: t, options: { bold: true, fontSize: 10.5, color: i === 6 ? DARK : WHITE, fill: { color: i === 6 ? LIME : DARK }, align: i ? "center" : "left" } }));
    const body = rows.map((r, ri) => r.map((t, i) => {
      const gap = ri >= 2, OK = 6;
      let color = DARK, fill = ri % 2 ? "F7F8F2" : WHITE;
      if (i >= 1 && i < OK && t === "없음") { color = gap ? WARN : MUTED; }
      if (i >= 1 && i < OK && t !== "없음") color = BODY;
      if (i === OK) { fill = gap ? LIMEBG : CARD; color = gap ? GREEN : DARK; }
      if (i === 0 && ri >= 2) { fill = "FBF3EE"; }
      return { text: t, options: { color, fill: { color: fill }, bold: i === 0 || i === OK, fontSize: i === 0 ? 12.5 : 12.5, align: i ? "center" : "left" } };
    }));
    s.addTable([head, ...body], { x: MX, y: 1.9, w: CW, colW: [3.83, 1.42, 1.42, 1.42, 1.42, 1.42, 1.3], rowH: [0.62, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], fontFace: FONT, border: { type: "solid", color: LINE, pt: 0.75 }, valign: "middle", margin: [0.03, 0.08, 0.03, 0.12] });
    const cw = (CW - 0.3) / 2;
    box(s, MX, 5.6, cw, 0.85, CARD);
    T(s, [{ text: "흔한 방식 A  ", options: { bold: true, color: WARN } }, { text: "늦게 온 음성 결과는 버림(지금 Open Kiosk도 409 거절) → 손님이 같은 말을 다시 함", options: { color: DARK } }], { x: MX + 0.25, y: 5.6, w: cw - 0.5, h: 0.85, fontSize: 13, valign: "middle" });
    box(s, MX + cw + 0.3, 5.6, cw, 0.85, CARD);
    T(s, [{ text: "흔한 방식 B  ", options: { bold: true, color: WARN } }, { text: "직원이 화면을 넘겨받아 고침 → 손님은 무엇이 바뀌었는지 모르고 확정", options: { color: DARK } }], { x: MX + cw + 0.55, y: 5.6, w: cw - 0.5, h: 0.85, fontSize: 13, valign: "middle" });
    source(s, "Google Patents·Justia 원문 1차 검토(KIPRIS·전문 검색 대체 아님) · ‘없음’은 찾지 못했다는 뜻 · Bosch는 동시 입력의 시간 동기화만 · US 2022/0277282는 직원 수정 후 대화를 이어 가지만 바뀐 잔만 확인하지 않음 · 등록 가능성 판단 아님");
    s.addNotes("[발표자 B · 약 40초]\n그럼 기술로는 무엇이 다를까요. 선행 특허 다섯 건을 청구항까지 읽어 봤습니다. 음성으로 주문을 바꾸고 확인 질문을 하는 것, 직원이 AI 주문을 뒤에서 고치는 것까지는 이미 있습니다. 그런데 저희 키오스크에서는 손님의 말, 손님의 손, 직원의 손이 한 주문을 동시에 고칩니다. AI가 알아듣는 사이 손님이 화면을 누르고, 도움을 청하면 직원이 카운터에서 고칩니다. 이 순간을 다룬 특허는 찾지 못했습니다. 지금 방식은 늦게 온 음성 결과를 버려서 손님이 같은 말을 다시 하게 하거나, 직원이 화면을 넘겨받아 손님이 무엇이 바뀌었는지 모른 채 확정합니다.");
  }
  // 특허 2: 빈틈에 넣는 것 ---------------------------------------------------
  {
    const s = light("TECH MOAT  ·  특허 2", "누가 언제 바꾸든 잔 번호로 합치고, 영향받은 잔만 손님에게 묻습니다");
    T(s, "예: 아이스 아메리카노 두 잔을 담은 어르신 손님", { x: MX, y: 1.45, w: 7.4, h: 0.35, fontSize: 14, bold: true, color: GREEN });
    const sc = [
      ["LuMic", "손님 · 말", "“두 잔 다 시럽 넣어 줘요”", "AI가 알아듣는 동안 ‘말한 순간의 잔 1·2’를 기억"],
      ["LuPointer", "손님 · 화면", "그 사이 2번 잔을 ‘따뜻하게’", "줄이 쪼개져도 잔 번호는 그대로"],
      ["LuCircleCheck", "키오스크", "1번 잔엔 시럽, 2번만 다시 질문", "늦게 온 음성 결과를 버리지 않음 (빈틈 1·2)"],
      ["LuHandHelping", "직원 · 카운터 화면", "도움 요청을 받고 2번 잔에 ‘덜 뜨겁게’", "손님 화면을 넘겨받지 않고 그 잔만 고침"],
      ["LuMessageSquare", "키오스크", "“직원이 2번 잔을 덜 뜨겁게 바꿨어요. 괜찮으세요?”", "바뀐 잔만 손님 언어·음성으로 확인 (빈틈 3)"],
    ];
    for (let i = 0; i < sc.length; i++) {
      const y = 1.88 + i * 0.86, hi = i === 2 || i === 4;
      box(s, MX, y, 7.4, 0.76, hi ? DARK : CARD);
      await iconCircle(s, MX + 0.18, y + 0.13, 0.5, sc[i][0], hi ? LIME : DARK, hi ? DARK : LIME);
      T(s, sc[i][1], { x: MX + 0.85, y: y + 0.07, w: 3.2, h: 0.26, fontSize: 10.5, bold: true, color: hi ? LIME : GREEN });
      T(s, sc[i][2], { x: MX + 0.85, y: y + 0.32, w: 3.75, h: 0.4, fontSize: 13, bold: true, color: hi ? WHITE : DARK });
      T(s, sc[i][3], { x: MX + 4.7, y: y + 0.06, w: 2.55, h: 0.64, fontSize: 11.5, color: hi ? SOFT : BODY, valign: "middle" });
    }
    const rx = MX + 7.7, rw = CW - 7.7;
    box(s, rx, 1.45, rw, 4.55, LIMEBG);
    T(s, "핵심 청구 (하나의 발명으로 묶음)", { x: rx + 0.25, y: 1.57, w: rw - 0.5, h: 0.3, fontSize: 12.5, bold: true, color: GREEN });
    const core = [["기반 · 잔마다 고정 번호", "쪼개지고 합쳐져도 유지, 모든 입력이 같은 번호를 씀"], ["빈틈 1 · 입력마다 기준 시점 기록", "늦게 온 음성 결과는 버리지 않고, 그 뒤 바뀐 잔만 빼고 적용"], ["빈틈 2 · 질문 대기 중 바뀐 잔만 재질문", "안 바뀐 잔에는 받은 대답 그대로"], ["빈틈 3 · 변경의 주인 표시", "직원이 고친 잔만 골라 손님의 언어·읽어주기로 확인받음"]];
    core.forEach(([a, b], i) => {
      const y = 1.98 + i * 0.98;
      T(s, a, { x: rx + 0.25, y, w: rw - 0.5, h: 0.34, fontSize: 13.5, bold: true });
      T(s, b, { x: rx + 0.25, y: y + 0.35, w: rw - 0.5, h: 0.55, fontSize: 11.5, color: BODY });
    });
    box(s, MX, 6.15, CW, 0.4, DARK);
    T(s, [{ text: "지금 근거  ", options: { color: SOFT } }, { text: "빈틈 2 모의 상황 12개: 다시 묻기 10회 → 7회, 엉뚱한 잔 0건", options: { color: LIME, bold: true } }, { text: "   ·   빈틈 1·3은 시제품으로 측정 예정", options: { color: WHITE } }], { x: MX + 0.25, y: 6.15, w: CW - 0.5, h: 0.4, fontSize: 12.5, valign: "middle" });
    source(s, "실험 단계 · 제품 미적용 · 직원 수정·늦은 음성 병합은 이번에 확장한 범위로 명세서 초안(청구항 14개)에 아직 반영 전 · 등록 가능성 판단 아님");
    s.addNotes("[발표자 B · 약 45초]\n어르신이 아이스 아메리카노 두 잔을 담고 “두 잔 다 시럽 넣어 줘요”라고 말합니다. AI가 알아듣는 1~2초 사이에 손님이 화면에서 두 번째 잔을 따뜻하게 바꿉니다. 지금 키오스크들은 이 음성 결과를 버리거나 엉뚱한 잔에 넣습니다. 저희는 말한 순간의 잔 번호를 기억해서, 바뀌지 않은 첫 잔에는 시럽을 넣고 두 번째 잔만 다시 묻습니다.\n손님이 도움을 요청하면 직원은 카운터 화면에서 그 잔만 고칩니다. 키오스크는 직원이 바꾼 잔만 골라 손님의 언어로, 필요하면 소리로 확인받습니다. 손님 말, 손님 손, 직원 손이 한 주문을 동시에 고쳐도 아무것도 버리지 않고, 바뀐 잔만 묻는 것. 이게 저희가 넣을 빈틈입니다.\n\n[참고] ‘1~2초’는 예시 표현이며 측정값 아님. 선행: US 2022/0277282(ConverseNow)는 직원이 AI 주문을 뒤에서 고치고 대화를 이어 가지만, 바뀐 잔만 손님에게 확인하거나 잔 번호를 유지하지 않음(1차 검토).");
  }
  // 13 요금 1: 요금제 비교 ----------------------------------------------------
  {
    const s = light("PRICING  ·  1", "두 요금제: 손님 주문 화면만 쓸지, 주방·운영까지 쓸지", "가격은 부가세 포함, 매장 1곳 기준입니다");
    const Y = "●", N = "—";
    table(s, [["", "Essential  월 49,000원", "Plus  월 89,000원"],
      ["손님 주문: 음성·터치·키보드, 4개 언어", Y, Y],
      ["접근성: 글자·사진 확대, 고대비, 읽어주기", Y, Y],
      ["메뉴·가격 서버 검증, 손님 최종 확정", Y, Y],
      ["포함 음성 주문 (월)", "300건 · 900턴", "1,500건 · 4,500턴"],
      ["주문 접수·주방 화면, 말로 한 조리 요청 전달", N, Y],
      ["가격·품절 바로 바꾸기", N, Y],
      ["손님 ‘도움 요청’ 알림", N, Y],
      ["점주 보고서 (주문·추천 결과)", N, Y]],
      { boldFirstCol: false, t: { x: MX, y: 1.75, w: 8.4, colW: [4.2, 2.1, 2.1], rowH: [0.55, 0.47, 0.47, 0.47, 0.47, 0.47, 0.47, 0.47, 0.47], fontSize: 13 } });
    const rx = MX + 8.7, rw = CW - 8.7;
    box(s, rx, 1.75, rw, 2.0, CARD);
    T(s, "Essential이 맞는 매장", { x: rx + 0.25, y: 1.88, w: rw - 0.5, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    T(s, "사장님 혼자 카운터에서 받고 바로 만드는 작은 매장. 손님이 화면 앞에서 막히는 것만 줄이면 됩니다", { x: rx + 0.25, y: 2.22, w: rw - 0.5, h: 1.4, fontSize: 13 });
    box(s, rx, 3.9, rw, 2.0, DARK);
    T(s, "Plus가 맞는 매장", { x: rx + 0.25, y: 4.03, w: rw - 0.5, h: 0.3, fontSize: 13, bold: true, color: LIME });
    T(s, "카운터와 주방이 나뉜 매장. 주문·요청 사항이 주방으로 바로 가고, 품절과 도움 요청을 한 화면에서 봅니다", { x: rx + 0.25, y: 4.37, w: rw - 0.5, h: 1.4, fontSize: 13, color: WHITE });
    box(s, MX, 6.05, CW, 0.47, LAV);
    T(s, "턴 = 손님이 한 번 말하면 알아듣고 답하는 한 번의 처리. 주문 1건은 평균 3턴으로 잡았습니다", { x: MX + 0.3, y: 6.05, w: CW - 0.6, h: 0.47, fontSize: 13.5, bold: true, valign: "middle" });
    source(s, "docs/BUSINESS_MODEL.md 5절(포함 기능, 월 300건·1,500건 설계) · 주문 1건 = 받아쓰기 3회 + 해석 3회 + 안내 음성 2회 가정");
    s.addNotes("[발표자 B · 약 40초]\n요금제는 두 가지입니다. 에센셜 월 4만 9천 원은 손님 주문 화면입니다. 음성과 터치, 4개 언어, 글자 확대와 읽어주기, 서버 검증까지 들어 있고 한 달 음성 주문 300건이 포함됩니다. 사장님 혼자 카운터에서 받는 작은 매장에 맞습니다.\n플러스 월 8만 9천 원은 여기에 매장 운영을 더합니다. 주문이 주방 화면으로 바로 가고, 손님이 말로 한 요청 사항도 함께 갑니다. 품절을 바로 바꾸고, 도움 요청 알림과 점주 보고서를 받습니다. 음성 주문은 1,500건까지 포함입니다.\n여기서 턴은 손님이 한 번 말하면 알아듣고 답하는 한 번의 처리이고, 주문 하나에 보통 세 턴으로 잡았습니다.");
  }
  // 13 요금 2: 포함량을 넘으면 --------------------------------------------------
  {
    const s = light("PRICING  ·  2", "포함량을 넘어도 손님은 계속 말로 주문하고, 초과분은 1턴 20원입니다", "초과 요금은 제안(가설)이며 파일럿의 실제 사용량으로 다시 정합니다");
    const cw = (CW - 0.3) / 2;
    box(s, MX, 1.85, cw, 2.55, DARK);
    T(s, "기본  ·  음성 계속", { x: MX + 0.3, y: 2.0, w: cw - 0.6, h: 0.3, fontSize: 13, bold: true, color: LIME });
    T(s, [{ text: "1턴 20원", options: { fontSize: 34, bold: true } }, { text: "  (주문 1건 약 60원)", options: { fontSize: 15 } }], { x: MX + 0.3, y: 2.4, w: cw - 0.6, h: 0.75, color: WHITE, valign: "middle" });
    T(s, "다음 달 구독료와 함께 청구. 80%에서 점주에게 미리 알림. 두 달 연속 넘으면 Plus 전환을 안내", { x: MX + 0.3, y: 3.3, w: cw - 0.6, h: 0.9, fontSize: 13.5, color: SOFT });
    box(s, MX + cw + 0.3, 1.85, cw, 2.55, CARD);
    T(s, "점주 선택  ·  상한 두기", { x: MX + cw + 0.6, y: 2.0, w: cw - 0.6, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    T(s, "점주가 켤 때만", { x: MX + cw + 0.6, y: 2.4, w: cw - 0.6, h: 0.75, fontSize: 34, bold: true, valign: "middle" });
    T(s, "추가 요금 0원 대신 그달 남은 기간은 터치 주문. 손님 화면에는 비용 안내를 띄우지 않습니다", { x: MX + cw + 0.6, y: 3.3, w: cw - 0.6, h: 0.9, fontSize: 13.5, color: BODY });
    T(s, "20원은 이렇게 나왔습니다", { x: MX, y: 4.6, w: 6, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    const k = [["8.7원", "1턴 원가 (보수적)", "주문 1건 26.1원 ÷ 3턴"], ["17.6원", "1턴 실수령", "20원 − 부가세 − 카드 수수료 3%"], ["약 50%", "1턴당 남는 비율", "원가가 두 배가 돼도 손해 없음"]];
    const kw = (CW - 0.6) / 3;
    k.forEach(([a, b, c], i) => {
      const x = MX + i * (kw + 0.3);
      box(s, x, 4.95, kw, 1.5, i === 2 ? LIMEBG : "F7F8F2");
      T(s, a, { x: x + 0.25, y: 5.05, w: kw - 0.5, h: 0.55, fontSize: 24, bold: true, color: i === 2 ? GREEN : DARK });
      T(s, b, { x: x + 0.25, y: 5.6, w: kw - 0.5, h: 0.3, fontSize: 13, bold: true });
      T(s, c, { x: x + 0.25, y: 5.92, w: kw - 0.5, h: 0.45, fontSize: 12, color: BODY });
    });
    source(s, "원가: docs/BUSINESS_MODEL.md 6절 보수적 시나리오((3×$0.002 + 3×$0.002 + 2×$0.003) × 1,450원) · 기본 시나리오(주문 10.5원)면 1턴 3.5원 · 점주 선택 상한은 기존 ai_spend 한도로 구현");
    s.addNotes("[발표자 B · 약 40초]\n포함량을 넘으면 어떻게 하느냐. 기본은 손님이 계속 말로 주문하는 겁니다. 매장 비용 사정 때문에 손님 경험이 바뀌면 안 되니까요. 넘은 만큼은 한 턴에 20원, 주문 하나로 치면 약 60원을 다음 달에 함께 청구하고, 80%를 쓰면 사장님께 미리 알려 드립니다. 두 달 연속 넘으면 플러스로 옮기시라고 안내합니다. 추가 비용이 정말 싫은 사장님만 직접 상한을 켜실 수 있습니다.\n20원은 원가에서 나왔습니다. 보수적으로 잡은 한 턴 원가가 8.7원이고, 20원에서 부가세와 카드 수수료를 빼면 17.6원이 남습니다. 원가가 두 배가 돼도 손해는 보지 않습니다.\n\n[참고] 17.6 = 20/1.1 − 0.6. (17.6 − 8.7)/17.6 ≈ 51%. 원가 2배 17.4원 < 17.6원. 초과 요금은 BUSINESS_MODEL.md에 없던 새 제안이므로 ‘가설’로 말할 것.");
  }
  // 13 요금 3: 가격을 정한 이유 -------------------------------------------------
  {
    const s = light("PRICING  ·  3", "말로 주문받는 키오스크는 월 21만 원, 저희는 4만 9천 원부터입니다");
    const cw = (CW - 0.6) / 3;
    const col = [["LuShieldCheck", "1. 원가", "음성 처리비를 빼고 남는 비율", [["Essential 4.9만 원", "기여이익률 65%"], ["Plus 8.9만 원", "기여이익률 75%"]], "음성 원가가 2.5배가 돼도 Essential 54%, Plus 64%가 남습니다"],
      ["LuStore", "2. 비슷한 제품 가격", "같은 일을 하는 제품과 비교", [["Square AI 키오스크 (미국) · 말로 주문 ●", "월 약 21.5만 원 + 기기 290만"], ["배리어프리 키오스크 · 말로 주문 ○", "구매 평균 약 500만 원"], ["테이블오더 · 말로 주문 ○", "대당 월 1.5–2.4만 원"]], "Plus는 Square 월 요금의 절반 이하이고, 새 기기를 사지 않아도 됩니다"],
      ["LuClock", "3. 사장님 시간", "1분 = 200원으로 환산", [["Essential", "하루 약 10분"], ["Plus", "하루 약 18분"]], "한 달 25일 영업, 시간당 12,000원 기준. 손님 응대 시간이 하루 18분 줄면 Plus 값"]];
    for (let i = 0; i < 3; i++) {
      const [ic, t, st, rows, note] = col[i], x = MX + i * (cw + 0.3), hi = i === 1;
      box(s, x, 1.6, cw, 4.25, hi ? DARK : CARD);
      await iconCircle(s, x + 0.25, 1.8, 0.58, ic, hi ? LIME : DARK, hi ? DARK : LIME);
      T(s, t, { x: x + 1.0, y: 1.8, w: cw - 1.2, h: 0.32, fontSize: 16, bold: true, color: hi ? WHITE : DARK });
      T(s, st, { x: x + 1.0, y: 2.12, w: cw - 1.2, h: 0.3, fontSize: 12, color: hi ? LIME : GREEN, bold: true });
      rows.forEach(([a, b], k) => {
        const y = 2.65 + k * 0.72;
        box(s, x + 0.2, y, cw - 0.4, 0.62, hi ? "34402F" : WHITE);
        T(s, a, { x: x + 0.35, y: y + 0.04, w: cw - 0.7, h: 0.25, fontSize: 11, color: hi ? SOFT : BODY });
        T(s, b, { x: x + 0.35, y: y + 0.27, w: cw - 0.7, h: 0.32, fontSize: 13.5, bold: true, color: hi ? WHITE : DARK });
      });
      T(s, note, { x: x + 0.25, y: 4.85, w: cw - 0.5, h: 0.9, fontSize: 12, color: hi ? SOFT : BODY });
    }
    box(s, MX, 5.98, CW, 0.52, LAV);
    T(s, "말로 주문받는 제품 중 가장 싸고, 쓰던 태블릿에 설치합니다. 주력은 기여이익률 75%인 Plus", { x: MX + 0.3, y: 5.98, w: CW - 0.6, h: 0.52, fontSize: 14.5, bold: true, valign: "middle" });
    source(s, "원가: docs/BUSINESS_MODEL.md 6절 · Square Kiosk $1,999 + $99/대 + Square Plus $49(2026-10-14 출시, 1달러 1,450원) · 배리어프리 평균 구매가: 중기부(세계일보 2025-02-18)·데일리안 2026-09-30 · 테이블오더: 1차 발표 조사(판매점 가격, 공식가 아님) · 12,000원은 비교용 시간 가치(법정 임금 아님) · 지불 의향은 점주 인터뷰로 확인 전");
    s.addNotes("[발표자 B · 약 45초]\n가격은 같은 일을 하는 제품과 비교해 정했습니다. 말로 주문을 받는 키오스크는 미국 Square가 월 21만 원이 넘고, 기기값 290만 원이 따로 듭니다. 배리어프리 키오스크는 한 대에 평균 500만 원이지만 말로 주문은 못 받고, 테이블오더도 말로 주문은 안 됩니다. 저희는 쓰던 태블릿에 깔고 에센셜 4만 9천 원, 플러스 8만 9천 원입니다.\n원가를 빼도 에센셜은 65%, 플러스는 75%가 남고, 음성 원가가 두 배 반이 돼도 절반 넘게 남습니다. 사장님 시간으로 치면 플러스는 하루 18분 값입니다. 그래서 플러스를 주력으로 팝니다.\n\n[참고] 토스 접근성 모드는 토스 단말에 추가 요금 없이 제공되지만 음성은 이어폰 안내뿐이고 말로 주문은 안 됨(토스플레이스 2026-01-26). 국내 AI 음성 키오스크(아임유 등)는 전용 기기, 가격 비공개(견적). Square 월 요금 = ($99 + $49) × 1,450원 ≈ 21.5만 원.");
  }

  // 도입 방식 --------------------------------------------------------------
  {
    const s = light("HOW TO START", "저희는 소프트웨어와 태블릿까지만, 나머지는 매장이 고릅니다", "장비를 팔아 남기지 않고, 구독료로만 법니다");
    const cw = (CW - 0.6) / 3;
    const c = [["LuTablet", "보유 태블릿", "가장 흔한 시작", "주소 하나 열고 6자리 코드로 매장에 연결. 설치 방문 없음", "추가 비용 0원", DARK],
      ["LuShoppingCart", "태블릿만 필요하면", "저희가 대신 구매·설정", "권장 사양 태블릿을 실구매가 그대로 받고, 앱 연결까지 마쳐서 보냄", "장비 마진 0원", CARD],
      ["LuWrench", "매장이 고르는 것", "거치대 · 마이크 · 전원", "권장 목록만 드리고 매장이 직접 고르거나 이미 있는 걸 씀. 시끄러운 매장은 외장 마이크 권장", "매장 선택", CARD]];
    for (let i = 0; i < 3; i++) {
      const [ic, t, st, d, tag, bg] = c[i], x = MX + i * (cw + 0.3), dk = bg === DARK;
      box(s, x, 1.85, cw, 2.75, bg);
      await iconCircle(s, x + 0.25, 2.05, 0.58, ic, dk ? LIME : DARK, dk ? DARK : LIME);
      T(s, t, { x: x + 1.0, y: 2.05, w: cw - 1.2, h: 0.32, fontSize: 16, bold: true, color: dk ? WHITE : DARK });
      T(s, st, { x: x + 1.0, y: 2.37, w: cw - 1.2, h: 0.3, fontSize: 12, bold: true, color: dk ? LIME : GREEN });
      T(s, d, { x: x + 0.25, y: 2.9, w: cw - 0.5, h: 1.0, fontSize: 13, color: dk ? SOFT : BODY });
      box(s, x + 0.25, 3.98, 1.9, 0.42, dk ? LIME : WHITE, { rectRadius: 0.21 });
      T(s, tag, { x: x + 0.25, y: 3.98, w: 1.9, h: 0.42, fontSize: 12.5, bold: true, align: "center", valign: "middle" });
    }
    table(s, [["첫해 비용 (보유 태블릿 기준)", "Essential", "Plus"], ["구독료 12개월", "588,000원", "1,068,000원"]], { t: { x: MX, y: 4.85, w: 7.6, colW: [3.6, 2.0, 2.0], rowH: [0.45, 0.45], fontSize: 13.5 } });
    box(s, MX + 7.9, 4.85, CW - 7.9, 0.9, LIMEBG);
    T(s, "카드 단말기와 계산대도 그대로 씁니다", { x: MX + 8.15, y: 4.85, w: CW - 8.4, h: 0.9, fontSize: 14, bold: true, valign: "middle" });
    box(s, MX, 5.95, CW, 0.52, LAV);
    T(s, "장비 재고·설치 인력이 없어서, 두 사람이 더 많은 매장을 맡을 수 있습니다", { x: MX + 0.3, y: 5.95, w: CW - 0.6, h: 0.52, fontSize: 14.5, bold: true, valign: "middle" });
    source(s, "부가세 포함 · 태블릿 실구매가는 견적 확보 전 · 기존 748,000원 장비·설치 키트(태블릿·거치대·외장 마이크·전원·설치)는 폐지 · 손익분기 계산은 원래 장비 이익을 빼고 계산해 변화 없음");
    s.addNotes("[발표자 B · 약 30초]\n도입은 단순하게 했습니다. 매장에 태블릿이 있으면 주소를 열고 여섯 자리 코드로 연결하면 끝입니다. 태블릿이 없으면 권장 사양 태블릿을 저희가 실구매가 그대로 사서 설정까지 마쳐 보내 드립니다. 거치대, 마이크, 전원은 권장 목록만 드리고 매장이 고르시게 합니다. 장비로 돈을 남기지 않고 구독료로만 법니다. 덕분에 저희는 재고도, 설치 인력도 필요 없어서 두 사람이 더 많은 매장을 맡을 수 있습니다.\n\n[참고] 이전 안: 장비·설치 키트 748,000원(세트당 약 7.8만 원 남음), 월납·선납안 → 폐지. 손익분기(통계 비율 약 131곳)는 장비 이익을 빼고 계산해 영향 없음.");
  }
  // 음성 수요 --------------------------------------------------------------
  {
    const s = light("VOICE DEMAND", "카페 주문 100건 중 약 15건이 음성으로 들어온다고 봤습니다", "연령별 거래 비중 × 키오스크 선호율 × 음성 선택률 25%(팀 가정)");
    table(s, [["카페 주문 100건", "주문 구성", "키오스크 선호율", "키오스크 예상", "음성 사용 예상"], ["20~50대", "89.4건", "약 63%", "56.4건", "14.1건"], ["60대 이상", "10.6건", "38%", "4.0건", "1.0건"], ["전체", "100건", "약 60%", "60.4건", "15.1건"]], { boldLast: true, t: { x: MX, y: 1.95, w: 8.3, colW: [2.1, 1.55, 1.55, 1.55, 1.55], rowH: 0.62, fontSize: 14 } });
    const rx = MX + 8.6, rw = CW - 8.6;
    box(s, rx, 1.95, rw, 2.48, DARK);
    T(s, "15건 / 100건", { x: rx + 0.25, y: 2.1, w: rw - 0.5, h: 0.6, fontSize: 28, bold: true, color: LIME });
    T(s, "음성 선택률을 10~40%로 바꾸면 약 6~24건", { x: rx + 0.25, y: 2.75, w: rw - 0.5, h: 0.6, fontSize: 13, color: WHITE });
    T(s, "Plus 매장 월 600건 = 하루 주문 약 160건 매장", { x: rx + 0.25, y: 3.6, w: rw - 0.5, h: 0.6, fontSize: 12, color: SOFT });
    box(s, MX, 4.75, CW, 1.2, CARD);
    T(s, "이 비율이면 매장 크기에 따라 맞는 요금제가 정해집니다 (25일 영업)", { x: MX + 0.3, y: 4.85, w: CW - 0.6, h: 0.32, fontSize: 13.5, bold: true, color: GREEN });
    [["하루 주문 50건", "월 음성 약 190건", "Essential 300건 안"], ["하루 주문 80건", "월 음성 약 300건", "Essential 포함량 끝"], ["하루 주문 160건", "월 음성 약 600건", "Plus (1,500건 안)"], ["하루 주문 400건", "월 음성 약 1,500건", "Plus 포함량 끝"]].forEach(([a, b, c], i) => {
      const cw2 = (CW - 0.6 - 0.45) / 4, x = MX + 0.3 + i * (cw2 + 0.15);
      box(s, x, 5.22, cw2, 0.65, i >= 2 ? LIMEBG : WHITE);
      T(s, a + " → " + b, { x: x + 0.12, y: 5.24, w: cw2 - 0.24, h: 0.32, fontSize: 11.5, bold: true });
      T(s, c, { x: x + 0.12, y: 5.54, w: cw2 - 0.24, h: 0.28, fontSize: 11, color: GREEN, bold: true });
    });
    source(s, "서울시 2025년 4분기 골목상권 추정매출(커피·음료 20대 이상 14,693,190건) · 한국소비자원 2022 키오스크 조사 · 음성 선택률 25%·단가는 팀 가정 · 월 600건엔 매장당 AI 한도 상향 필요");
    s.addNotes("[발표자 B · 약 25초]\n음성 처리비를 잡으려면 손님이 얼마나 말로 주문할지 알아야 합니다. 서울시 자료에서 카페 거래 100건 중 60대 이상은 약 11건입니다. 연령대별 키오스크 선호율에 음성 선택률 25%를 곱하면 100건 중 약 15건입니다. 이 비율을 매장 크기에 대 보면, 하루 80건 이하 매장은 에센셜 300건 안에 들어오고, 하루 160건 매장은 한 달 음성 주문이 약 600건이라 플러스가 맞습니다.\n\n[참고] 하루 주문 × 25일 × 15% = 월 음성 주문. 50건 → 188건, 80건 → 300건, 160건 → 600건, 400건 → 1,500건.");
  }
  // 14 수익과 손익분기 ------------------------------------------------------------
  {
    const s = light("UNIT ECONOMICS", "Plus 한 곳에서 월 6만 1천 원이 남고, 통계로 따진 손익분기는 약 131곳");
    box(s, MX, 1.6, 6.9, 4.85, "F7F8F2");
    T(s, "Plus 매장 한 곳의 한 달 (추정)", { x: MX + 0.3, y: 1.78, w: 6, h: 0.35, fontSize: 14, bold: true });
    const items = [["구독 매출 (부가세 제외)", 80909, GREEN], ["결제 수수료", -2670, WARN], ["음성 처리비 (월 600건)", -6300, WARN], ["서버와 고객 지원", -11000, WARN], ["월 기여이익", 60939, DARK]];
    const scale = 3.0 / 80909;
    items.forEach(([l, v, c], i) => {
      const y = 2.35 + i * 0.78, last = i === items.length - 1;
      T(s, l, { x: MX + 0.3, y, w: 2.5, h: 0.5, fontSize: 13.5, bold: last, valign: "middle", color: last ? DARK : BODY });
      const bw = Math.max(Math.abs(v) * scale, 0.06);
      s.addShape(pres.shapes.RECTANGLE, { x: MX + 2.85, y: y + 0.08, w: bw, h: 0.34, fill: { color: c }, line: { color: c, width: 0 } });
      T(s, (v < 0 ? "−" : "") + Math.abs(v).toLocaleString("en-US") + "원", { x: MX + 2.95 + bw, y, w: 1.6, h: 0.5, fontSize: 13.5, bold: true, valign: "middle", color: c });
    });
    const rx = MX + 7.2, rw = CW - 7.2;
    const st = [["약 131곳", "손익분기 매장 수", "카페 83%가 종사자 1~4명(통계청) → Essential 83% · Plus 17%로 계산 · 연 운영비 5,400만 원", DARK, LIME, WHITE],
      ["20만 원", "매장 한 곳 유치비", "방문 영업 3회 + 설치 1회 · 회수 Plus 약 3.3개월, Essential 약 6.9개월", CARD, DARK, BODY],
      ["약 0.14%", "131곳이 전국 커피음료점에서 차지하는 비율", "필요한 매장 수가 시장에 비해 작습니다", CARD, DARK, BODY]];
    st.forEach(([a, b, c, bg, fg, sc], i) => {
      const y = 1.6 + i * 1.65;
      box(s, rx, y, rw, 1.5, bg);
      T(s, a, { x: rx + 0.3, y: y + 0.15, w: 2.3, h: 0.6, fontSize: 28, bold: true, color: fg, valign: "middle" });
      T(s, b, { x: rx + 2.6, y: y + 0.2, w: rw - 2.8, h: 0.5, fontSize: 14, bold: true, color: bg === DARK ? WHITE : DARK, valign: "middle" });
      T(s, c, { x: rx + 0.3, y: y + 0.82, w: rw - 0.6, h: 0.6, fontSize: 12, color: sc });
    });
    source(s, "통계청 2022 전국사업체조사: 커피전문점 100,729곳 중 종사자 1~4인 약 84,000곳(뉴데일리 2024-06-30) · 연 기여이익 Essential 347,100원·Plus 731,268원, 5,400만 원 ÷ (0.83×347,100 + 0.17×731,268) = 130.9 · 음성 주문 월 600건, 건당 10.5원 · 실측 전 · 영업비·세금 제외 · 근거 docs/BUSINESS_MODEL.md");
    s.addNotes("[발표자 B · 약 35초]\n플러스 8만 9천 원에서 부가세를 빼면 약 8만 1천 원입니다. 여기서 결제 수수료, 음성 처리비, 서버와 고객 지원 비용을 빼면 매장 한 곳에서 한 달에 약 6만 1천 원이 남습니다.\n저희 두 사람 급여와 관리비를 합치면 1년에 5천4백만 원이 듭니다. 손익분기는 어느 요금제가 많이 팔리느냐에 달려 있어서 통계로 따졌습니다. 통계청 자료로 전국 카페 10만 곳 중 83%가 종사자 1~4명인 작은 매장입니다. 이 매장들은 에센셜, 5명 이상 매장은 플러스를 고른다고 보면 손익분기는 약 131곳입니다. 전국 커피음료점의 0.14% 정도입니다. 2~4명 매장 중 주문과 제조를 나눈 곳이 플러스를 고르면 이 숫자는 내려갑니다. 새 매장 한 곳을 데려오는 데는 20만 원 정도 드는데, 플러스는 넉 달, 에센셜도 일곱 달 안에 돌려받습니다.\n\n[참고] 월 기여이익 Essential 28,925원·Plus 60,939원, 통계 비율 평균 34,368원(연 412,413원) → 54,000,000 ÷ 412,413 ≈ 131곳. 평균 회수 약 5.8개월. Plus 비율이 30%면 약 117곳. 음성 원가가 2.5배(26.1원)여도 Plus는 51,579원 남음. 이전 요금(2.9만·5.9만)이면 295곳.");
  }

  // 이탈률과 LTV -----------------------------------------------------------
  {
    const s = light("CHURN · LTV", "월 3% 이탈이면, 평균 매장 한 곳이 약 115만 원을 남깁니다");
    box(s, MX, 1.6, 4.6, 4.85, CARD);
    T(s, "월 이탈률 3%로 잡은 근거", { x: MX + 0.3, y: 1.78, w: 4, h: 0.35, fontSize: 14, bold: true });
    const cb = [["1.3%", "카페 폐업만으로 생기는 이탈", "서울 커피·음료업 폐업률 분기 4.0% (2025년 1분기)"], ["2.5–5%", "소상공인 대상 SaaS의 ‘좋은’ 월 이탈", "SaaS 월 이탈 벤치마크(Lenny’s Newsletter)"], ["3%", "폐업 1.3% + 해지 약 1.7%", "파일럿부터 실제 해지를 기록해 바꿈"]];
    cb.forEach(([a, b, c], i) => {
      const y = 2.3 + i * 1.35;
      T(s, a, { x: MX + 0.3, y, w: 1.5, h: 0.5, fontSize: 24, bold: true, color: i === 2 ? GREEN : DARK, valign: "middle" });
      T(s, b, { x: MX + 1.85, y: y + 0.02, w: 2.6, h: 0.5, fontSize: 13, bold: true, valign: "middle" });
      T(s, c, { x: MX + 0.3, y: y + 0.58, w: 4.0, h: 0.5, fontSize: 11.5, color: BODY });
    });
    const rx = MX + 4.9, rw = CW - 4.9, cw4 = (rw - 1.9) / 4;
    T(s, "요금제별 LTV  (월 기여이익 ÷ 월 이탈률, 유치비 20만 원)", { x: rx, y: 1.6, w: rw, h: 0.35, fontSize: 13, bold: true, color: GREEN });
    table(s, [["", "월 기여이익", "LTV", "LTV/CAC", "회수"], ["Essential 4.9만", "28,925원", "약 96만 원", "4.8배", "6.9개월"], ["Plus 8.9만", "60,939원", "약 203만 원", "10.2배", "3.3개월"], ["평균 (83 : 17)", "34,368원", "약 115만 원", "5.7배", "5.8개월"]], { boldLast: true, boldFirstCol: true, t: { x: rx, y: 2.05, w: rw, colW: [1.9, cw4, cw4, cw4, cw4], rowH: 0.55, fontSize: 13 } });
    const sc = [["이탈 2%면", "LTV 약 172만 원 · 8.6배"], ["이탈 5%면", "LTV 약 69만 원 · 3.4배"]];
    const hw = (rw - 0.3) / 2;
    sc.forEach(([a, b], i) => {
      const x = rx + i * (hw + 0.3);
      box(s, x, 4.45, hw, 0.9, "F7F8F2");
      T(s, a, { x: x + 0.25, y: 4.55, w: hw - 0.5, h: 0.3, fontSize: 12, bold: true, color: GREEN });
      T(s, b, { x: x + 0.25, y: 4.88, w: hw - 0.5, h: 0.35, fontSize: 15, bold: true });
    });
    box(s, rx, 5.55, rw, 0.9, DARK);
    T(s, "이탈이 5%로 올라도 3배를 넘습니다. 소개 중심으로 유치비가 7.5만 원이 되면 평균 15.3배(가정)", { x: rx + 0.3, y: 5.55, w: rw - 0.6, h: 0.9, fontSize: 14, bold: true, color: WHITE, valign: "middle" });
    source(s, "폐업률: 서울시 상권분석서비스(데일리안 2025-06-13) · 벤치마크: Lenny’s Newsletter 2022-02-08(B2B SMB 월 2.5~5% ‘좋음’) · 기여이익: docs/BUSINESS_MODEL.md 6절, 새 요금 · LTV = 월 기여이익 ÷ 월 이탈률 · 모두 추정");
    s.addNotes("[발표자 B · 약 45초]\n한 매장이 얼마나 오래 남는지도 봤습니다. 카페는 문을 닫는 것만으로도 이탈이 생깁니다. 서울 커피·음료업 폐업률이 분기 4%라서, 한 달에 1.3%는 폐업으로 빠집니다. 소상공인 대상 SaaS는 월 이탈 2.5에서 5%를 좋은 편으로 봅니다. 그래서 폐업에 해지를 더해 월 3%로 잡았습니다.\n그러면 평균 매장 한 곳이 남기는 돈은 약 115만 원이고, 유치비 20만 원의 5.7배입니다. 이탈이 5%로 올라도 3배가 넘습니다. 소개 중심으로 유치비를 낮추면 이 비율은 더 올라갑니다.\n\n[참고] Essential 28,925 ÷ 0.03 = 964,182원, Plus 60,939 ÷ 0.03 = 2,031,303원, 평균 34,368 ÷ 0.03 = 1,145,592원. 흔히 보는 기준 LTV/CAC 3배. 7.5만 원은 소개 5만·광고 10만 절반씩 가정.");
  }
  // 점주 인터뷰 ------------------------------------------------------------
  {
    const s = light("CUSTOMER VALIDATION", "점주에게 이 네 가지를 묻고, 답에 따라 가설을 바꿉니다", "개인 카페 3~5곳 · 60분 · 2인 1조 · 제품은 40분 동안 보여 주지 않습니다 · 아직 정식 인터뷰 전");
    const q = [["문제", "“지난주 주문을 어려워한 손님, 가장 최근 한 번을 그대로 얘기해 주세요. 몇 분 걸렸어요?”", "하루 몇 번 × 한 번에 몇 분", "사례·횟수가 안 나오면 이 매장은 문제가 작음 → 다른 고객층"],
      ["결정", "“가장 최근에 들인 장비는 누가 알아보고, 누가 정하고, 어떻게 냈어요?”", "결정자 · 돈의 출처", "본사·학교·지원금이 정하면 영업 대상을 바꿈"],
      ["가격", "“얼마면 비싸지만 고민해 볼 만해요? 얼마면 절대 안 해요?” (우리 가격은 말하기 전)", "점주가 말한 네 가격", "과반이 4만 9천 원보다 낮게 말하면 요금 재설계"],
      ["사용", "점주가 직접 “따뜻한 아메리카노 두 잔 → 그중 하나만 차갑게” 주문", "막힌 곳 · 처음 한 말", "점주가 막히면 손님도 막힘 → 화면부터 고침"]];
    table(s, [["", "실제로 묻는 말", "받아 올 숫자", "이렇게 나오면"], ...q], { align: "left", headAlign: "left", boldFirstCol: true, t: { x: MX, y: 1.75, w: 9.0, colW: [0.8, 4.0, 1.8, 2.4], rowH: [0.45, 0.92, 0.92, 0.92, 0.92], fontSize: 12 } });
    const rx = MX + 9.3, rw = CW - 9.3;
    box(s, rx, 1.75, rw, 4.1, DARK);
    T(s, "끝에 받는 약속", { x: rx + 0.25, y: 1.9, w: rw - 0.5, h: 0.3, fontSize: 13, bold: true, color: LIME });
    const lad = [["가장 강함", "다른 사장님 소개"], ["", "파일럿 시작 날짜를 그 자리에서 정함"], ["", "사전 신청서에 이름 적기 (결제 없음)"], ["세지 않음", "“좋네요”"]];
    lad.forEach(([a, b], i) => {
      const y = 2.35 + i * 0.85;
      T(s, a, { x: rx + 0.25, y, w: rw - 0.5, h: 0.25, fontSize: 10.5, color: i === 3 ? WARN : LIME, bold: true });
      T(s, b, { x: rx + 0.25, y: y + 0.26, w: rw - 0.5, h: 0.5, fontSize: 13.5, bold: true, color: i === 3 ? SOFT : WHITE });
    });
    box(s, MX, 6.02, CW, 0.5, LAV);
    T(s, "인터뷰 첫 질문 하나로 주문 받는 사람과 만드는 사람이 따로인지 확인해, Essential·Plus 비율도 함께 셉니다", { x: MX + 0.3, y: 6.02, w: CW - 0.6, h: 0.5, fontSize: 13.5, bold: true, valign: "middle" });
    source(s, "docs/pilot/OWNER_INTERVIEW.md 5·11·26·21·30~32번 질문 · 가격 질문은 Van Westendorp 방식 · 표본이 작아 ‘과반’은 방향을 보는 용도");
    s.addNotes("[발표자 B · 약 45초]\n아직 정식 점주 인터뷰는 하지 못했습니다. 대신 무엇을 묻고, 답에 따라 무엇을 바꿀지 정해 두었습니다. 첫째, 의견이 아니라 지난주 가장 최근 한 번을 묻습니다. 몇 분 걸렸는지가 나와야 문제가 있는 매장입니다. 둘째, 최근에 들인 장비를 누가 정하고 어떻게 냈는지 묻습니다. 셋째, 저희 가격을 말하기 전에 사장님이 생각하는 가격을 받습니다. 넷째, 사장님이 직접 한 잔만 바꾸는 주문을 해 보게 합니다.\n마지막에는 약속을 받습니다. 소개, 시작 날짜, 사전 신청만 세고, “좋네요”는 세지 않습니다.");
  }
  // 15 구간 04 --------------------------------------------------------------
  divider("04", "서비스 런치 · 투자 제안", "12주 안에 돈을 내는 첫 매장 두 곳", "[발표자 B · 약 3초]\n마지막으로 서비스 런치와 투자 제안입니다.");

  // 파일럿 4주 -------------------------------------------------------------
  {
    const s = light("PILOT DESIGN", "첫 매장 4주: 매장에 이미 있는 판매 기록과 비교합니다", "파일럿 기간 비용 0원 · 기존 계산·POS 흐름은 그대로");
    const w = [["0주", "준비", "점주 인터뷰, 메뉴·옵션 등록, 소음·마이크·와이파이 확인. 지난 4주 POS 판매 기록 받기"], ["1–3주", "운영", "카운터 옆 태블릿. 손님은 기존 주문과 키오스크 중 선택. 도움 요청·음성 사용은 앱이 자동 기록"], ["비교", "같은 요일·시간대", "도입 전 4주 POS 기록 vs 운영 3주: 주문 수, 피크 시간 처리량, 취소·다시 만든 잔"], ["4주", "정리", "결과 공유, 점주·직원 인터뷰, 계속 쓸지와 지불 의향 확인"]];
    const cw = (CW - 0.9) / 4;
    w.forEach(([a, b, c], i) => {
      const x = MX + i * (cw + 0.3), hi = i === 2;
      box(s, x, 1.9, cw, 2.3, hi ? DARK : CARD);
      T(s, a, { x: x + 0.25, y: 2.05, w: cw - 0.5, h: 0.4, fontSize: 20, bold: true, color: hi ? LIME : GREEN });
      T(s, b, { x: x + 0.25, y: 2.48, w: cw - 0.5, h: 0.35, fontSize: 15, bold: true, color: hi ? WHITE : DARK });
      T(s, c, { x: x + 0.25, y: 2.9, w: cw - 0.5, h: 1.25, fontSize: 12.5, color: hi ? SOFT : BODY });
    });
    T(s, "매장이 안심할 장치", { x: MX, y: 4.4, w: 6, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    const g = ["‘직원에게 도움 요청’ 버튼 상시 표시", "AI가 끊겨도 화면 터치 주문 유지", "매장별 하루 AI 요청 한도로 비용 폭주 방지", "손님 음성 원본은 저장 안 함"];
    const gw = (CW - 0.9) / 4;
    g.forEach((t, i) => {
      const x = MX + i * (gw + 0.3);
      box(s, x, 4.75, gw, 0.85, LIMEBG);
      T(s, t, { x: x + 0.2, y: 4.75, w: gw - 0.4, h: 0.85, fontSize: 13, bold: true, valign: "middle" });
    });
    box(s, MX, 5.8, CW, 0.62, LAV);
    T(s, "따로 관찰 주간을 두지 않아 한 주 빨리 시작하고, 숫자는 점주가 이미 믿는 POS 기록으로 봅니다", { x: MX + 0.3, y: 5.8, w: CW - 0.6, h: 0.62, fontSize: 15, bold: true, valign: "middle" });
    source(s, "docs/pilot/PILOT_PROPOSAL.md를 수정 · POS 기록 사용은 점주 동의 후, 매장 단위 합계만 · 직원 도움 시간처럼 POS에 없는 값은 앱의 도움 요청 기록과 짧은 현장 확인으로 보완");
    s.addNotes("[발표자 B · 약 45초]\n첫 매장에서는 4주를 이렇게 씁니다. 0주에 메뉴를 등록하고, 소음과 마이크, 와이파이를 확인하고, 지난 4주 POS 판매 기록을 받습니다. 1주부터 3주까지 카운터 옆에 태블릿을 두고 손님이 기존 방식과 키오스크 중 고르게 합니다. 그리고 같은 요일, 같은 시간대의 POS 기록과 비교합니다. 주문 수, 바쁜 시간의 처리량, 취소하거나 다시 만든 잔이 어떻게 바뀌었는지 봅니다. 도움 요청과 음성 사용은 앱이 자동으로 셉니다.\n따로 관찰 주간을 두지 않으니 한 주 빨리 시작할 수 있고, 숫자는 사장님이 이미 믿는 POS 기록으로 봅니다.\n\n[참고] 줄어든 응대 시간 = 키오스크로 혼자 끝낸 주문 수(앱 기록) × 카운터 주문 1건 평균 시간(0주 설치 날 카운터 주문 10건을 재서 잡음). 관찰 주간은 두지 않음.");
  }
  // 16 런치 계획 -------------------------------------------------------------
  {
    const s = light("LAUNCH PLAN", "12주 안에 돈을 내는 첫 매장 두 곳을 만듭니다", "매장 신청부터 키오스크, 주방 접수, 점주 화면까지 체험판에서 동작합니다");
    const ph = [["1~4주", "카페 1곳", ["직접 방문해 설치·소음 확인", "도입 전 POS 판매 기록과 같은 시간대 비교"]], ["5~8주", "총 3곳", ["개인 음식점까지 확대, 주문 600건 관찰", "별도로 120명 사용자 시험"]], ["9~12주", "유료 2곳", ["절약한 시간과 견적을 점주에게 제시", "첫 구독료 납부와 계속 사용 확인"]]];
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
    T(s, "매장마다 확인할 특이사항", { x: MX + 0.3, y: 5.13, w: 4, h: 0.3, fontSize: 13, bold: true, color: GREEN });
    const todo = ["소음: 그라인더·음악", "마이크 위치·외장 필요", "와이파이·콘센트"];
    todo.forEach((t, i) => {
      const x = MX + 0.3 + i * 2.45;
      box(s, x, 5.55, 2.3, 0.6, WHITE, { rectRadius: 0.3 });
      T(s, t, { x, y: 5.55, w: 2.3, h: 0.6, fontSize: 13, bold: true, align: "center", valign: "middle" });
    });
    const iw = CW - 8.05, ih = iw * 1720 / 2880;
    s.addImage({ path: A("ops.png"), x: MX + 8.05, y: 5.0, w: iw, h: Math.min(ih, 1.45), sizing: { type: "cover", w: iw, h: 1.45 } });
    T(s, "점주 운영 화면 (체험판)", { x: MX + 8.05, y: 6.47, w: iw, h: 0.25, fontSize: 10, color: MUTED });
    s.addNotes("[발표자 B · 약 30초]\n지금 체험판에서는 매장 신청부터 키오스크, 주방 접수, 점주 화면까지 동작합니다. 첫 4주는 카페 한 곳에 직접 찾아가 설치하고, 매장의 POS 판매 기록과 같은 시간대를 비교합니다. 다음 4주에는 음식점까지 세 곳으로 넓히고 120명 사용자 시험을 합니다. 마지막 4주에는 절약한 시간과 견적을 보여 드리고, 실제로 첫 구독료를 내는지 확인합니다. 매장마다 소음, 마이크 위치, 와이파이 같은 특이사항은 설치 때 확인합니다.\n\n[참고] 12주는 설치 기간이 아니라 영업과 검증 기간. 현재 실운영 매장과 납부 실적은 없음. 로컬 체험 경로 /pilot, /kiosk, /kitchen, /dashboard.");
  }

  // 고객 확보 퍼널 ----------------------------------------------------------
  {
    const s = light("CUSTOMER FUNNEL", "한 달에 유료 14곳을 더하려면, 방문만으로는 부족합니다", "2027 하반기 30곳 → 2028 상반기 100곳: 월 12곳 증가 + 이탈 대체 2곳");
    const st = [["접촉 (방문·소개·광고)", "월 약 170곳", ""], ["점주 인터뷰", "월 약 84곳", "접촉의 50% (가정)"], ["4주 무료 체험", "월 약 21곳", "인터뷰의 25% (목표)"], ["유료 전환", "월 14곳", "체험의 67% (목표)"]];
    const maxW = 7.2;
    st.forEach(([a, b, c], i) => {
      const w = maxW * (1 - i * 0.15), x = MX + (maxW - w) / 2, y = 1.95 + i * 1.12, last = i === 3;
      box(s, x, y, w, 0.9, last ? DARK : (i === 0 ? CARD : LIMEBG));
      T(s, c ? a + "  ·  " + c : a, { x: x + 0.2, y: y + 0.08, w: w - 0.4, h: 0.32, fontSize: 12, bold: true, align: "center", color: last ? LIME : (i === 1 ? WARN : GREEN) });
      T(s, b, { x: x + 0.2, y: y + 0.4, w: w - 0.4, h: 0.42, fontSize: 20, bold: true, align: "center", color: last ? WHITE : DARK });
    });
    const rx = MX + 7.8, rw = CW - 7.8;
    box(s, rx, 1.95, rw, 4.25, DARK);
    T(s, "두 사람이 한 달에 170곳을 찾아갈 수는 없습니다", { x: rx + 0.3, y: 2.1, w: rw - 0.6, h: 0.8, fontSize: 16, bold: true, color: WHITE });
    s.addText(["12주 동안 단계별 전환율을 실제로 잽니다", "기존 점주 소개 vs 직접 방문 계약률을 비교합니다", "소개한 점주에게 한 달 무료, 설치는 원격으로", "광고는 소개가 모자랄 때 보조로 씁니다"].map((v, k) => ({ text: v, options: { bullet: { indent: 14 }, breakLine: k < 3 } })), { isTextBox: true, x: rx + 0.3, y: 3.0, w: rw - 0.6, h: 2.2, fontFace: FONT, fontSize: 13, color: SOFT, margin: 0, valign: "top", paraSpaceAfter: 8 });
    T(s, "유치비 목표 7.5만 원 (가정)", { x: rx + 0.3, y: 5.55, w: rw - 0.6, h: 0.4, fontSize: 14, bold: true, color: LIME });
    source(s, "월 14곳: 로드맵 목표에서 역산(월 이탈 3%) · 인터뷰 → 체험 25%(인터뷰 3~5곳 → 파일럿 1곳), 체험 → 유료 67%(3곳 중 2곳)는 12주 목표 · 접촉 → 인터뷰 50%는 근거 없는 가정 · 12주 뒤 실측으로 바꿉니다");
    s.addNotes("[발표자 B · 약 45초]\n그럼 매장을 어떻게 늘리느냐. 로드맵대로 2028년 상반기 100곳에 가려면 한 달에 유료 14곳을 더해야 합니다. 12주 목표의 전환율로 거꾸로 계산하면, 체험 21곳, 인터뷰 84곳, 접촉 170곳이 필요합니다. 두 사람이 한 달에 170곳을 찾아갈 수는 없습니다.\n그래서 첫 12주 동안 단계별 전환율을 실제로 재고, 기존 사장님 소개와 직접 방문 중 어느 쪽이 계약이 잘 되는지 비교합니다. 소개해 준 사장님께는 한 달을 무료로 드리고, 설치는 원격으로 합니다. 광고는 보조입니다.\n\n[참고] 접촉 → 인터뷰 50%는 근거 없는 가정이라 슬라이드에 ‘가정’으로 표시. 유치비 7.5만 원 = 소개 5만(한 달 무료 + 원격 설정 1시간)·광고 10만 절반씩, 가정.");
  }
  // 출시 준비 현황 -----------------------------------------------------------
  {
    const s = light("LAUNCH READINESS", "매장에 들어갈 준비: 된 것과 남은 것");
    const done = ["매장 신청 페이지와 체험 계정 (/pilot)", "매장 계정과 기기 연결(6자리 코드)", "주문 → 카운터 결제 확인 → 주방 접수", "매장별 AI 비용 한도와 서버 상태 확인", "발표용 시연 매장(9주치 가상 주문)", "자동 테스트 117개 통과"];
    box(s, MX, 1.6, 4.3, 4.85, CARD);
    T(s, "된 것", { x: MX + 0.3, y: 1.78, w: 3.7, h: 0.4, fontSize: 18, bold: true, color: GREEN });
    done.forEach((v, k) => {
      const y = 2.35 + k * 0.66;
      box(s, MX + 0.2, y, 3.9, 0.56, WHITE);
      T(s, v, { x: MX + 0.35, y, w: 3.65, h: 0.56, fontSize: 12.5, valign: "middle" });
    });
    const rx = MX + 4.6, rw = CW - 4.6;
    T(s, "남은 것: 언제까지, 어떻게", { x: rx, y: 1.68, w: rw, h: 0.4, fontSize: 18, bold: true, color: WARN });
    table(s, [["남은 일", "언제까지", "어떻게"], ["매장에서 열리는 주소", "첫 설치 전", "지금은 팀 서버. 매장 와이파이에서 열리는 주소로 연결"], ["영어 화면 재료 번역", "첫 설치 전", "메뉴 등록 때 영어 재료·원산지도 함께 입력"], ["백업 자동 실행·장애 알림", "첫 설치 전", "백업 스크립트는 있음 → 매일 자동 실행과 알림만 연결"], ["구독료 정기 결제", "9주차 유료 전환 전", "파일럿은 0원, 전환 때 카드 정기 결제 연결"], ["POS 자동 연동", "3곳 이후", "제휴 승인이 필요해 그 전엔 직원이 POS에 다시 입력"]], { align: "left", headAlign: "left", boldFirstCol: true, t: { x: rx, y: 2.2, w: rw, colW: [2.3, 1.7, rw - 4.0], rowH: [0.45, 0.72, 0.72, 0.72, 0.72, 0.72], fontSize: 12 } });
    source(s, "docs/LAUNCH_CHECKLIST.md · docs/DEPLOYMENT_PLAN.md · docs/PAYMENT_POS.md · 현재 실운영 매장과 납부 실적은 없습니다");
    s.addNotes("[발표자 B · 약 40초]\n지금 어디까지 준비됐는지 보여 드리겠습니다. 매장 신청, 매장 계정, 기기 연결, 주문부터 주방 접수까지, 그리고 매장별 AI 비용 한도는 만들어 두었습니다. 자동 테스트 117개가 통과합니다.\n남은 일은 언제까지 할지 정해 두었습니다. 첫 설치 전에 매장에서 열리는 주소, 영어 재료 번역, 백업 자동 실행을 끝냅니다. 구독료 정기 결제는 9주차 유료 전환 전에 붙입니다. POS 자동 연동은 제휴 승인이 필요해서, 세 곳 이후로 미루고 그 전엔 직원이 다시 입력합니다.");
  }
  // 리스크 ----------------------------------------------------------------
  {
    const s = light("RISKS", "알고 있는 위험과 대응");
    const r = [["점주가 돈을 낼 만큼 문제가 크지 않을 수 있음", "인터뷰에서 최근 사례·횟수로 확인, 행동 약속만 셈. 답이 다르면 고객층·가격 변경"], ["시끄러운 매장에서 음성 인식", "외장 마이크로 인식률·재질문 비율 측정. 음성이 실패해도 같은 장바구니에서 터치로 이어짐"], ["큰 POS사가 같은 기능을 넣음", "싸우기보다 연동. 개인 매장 현장 데이터(어디서 막히고 언제 말하는지)를 먼저 쌓음"], ["OpenAI 가격 상승·모델 변경", "음성 원가 2.5배에도 Plus 기여이익 51,579원. 매장별 AI 한도. AI가 끊겨도 터치 주문"], ["서버·인터넷 장애", "서버가 멈추면 원래 카운터 주문으로. 결제는 기존 단말기라 영향 없음. 가동률 99% 기준"], ["개인정보", "녹음 원본·전체 대화록 보관 안 함. 공개 운영 전 음성 처리 경로와 보관 기간 안내"]];
    table(s, [["위험", "대응"], ...r], { align: "left", headAlign: "left", boldFirstCol: true, t: { x: MX, y: 1.6, w: CW, colW: [4.3, CW - 4.3], rowH: [0.5, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75], fontSize: 13 } });
    source(s, "docs/pitch-deck/QNA.md Q5·Q7·Q10·Q21·Q22 · docs/pilot/PILOT_PROPOSAL.md(가장 큰 위험)");
    s.addNotes("[발표자 B · 약 45초]\n저희가 아는 위험도 말씀드리겠습니다. 가장 큰 위험은 사장님이 공감은 해도 돈을 낼 만큼 문제가 크지 않을 수 있다는 겁니다. 그래서 인터뷰에서 말보다 행동을 확인합니다. 시끄러운 매장에서 음성이 안 될 수 있지만, 실패해도 터치로 바로 이어집니다. 큰 POS 회사가 같은 기능을 넣으면 연동하는 쪽으로 가고, 저희는 현장 데이터를 먼저 쌓겠습니다. AI 비용이 두 배 반이 돼도 플러스는 남고, AI나 서버가 멈춰도 매장은 원래 방식으로 주문과 결제를 이어 갈 수 있습니다.");
  }
  // 성장 로드맵 -------------------------------------------------------------
  {
    const s = light("ROADMAP", "12주 검증 다음은 소개 중심으로 넓혀 손익분기 약 130곳까지");
    const p = [["12주", "유료 2곳", "투자 3,000만 원으로 첫 납부 확인"], ["2027 상반기", "5곳", "기존 점주 소개 vs 직접 방문 계약률 비교"], ["2027 하반기", "30곳", "설치 시간·유치 비용 줄이기"], ["2028 상반기", "100곳", "영업 인력은 계약·갱신 실적 보고 결정"], ["손익분기", "약 131곳", "카페 83%가 1~4인 매장이라는 통계 기준"]];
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
    T(s, "시드 3억 원 · 18개월 · 유료 150곳 · 장애 당사자 60명 검증 → 3년 차 유료 1,500곳, ARR 약 10억 원(새 요금·통계 비율 단가)", { x: MX + 0.3, y: 5.58, w: CW - 0.6, h: 0.6, fontSize: 15, bold: true });
    source(s, "docs/pitch-deck/QNA.md Q14 · 1차 발표 투자 포인트(시드 3억 원) · 모두 목표이며 실적이 아닙니다");
    s.addNotes("[발표자 B · 약 40초]\n이제 12주 뒤의 그림입니다. 첫 12주에 두 곳의 첫 납부를 확인하면, 내년 상반기 5곳, 하반기 30곳, 2028년 상반기 100곳을 목표로 합니다. 그동안 기존 사장님이 소개해 준 매장과 직접 찾아간 매장의 계약률을 비교해, 어느 쪽에 힘을 쓸지 정합니다. 손익분기는 통계로 따진 요금제 비율 기준 약 131곳입니다. 그다음은 1차 발표에서 말씀드린 시드 단계로, 18개월 동안 유료 150곳과 장애 당사자 60명 검증을 목표로 합니다.");
  }
  // 연도별 손익표 -----------------------------------------------------------
  {
    const s = light("P&L · 연도별 손익 (추정)", "2029년 흑자 전환, 소개 중심이면 영업이익 약 2억 원");
    const rows = [["백만 원 (부가세 제외)", "2027", "2028", "2029"], ["연말 유료 매장", "30곳", "300곳", "1,500곳"], ["연평균 유료 매장", "16곳", "165곳", "900곳"], ["구독 매출", "9.7", "100.4", "547.9"], ["기여이익 (매장 운영비를 뺀 뒤)", "6.6", "68.0", "371.2"], ["팀 공통 운영비", "−54.0", "−54.0", "−54.0"], ["새 매장 (이탈 대체 포함)", "34곳", "329곳", "1,524곳"], ["영업비 · 방문 영업 20만 원", "−6.8", "−65.8", "−304.8"], ["영업이익 · 방문 영업", "−54.2", "−51.8", "+12.4"], ["영업비 · 소개 중심 7.5만 원 (가정)", "−2.6", "−24.7", "−114.3"], ["영업이익 · 소개 중심", "−50.0", "−10.6", "+202.9"]];
    const c3 = (CW - 5.2) / 3;
    table(s, rows, { boldLast: true, boldFirstCol: true, align: "right", t: { x: MX, y: 1.5, w: CW, colW: [5.2, c3, c3, c3], rowH: 0.37, fontSize: 13 } });
    box(s, MX, 5.75, CW, 0.7, LAV);
    T(s, "2027~2028년 누적 적자 약 0.6억~1.1억 원 → 이번 3,000만 원은 첫 12주 검증, 그다음은 시드 단계로", { x: MX + 0.3, y: 5.75, w: CW - 0.6, h: 0.7, fontSize: 14.5, bold: true, valign: "middle" });
    source(s, "연말 매장: 로드맵 30곳, 2028년 약 300곳(목표), 2029년 1,500곳(1차 발표 3년 차 목표) · 연평균은 연초·연말 중간값 · 매장당 월 기여이익 34,368원(통계 비율 83:17) · 월 이탈 3% · 운영비 연 5,400만 원(2명), 1,500곳 규모의 인력 증가는 미반영 · 모두 추정");
    s.addNotes("[발표자 B · 약 45초]\n이 그림을 연도별 손익으로 바꾸면 이렇습니다. 2027년에는 매장이 적어 운영비를 못 덮고, 2028년에는 매장이 300곳으로 늘면서 기여이익이 운영비를 넘지만, 새 매장을 데려오는 영업비 때문에 아직 적자입니다. 2029년에 흑자로 돌아섭니다.\n차이는 영업 방식입니다. 한 곳에 20만 원씩 들여 방문하면 2029년 영업이익이 1천만 원대지만, 소개 중심으로 7만 5천 원까지 낮추면 약 2억 원이 됩니다. 그래서 첫 12주에 소개가 통하는지부터 확인합니다. 2년간 쌓일 적자는 6천만에서 1억 1천만 원이고, 오늘 요청하는 3천만 원은 그중 첫 12주 검증에 씁니다.\n\n[참고] 2029년 1,500곳을 두 사람이 운영하는 것은 무리. 매장 지원 인건비(매장당 월 1만 원)는 기여이익에 포함했지만 공통 운영비는 늘 수 있음.");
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
    const kp = [["LuClock", "하루에 줄어든 응대 시간", "혼자 끝낸 주문 × 카운터 주문 시간"], ["LuUsers", "혼자 주문 완료율 70%", "120명 시험, 잘못 확정 0건"], ["LuStore", "돈을 낸 매장 2곳", "첫 구독료 납부와 계속 사용"]];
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
    s.addNotes("[발표자 B · 약 30초]\n그래서 오늘은 첫 12주에 쓸 3천만 원을 요청드립니다. 1천2백만 원은 저희 두 사람 인건비이고, 나머지는 기기와 매장 연동, 그리고 현장 시험에 씁니다. 12주 뒤에는 숫자 세 개로 답하겠습니다. 하루에 줄어든 응대 시간, 손님이 혼자 주문을 마친 비율, 그리고 실제로 돈을 낸 매장 수입니다.\n\n[참고] 연간 운영비 예시의 인건비와 투자금 인건비가 겹치는 기간은 중복 합산하지 않음. 1차 발표의 시드 3억 원·18개월 계획은 첫 12주 검증 단계로 좁힘.");
  }

  // 팀 --------------------------------------------------------------------
  {
    const s = light("TEAM", "만드는 사람과 파는 사람이 함께 매장에 들어갑니다");
    const t = [["LuWrench", "발표자 A  ·  제품·기술", ["음성 명령과 화면 전환, 주문 연산 추출", "장바구니 검증과 안전장치", "사용자 테스트 설계와 가상 사용자 점검"]], ["LuStore", "발표자 B  ·  사업·현장", ["장비 호환 확인, 영업", "요금·손익 모델과 파일럿 제안", "점주 인터뷰와 투자 제안"]]];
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
    s.addNotes("[발표자 B · 약 30초]\n역할은 이렇게 나눴습니다. 제품 쪽은 음성 명령과 화면 전환, 주문 연산 추출과 검증을 맡고, 사업 쪽은 장비 호환 확인, 영업과 사업 모델을 맡습니다. 사용자 시험과 점주 인터뷰는 함께 나갑니다. 11월 5일에 시작해 5주 만에 화면 9개, 자동 테스트 117개, 실제 사용자 23명까지 왔습니다.\n\n[참고] 팀원 이름·인원은 발표 때 직접 소개(슬라이드엔 역할만).");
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