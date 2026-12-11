"""FINAL_REPORT.md → HTML. 사용: python3 build.py ../../FINAL_REPORT.md /tmp/report.html && node pdf.cjs /tmp/report.html out.pdf
PDF 글꼴은 Pretendard(설치 필요)."""
import os,re,subprocess,sys,tempfile
src,out=sys.argv[1],sys.argv[2]
css=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'style.css')).read()
with tempfile.NamedTemporaryFile('w',suffix='.html',delete=False) as h: h.write('<style>'+css+'</style>')
html=subprocess.run(['pandoc',src,'-f','gfm','-t','html5','-s','--metadata','title=Open Kiosk 최종 보고서','-H',h.name],capture_output=True,text=True,check=True).stdout
base='https://github.com/Yoon-Jeong-ho/open-kiosk/blob/main/docs/'
html=re.sub(r'href="(?!http|#)([^"]+)"',lambda m:f'href="{base}{m.group(1)}"',html)
html=html.replace('<header id="title-block-header">','<header style="display:none">')
open(out,'w').write(html)
