import { $, api, e, icon } from './ui.js';

// A store tablet becomes the store's kiosk (or kitchen screen) by entering the one-time code shown in the owner's dashboard.
export function pairingPage(main, navigate, message = '', kind = 'kiosk') {
  const kitchen = kind === 'kitchen';
  main.innerHTML = `<section class="pair-page"><form class="form-card" id="pair-form" novalidate>
    <span class="step-overline">${kitchen ? 'KITCHEN SETUP' : 'KIOSK SETUP'}</span><h1>${kitchen ? '이 기기를 주방 화면으로 연결' : '이 기기를 매장 키오스크로 연결'}</h1>
    <p class="muted">${e(message || (kitchen ? '점주 운영 화면의 계정·기기 메뉴에서 ‘주방 화면 연결 코드’를 만든 뒤 입력하세요. 점주 비밀번호는 이 기기에 남지 않아요.' : '매장 운영 화면의 계정·기기 메뉴에서 연결 코드를 만든 뒤 입력하세요.'))}</p>
    <label class="field"><span>연결 코드 6자리</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label>
    <label class="field"><span>기기 이름</span><input name="name" maxlength="40" placeholder="${kitchen ? '예: 주방 벽 태블릿' : '예: 계산대 옆 태블릿'}"></label>
    <p class="form-error" role="alert" id="pair-error"></p>
    <button class="btn btn-dark full-width" type="submit">연결하기 ${icon('arrow')}</button>
    <p class="form-footnote">${kitchen ? '<a href="/login">점주 로그인</a>' : '<a href="/kiosk">공개 데모 매장 체험하기</a>'}</p>
  </form></section>`;
  $('#pair-form').onsubmit = async (event) => {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const button = $('button[type=submit]', form); button.disabled = true;
    try {
      await api(kitchen ? '/api/kitchen/pair' : '/api/kiosk/pair', { method: 'POST', body: { code: String(data.get('code') || ''), name: String(data.get('name') || '') } });
      navigate(kitchen ? '/kitchen' : '/kiosk?device=1', true);
    } catch (err) { $('#pair-error').textContent = err.message; button.disabled = false; }
  };
}
