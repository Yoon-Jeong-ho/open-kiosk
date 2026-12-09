"""python-pptx로 저장한 뒤 jpg 콘텐츠 형식 선언이 빠지면 다시 넣는다. 사용: python3 fixct.py deck.pptx"""
import sys, zipfile, shutil, tempfile
src = sys.argv[1]; tmp = tempfile.mktemp(suffix=".pptx")
zi = zipfile.ZipFile(src); zo = zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED)
for it in zi.infolist():
    d = zi.read(it.filename)
    if it.filename == "[Content_Types].xml" and b'Extension="jpg"' not in d:
        d = d.replace(b"<Default ", b'<Default Extension="jpg" ContentType="image/jpeg"/><Default ', 1)
    zo.writestr(it, d)
zo.close(); zi.close(); shutil.move(tmp, src)
