# LibreOffice UNO: 한글-숫자 사이 자동 간격 끄고 PDF로 내보내기
import sys, os, time, subprocess, uno
from com.sun.star.beans import PropertyValue
src, out = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
p = subprocess.Popen(["soffice", "--headless", "--invisible", "--norestore", '--accept=socket,host=localhost,port=2099;urp;'])
ctx = None
for _ in range(60):
    try:
        local = uno.getComponentContext()
        res = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local)
        ctx = res.resolve("uno:socket,host=localhost,port=2099;urp;StarOffice.ComponentContext"); break
    except Exception: time.sleep(1)
desk = ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx)
def pv(n, v):
    x = PropertyValue(); x.Name = n; x.Value = v; return x
doc = desk.loadComponentFromURL(uno.systemPathToFileUrl(src), "_blank", 0, (pv("Hidden", True),))
def fix_text(t):
    try:
        en = t.createEnumeration()
        while en.hasMoreElements():
            para = en.nextElement()
            try: para.ParaIsCharacterDistance = False
            except Exception: pass
    except Exception: pass
def walk(sh):
    if sh.supportsService("com.sun.star.drawing.GroupShape"):
        for i in range(sh.getCount()): walk(sh.getByIndex(i))
        return
    if sh.ShapeType == "com.sun.star.drawing.TableShape":
        m = sh.Model
        for r in range(m.Rows.Count):
            for c in range(m.Columns.Count):
                cell = m.getCellByPosition(c, r)
                try: cell.ParaIsCharacterDistance = False
                except Exception: pass
                fix_text(cell.getText())
                try:
                    tc = cell.getText().createTextCursor(); tc.gotoStart(False); tc.gotoEnd(True)
                    tc.ParaIsCharacterDistance = False
                except Exception: pass
        return
    if hasattr(sh, "getText"):
        try: fix_text(sh.getText())
        except Exception: pass
pages = doc.DrawPages
for i in range(pages.Count):
    pg = pages.getByIndex(i)
    for j in range(pg.Count): walk(pg.getByIndex(j))
doc.storeToURL(uno.systemPathToFileUrl(out), (pv("FilterName", "impress_pdf_Export"),))
doc.close(True)
try: desk.terminate()
except Exception: pass
p.wait(timeout=30)
print("ok", out)
