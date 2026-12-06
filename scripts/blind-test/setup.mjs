import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:4310';
const names = process.argv.slice(2);
const browser = await chromium.launch();
const owner = await browser.newContext({extraHTTPHeaders:{Origin:BASE,'x-open-kiosk':'1'}});
let r = await owner.request.post(BASE+'/api/auth/login',{data:{email:process.env.OWNER_EMAIL,password:process.env.OWNER_PASSWORD}}); console.log('login',r.status());
r = await owner.request.patch(BASE+'/api/merchant/settings',{data:{payment_mode:'counter'}}); console.log('settings',r.status());
r = await owner.request.patch(BASE+'/api/merchant/menu-information',{data:{product_id:'sandwich',language:'ko',origin:'햄: 국내산(돼지고기), 치즈: 덴마크산',ingredients:'호밀빵, 햄, 체다 치즈, 양상추, 토마토, 머스터드 소스'}}); console.log('menuinfo',r.status(), (await r.text()).slice(0,200));
await owner.storageState({path:'owner.json'});
for (const n of names) {
  const kind = n.startsWith('kitchen')?'kitchen':'kiosk';
  if (kind==='kitchen') continue;
  r = await owner.request.post(BASE+'/api/merchant/devices/code',{data:{kind}}); const {code}=await r.json();
  const c = await browser.newContext({extraHTTPHeaders:{Origin:BASE,'x-open-kiosk':'1'}});
  r = await c.request.post(BASE+'/api/kiosk/pair',{data:{code,name:n}}); console.log(n,r.status());
  await c.storageState({path:`${n}.json`}); await c.close();
}
await browser.close();
