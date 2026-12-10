import sys, copy
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn

src, out = sys.argv[1], sys.argv[2]
prs = Presentation(src)
DARK, GREEN, LIME, LIGHT, PALE, LAV = "253028", "466F2C", "D9F78B", "F1F5EA", "F1F8DC", "ECE8F6"
BODY, GRAY, WHITE, SOFT, LINE = "4F5A4B", "8A9483", "FFFFFF", "B9C2B1", "CED6C4"
FONT = "Malgun Gothic"

def rgb(h): return RGBColor.from_string(h)

def font(run, size, bold=False, color=DARK):
    f = run.font; f.size = Pt(size); f.bold = bold; f.name = FONT; f.color.rgb = rgb(color)
    rPr = run._r.get_or_add_rPr()
    for tag in ("a:ea", "a:cs"):
        el = rPr.find(qn(tag))
        if el is None:
            el = rPr.makeelement(qn(tag), {}); rPr.append(el)
        el.set("typeface", FONT)

def box(s, x, y, w, h, fill, shape=MSO_SHAPE.RECTANGLE, line=None):
    sh = s.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if fill: sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
    else: sh.fill.background()
    if line: sh.line.color.rgb = rgb(line); sh.line.width = Pt(1)
    else: sh.line.fill.background()
    sh.shadow.inherit = False
    return sh

def text(s, x, y, w, h, lines, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, spacing=None):
    """lines: list of paragraphs; each paragraph = list of (text, size, bold, color) runs or a single tuple"""
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame; tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    for i, para in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        if spacing: p.space_after = Pt(spacing)
        if isinstance(para, tuple): para = [para]
        for t, size, bold, color in para:
            r = p.add_run(); r.text = t; font(r, size, bold, color)
    return tb

def frame(s, kicker, title, page):
    box(s, 0.6, 0.47, 0.1, 0.1, GREEN)
    text(s, 0.78, 0.4, 8.0, 0.25, [(kicker, 11, True, GREEN)])
    text(s, 0.6, 0.72, 12.13, 0.6, [(title, 25, True, DARK)])
    text(s, 0.6, 7.05, 6.0, 0.25, [("OPEN KIOSK  ·  2차 투자 발표  ·  2026.12", 9, False, GRAY)])
    text(s, 11.73, 7.05, 1.0, 0.25, [(str(page), 9, False, GRAY)], align=PP_ALIGN.RIGHT)

layout = prs.slides[36].slide_layout

