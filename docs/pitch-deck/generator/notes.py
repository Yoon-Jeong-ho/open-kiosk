"""발표 대본(md)과 오프라인 대본 HTML을 PPTX 발표자 노트와 PDF에서 만든다.
사용: python3 notes.py ../files/Open-Kiosk-IR.pptx ../files/Open-Kiosk-IR.pdf ../ (pdftoppm 필요)"""
import sys, os, re, base64, subprocess, tempfile, html
from pptx import Presentation
pptx, pdf, outdir = sys.argv[1:4]
here = os.path.dirname(os.path.abspath(__file__))
video = os.path.join(here, "../../../public/media/voice-order-demo.mp4")
prs = Presentation(pptx)
slides = []
for i, s in enumerate(prs.slides, 1):
    big = []
    for sh in s.shapes:
        if sh.has_text_frame and sh.text_frame.text.strip():
            r = sh.text_frame.paragraphs[0].runs
            if r and r[0].font.size and r[0].font.size.pt >= 24:
                big.append(sh.text_frame.text.replace("\n", " ").strip())
    # 일반 장: 제목 한 개 / 구간 표지: 번호 + 제목
    title = " ".join(big[:2]) if big and len(big[0]) <= 3 else (big[0] if big else "")
    note = s.notes_slide.notes_text_frame.text if s.has_notes_slide else ""
    head, _, rest = note.partition("\n")
    speech, _, ref = rest.partition("\n\n[참고]")
    slides.append(dict(n=i, title=title, head=head.strip("[]"), speech=speech.strip(), ref=ref.strip()))
# md
md = ["# Open Kiosk 2차 발표 대본", "", "말하면 화면이 바뀌는 AI 음성 키오스크", "",
      "[발표 자료 모음](README.md) · [슬라이드 PDF](files/Open-Kiosk-IR.pdf) · [시연 영상](../../public/media/voice-order-demo.mp4) · [예상 질의응답](QNA.md)", "",
      "발표자 A가 1~9쪽(문제, 서비스 고도화, 사용자 테스트), 발표자 B가 10~18쪽(창업 전략·BM, 런치·투자)을 맡습니다. 19~24쪽은 질의응답용 부록입니다. 이 파일은 `generator/notes.py`가 PPTX 발표자 노트에서 만듭니다.", ""]
anchors = {1: ("part-a", "## 발표자 A · 문제, 서비스 고도화, 사용자 테스트"), 10: ("part-b", "## 발표자 B · 창업 전략·BM, 서비스 런치·투자"), 19: ("qa", "## 질의응답 부록"), 12: ("patent", None), 24: ("prior-art", None)}
for s in slides:
    if s["n"] in anchors:
        a, h = anchors[s["n"]]
        md += [f'<a name="{a}"></a>', ""] + ([h, ""] if h else [])
    md += [f"### {s['n']}. {s['title'] or '구간 표지'}", "", f"**{s['head']}**", "", s["speech"], ""]
    if s["ref"]: md += ["<details>", "<summary>참고</summary>", "", s["ref"], "", "</details>", ""]
open(os.path.join(outdir, "speaker-notes.md"), "w").write("\n".join(md))
# html
tmp = tempfile.mkdtemp()
subprocess.run(["pdftoppm", "-jpeg", "-r", "60", pdf, os.path.join(tmp, "p")], check=True)
imgs = sorted(f for f in os.listdir(tmp) if f.endswith(".jpg"))
vid = base64.b64encode(open(video, "rb").read()).decode() if os.path.exists(video) else None
css = """body{margin:0;background:#fafbf6;color:#253028;font:18px/1.7 "Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all}
main{width:min(94%,1170px);margin:auto}header{padding:36px 0 18px}h1{margin:0 0 8px;font-size:34px}h2{font-size:24px;margin:0 0 10px}
article{display:grid;grid-template-columns:38% 1fr;gap:4%;padding:32px 0;border-top:1px solid #ced6c4}img{width:100%;border:1px solid #ced6c4}
.who{color:#466f2c;font-weight:700;font-size:15px}.speech{font-size:20px;line-height:1.85;white-space:pre-line}details{margin-top:14px;color:#4f5a4b;font-size:16px}
@media(max-width:820px){article{grid-template-columns:1fr}}@media print{details,video{display:none}article{display:block;break-inside:avoid}}"""
out = [f"<!doctype html><html lang='ko'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Open Kiosk 2차 투자 발표 대본</title><style>{css}</style><main><header><h1>Open Kiosk 2차 투자 발표 대본</h1><p>발표자 A 1~9쪽 · 발표자 B 10~18쪽 · 19~24쪽 질의응답 부록</p></header>"]
for s, im in zip(slides, imgs):
    b = base64.b64encode(open(os.path.join(tmp, im), "rb").read()).decode()
    extra = ""
    if s["n"] == 5 and vid:
        extra = f"<video controls preload='metadata' playsinline style='width:100%;margin-top:12px' src='data:video/mp4;base64,{vid}'></video>"
    ref = f"<details><summary>참고</summary><p>{html.escape(s['ref'])}</p></details>" if s["ref"] else ""
    out.append(f"<article><figure style='margin:0'><img alt='{s['n']}쪽' src='data:image/jpeg;base64,{b}'>{extra}</figure><div><p class='who'>{s['n']}쪽 · {html.escape(s['head'])}</p><h2>{html.escape(s['title'] or '구간 표지')}</h2><p class='speech'>{html.escape(s['speech'])}</p>{ref}</div></article>")
out.append("</main></html>")
open(os.path.join(outdir, "files/Open-Kiosk-speaker-notes.html"), "w").write("".join(out))
print("notes:", len(slides), "slides")
