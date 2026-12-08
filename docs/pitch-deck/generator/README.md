# 발표 자료 생성

v8부터 발표 자료를 스크립트로 만듭니다. 색과 구성은 1차 발표 자료를 따릅니다.

```bash
cd docs/pitch-deck/generator
npm install pptxgenjs react react-dom react-icons sharp   # 처음 한 번
node build.cjs ../files/Open-Kiosk-IR.pptx                 # PPTX (발표자 노트 포함)
python3 topdf.py ../files/Open-Kiosk-IR.pptx ../files/Open-Kiosk-IR.pdf   # LibreOffice로 PDF
python3 notes.py ../files/Open-Kiosk-IR.pptx ../files/Open-Kiosk-IR.pdf ..  # 대본 md와 오프라인 HTML
```

- 글꼴은 Malgun Gothic입니다. LibreOffice로 PDF를 만들 때는 Pretendard로 대체하면 화면과 가장 비슷합니다.
- `topdf.py`는 LibreOffice가 한글과 숫자 사이에 자동으로 넣는 간격(ParaIsCharacterDistance)을 끄고 내보냅니다.
- 그림은 `assets/`에 있습니다. 체험판 화면을 새로 찍으면 같은 이름으로 바꿔 넣으세요.