# ---------- 38: 업종 확장 ----------
s1 = prs.slides.add_slide(layout)
frame(s1, "SCALE · 업종 확장", "카페에서 검증한 주문 엔진을, 주문을 받는 모든 곳으로", 38)
text(s1, 0.6, 1.38, 12.13, 0.35, [("업종마다 바뀌는 건 메뉴 데이터뿐입니다. 말을 주문으로 바꾸고, 서버가 검증하고, 화면을 손님에게 맞추는 엔진은 그대로입니다.", 13, False, BODY)])
stages = [
    ("지금", "카페", "개인 카페·음식점", ["음료 옵션·잔별 요청 사항", "주방 주문표까지 연결", "첫 12주 매장 시험"], "이미 동작", LIME, LIGHT, DARK, BODY, GREEN),
    ("다음", "메뉴로 주문하는 곳", "메뉴판만 교체", ["식당·분식·푸드코트", "패스트푸드·베이커리", "영화관 매점·호텔 룸서비스"], "메뉴 데이터만 교체", LIME, LIGHT, DARK, BODY, GREEN),
    ("그다음", "화면 앞에서 고르는 곳", "메뉴 대신 진료과·노선", ["병원·약국 접수", "무인 매장·셀프 계산", "공항·역 발권, 호텔 체크인"], "확인 단계만 추가", GREEN, DARK, WHITE, SOFT, LIME),
]
x0, w, gap = 0.6, 3.9, 0.215
for i, (when, head, sub, items, tag, dot, bg, tc, bc, kc) in enumerate(stages):
    x = x0 + i * (w + gap)
    box(s1, x, 1.95, w, 3.0, bg)
    text(s1, x + 0.25, 2.1, w - 0.5, 0.3, [(f"{i+1}단계 · {when}", 13, True, kc)])
    text(s1, x + 0.25, 2.45, w - 0.5, 0.5, [(head, 22, True, tc)])
    text(s1, x + 0.25, 3.05, w - 0.5, 1.2, [[("·  ", 13, True, kc), (it, 13, False, bc)] for it in items], spacing=4)
    tg = box(s1, x + 0.25, 4.35, w - 0.5, 0.42, dot if i < 2 else LIME, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    text(s1, x + 0.25, 4.35, w - 0.5, 0.42, [(tag, 12.5, True, DARK)], align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    if i < 2:
        ar = box(s1, x + w + 0.02, 3.3, 0.18, 0.3, GREEN, shape=MSO_SHAPE.ISOSCELES_TRIANGLE); ar.rotation = 90
# 엔진 띠
box(s1, 0.6, 5.12, 12.13, 1.2, PALE)
text(s1, 0.9, 5.22, 3.0, 0.3, [("어디서나 그대로인 것", 13, True, GREEN)])
eng = ["말로 주문·수정", "터치와 동시 수정", "서버 검증", "글씨·언어·메뉴 화면 맞춤", "도움 요청 알림"]
cx, cw = 0.9, 2.17
for j, e in enumerate(eng):
    box(s1, cx + j * (cw + 0.12), 5.6, cw, 0.5, WHITE, shape=MSO_SHAPE.ROUNDED_RECTANGLE, line=LINE)
    text(s1, cx + j * (cw + 0.12), 5.6, cw, 0.5, [(e, 12.5, True, DARK)], align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
text(s1, 0.6, 6.5, 12.13, 0.45, [("키오스크 시장에서 외식·숙박 부문은 2031년까지 연 15.1% 성장 전망으로 전체(11.8%)보다 빠릅니다. 출처: Mordor Intelligence, Self-Service Kiosk Market (2026~2031). 2·3단계 적용은 계획이며 업종별 시험이 필요합니다.", 9, False, GRAY)])

# ---------- 39: 지역 확장 ----------
s2 = prs.slides.add_slide(layout)
frame(s2, "GLOBAL · 지역 확장", "한국 다음은 사람 손이 더 비싼 나라입니다", 39)
text(s2, 0.6, 1.38, 6.2, 0.35, [("시간당 최저임금 (원 환산, 2026)", 13, True, GREEN)])
wages = [("호주", 25510, "A$26.44"), ("영국", 23010, "£12.71"), ("미국 캘리포니아", 22310, "$16.90"),
         ("독일", 19930, "€13.90"), ("한국", 10320, "10,320원"), ("일본", 9640, "¥1,177")]
bx, bw_max, by, bh, step = 2.35, 3.25, 1.85, 0.42, 0.56
for k, (c, v, local) in enumerate(wages):
    y = by + k * step
    col = DARK if c == "한국" else (SOFT if c == "일본" else GREEN)
    text(s2, 0.6, y, 1.65, bh, [(c, 13, c == "한국", DARK if c != "일본" else GRAY)], align=PP_ALIGN.RIGHT, anchor=MSO_ANCHOR.MIDDLE)
    L = bw_max * v / 25510
    box(s2, bx, y + 0.04, L, bh - 0.08, col)
    ratio = f"{v/10320:.1f}배" if c not in ("한국",) else "기준"
    text(s2, bx + L + 0.1, y, 1.6, bh, [[(f"{v:,}원", 12.5, True, DARK if c != "일본" else GRAY), (f"  {ratio}", 11, False, GRAY)]], anchor=MSO_ANCHOR.MIDDLE)
text(s2, 0.6, 5.25, 6.2, 0.6, [("일본 등 동아시아는 한국과 비슷하거나 낮아 뒤로 미룹니다. 인건비가 두 배인 나라에선 같은 요금이라도 하루 5분만 아끼면 본전입니다.", 12, False, BODY)])
# 단계 카드
cards = [
    ("1단계 · 한국", "약 0.9조 원", "키오스크 시장 (2025) · 이 중 저희 구독 시장은 연 약 4,900억 원", LIGHT, GREEN, DARK, BODY),
    ("2단계 · 인건비 2배 나라", "약 7.4조 원", "북미 키오스크 시장 (2025, 세계의 38.7%) · 다음 영국·독일·호주", LIGHT, GREEN, DARK, BODY),
    ("3단계 · 세계", "19.2조 → 37.5조 원", "셀프서비스 키오스크 시장 2025 → 2031", DARK, LIME, WHITE, SOFT),
]
for k, (h, big, sub, bg, hc, tc, sc) in enumerate(cards):
    y = 1.4 + k * 1.3
    box(s2, 7.3, y, 5.43, 1.15, bg)
    text(s2, 7.55, y + 0.12, 5.0, 0.3, [(h, 13, True, hc)])
    text(s2, 7.55, y + 0.4, 5.0, 0.42, [(big, 21, True, tc)])
    text(s2, 7.55, y + 0.82, 5.0, 0.3, [(sub, 11, False, sc)])
box(s2, 0.6, 5.9, 12.13, 0.55, LAV)
text(s2, 0.9, 5.9, 11.53, 0.55, [("이미 영어·일본어·중국어를 포함한 4개 언어로 동작 → 한국 카페에서 검증한 뒤, 인건비가 높은 나라부터 엽니다", 14, True, DARK)], anchor=MSO_ANCHOR.MIDDLE)
text(s2, 0.6, 6.58, 12.13, 0.4, [("최저임금: 각국 2026년 공표액(일본은 가중평균). 환율: 외환은행 매매기준율 2026.12.9. 시장: IMARC 한국 인터랙티브 키오스크(2025 7.1억 달러), Mordor Intelligence 셀프서비스 키오스크(2025 145억·2031 284억 달러, 북미 38.74%). 구독 시장 = 키오스크 대수 × 월 4.9만 원. '하루 5분 본전'은 가정.", 8.5, False, GRAY)])

notes = [
 (s1, "[발표자 B · 약 40초]\n카페만 하느냐는 질문을 많이 받습니다. 카페는 시작입니다. 저희가 만든 건 카페 앱이 아니라, 손님 말을 주문으로 바꾸고 서버가 검증하고 화면을 손님에게 맞추는 엔진입니다. 업종마다 바뀌는 건 메뉴 데이터뿐입니다.\n식당과 분식, 패스트푸드, 베이커리, 영화관 매점은 메뉴판만 바꾸면 같은 방식으로 주문을 받습니다. 그다음은 병원 접수, 무인 매장, 공항과 역 발권처럼 화면 앞에서 고르다 막히는 모든 곳입니다. 메뉴 대신 진료과나 노선을 넣고 확인 단계만 더하면 됩니다.\n시장도 같은 방향입니다. 키오스크 시장에서 외식·숙박 부문은 연 15% 성장으로 전체보다 빠릅니다.\n\n[참고] Mordor Intelligence, Self-Service Kiosk Market: 전체 CAGR 11.84%(2026~2031), Hospitality·QSR 15.12%."),
 (s2, "[발표자 B · 약 45초]\n지역도 같은 논리로 넓힙니다. 키오스크의 가치는 사람 손을 얼마나 아끼느냐라서, 인건비가 높은 나라일수록 커집니다. 일본은 시간당 최저임금이 약 9,600원으로 한국과 비슷해 뒤로 미뤘습니다. 독일은 약 2만 원, 미국 캘리포니아와 영국은 2만 2~3천 원, 호주는 2만 5천 원으로 한국의 두 배가 넘습니다. 이런 나라에서는 같은 요금이라도 하루 5분만 아껴도 본전입니다.\n시장 규모로 보면, 한국 키오스크 시장이 약 9천억 원이고 그중 저희 구독 시장이 연 4,900억 원입니다. 북미 키오스크 시장만 약 7조 4천억 원, 세계는 2025년 약 19조 원에서 2031년 37조 원으로 커집니다. 이미 영어, 일본어, 중국어를 포함한 4개 언어로 동작합니다. 그 첫걸음이 한국 카페에서의 12주 시험입니다.\n\n[참고] 최저임금 2026: 호주 A$26.44, 영국 £12.71, 캘리포니아 $16.90, 독일 €13.90, 한국 10,320원, 일본 가중평균 ¥1,177. 환율 외환은행 매매기준율 2026-12-09. 시장 한국 IMARC(2025 USD 714.5M), Mordor Intelligence(2025 USD 14.52B, 2031 USD 28.41B, 북미 38.74%). '하루 5분 본전'은 가정."),
]
ref = prs.slides[36].notes_slide
for s, n in notes:
    ns = s.notes_slide
    if ns.notes_text_frame is None:
        tree = ns.shapes._spTree
        for sp in list(tree)[2:]: tree.remove(sp)
        for sp in list(ref.shapes._spTree)[2:]: tree.append(copy.deepcopy(sp))
    ns.notes_text_frame.text = n

# 순서: 새 두 장을 37쪽 뒤로
lst = prs.slides._sldIdLst
ids = list(lst)
new = ids[-2:]
for e in new: lst.remove(e)
for k, e in enumerate(new): lst.insert(37 + k, e)
# 뒤로 밀린 장(40~42)의 쪽 번호 글자만 +2
for idx in range(39, len(prs.slides)):
    s = prs.slides[idx]
    for sh in s.shapes:
        if sh.has_text_frame and abs(sh.left/914400-11.73)<0.05 and abs(sh.top/914400-7.05)<0.05 and sh.text_frame.text.strip().isdigit():
            r = sh.text_frame.paragraphs[0].runs[0]; r.text = str(idx + 1)
prs.save(out)
print(len(prs.slides))
