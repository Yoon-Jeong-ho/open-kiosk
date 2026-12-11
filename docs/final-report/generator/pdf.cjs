const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage();
await p.goto('file://'+require('path').resolve(process.argv[2]));await p.evaluate(()=>document.fonts.ready);
await p.pdf({path:process.argv[3],format:'A4',printBackground:true,displayHeaderFooter:true,
headerTemplate:'<span></span>',footerTemplate:'<div style="width:100%;text-align:center;font-size:8px;color:#888;font-family:Pretendard">Open Kiosk 최종 보고서 · <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
margin:{top:'18mm',bottom:'20mm',left:'17mm',right:'17mm'}});await b.close();})();
