import { languages, quantityText } from './locale.js';
import { bindReports } from './reports.js';
import { $, $$, api, e, won, icon, logo, toast, dialog, errorPanel, temp } from './ui.js';
import { arrivals, connectionState, createKitchenAlerts, REPEAT_EVERY } from './kitchen-alerts.js';

const chosenPlan = (config) => config.plans[new URLSearchParams(location.search).get('plan')] || config.plans.essential;
const statusNames = { awaiting_payment: '결제 대기', received: '주방 접수', preparing: '준비 중', ready: '준비 완료', completed: '전달 완료', expired: '결제 만료', cancelled: '취소됨' };
const methodNames = { card: '카드', cash: '현금', easy: '간편결제', pos: 'POS', unrecorded: '기록 없음' };
const orderNo = (o) => `#${String(o.number).padStart(3, '0')}`;
const LIVE_POLL = 20000; // with the live stream open, still re-check every 20 s so the screen never trusts a silent stream
const clock = (t) => new Date(t).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
const nextStatus = { received: 'preparing', preparing: 'ready', ready: 'completed' };
const actionNames = { preparing: '준비 시작하기', ready: '준비 완료로 변경', completed: '전달 완료로 변경' };

export function signup(config) {
  const plan = chosenPlan(config);
  return `<section class="onboarding section-width"><div class="onboarding-story"><div class="eyebrow">HELLO, YOUR OPEN STORE</div><h1>열린 매장의 시작,<br>직접 경험해 보세요.</h1><p>가상 매장을 고르면 체험 계정이 만들어져요.<br>개인정보를 입력할 필요가 없습니다.</p><div class="onboarding-art"><div class="store-front"><div class="store-awning"><i></i><i></i><i></i><i></i><i></i></div><div class="store-front-label">YOUR NEXT<br>OPEN STORE<span>✳</span></div><div class="store-door"></div></div><div class="onboarding-sticker">READY WHEN<br>YOU ARE ↗</div></div></div><form id="signup-form" class="form-card"><span class="step-overline">STEP 01 OF 02</span><h2>나의 체험 매장 고르기</h2><p class="muted">준비된 가상 매장 중 하나를 선택해 주세요.</p><fieldset class="preset-options"><legend class="sr-only">가상 매장</legend>${config.presets.map((p, i) => `<label class="preset-option"><input type="radio" name="preset" value="${e(p.id)}" ${i ? '' : 'checked'} required><span class="preset-avatar preset-${i}">${icon('coffee')}</span><span><strong>${e(p.name)}</strong><small>${e(p.subtitle)}</small></span><span class="radio-indicator"></span></label>`).join('')}</fieldset><div class="selected-plan"><div>${icon('card')} 선택한 체험 요금제</div><strong>${e(plan.name)} <span>${won(plan.price)}원 / 월</span></strong><a href="/pricing">변경하기</a></div><label class="check-field"><input type="checkbox" name="acknowledged" required><span>교육용 가상 계정이며 실제 개인정보를 등록하지 않는 체험임을 확인했습니다.</span></label><p id="signup-error" class="form-error" role="alert"></p><button class="btn btn-dark full-width" type="submit">체험 계정 만들기 ${icon('arrow')}</button><p class="form-footnote">실명·이메일·전화번호·비밀번호를 받지 않아요.<br>계정은 이 브라우저에 연결되고 7일 후 만료됩니다.</p><a class="subtle-link" href="/privacy">체험 데이터 안내</a><p class="form-footnote">실제 매장을 운영하시나요? <a href="/login?mode=register">매장 계정 만들기</a> · <a href="/login">로그인</a></p></form></section>`;
}
export function bindSignup(config, navigate) {
  let alive = true;
  $('#signup-form').onsubmit = async (event) => {
    event.preventDefault(); const form = event.currentTarget; const button = $('button[type=submit]', form); button.disabled = true; $('#signup-error').textContent = '';
    try {
      const data = new FormData(form);
      await api('/api/auth/demo', { method: 'POST', body: { preset: data.get('preset'), demo_acknowledged: data.has('acknowledged') } });
      if (alive) navigate(`/checkout?plan=${chosenPlan(config).id}`);
    } catch (err) { if (alive) { $('#signup-error').textContent = err.message; button.disabled = false; } }
  };
  return () => { alive = false; };
}

export function login() {
  const register = new URLSearchParams(location.search).get('mode') === 'register';
  return `<section class="onboarding section-width"><div class="onboarding-story"><div class="eyebrow">${register ? 'OPEN YOUR STORE' : 'WELCOME BACK'}</div><h1>${register ? '내 매장 계정<br>만들기' : '매장 운영 화면<br>로그인'}</h1><p>${register ? '매장 계정은 브라우저가 바뀌어도 유지되고,<br>등록한 태블릿에서만 키오스크가 열립니다.' : '매장 계정의 이메일과 비밀번호로 로그인하세요.'}</p></div>
  <form id="login-form" class="form-card" novalidate><span class="step-overline">${register ? 'STORE ACCOUNT' : 'SIGN IN'}</span><h2>${register ? '매장 정보와 로그인 정보' : '로그인'}</h2>
    ${register ? '<label class="field"><span>매장 이름</span><input name="store_name" maxlength="40" autocomplete="organization" placeholder="체험 매장을 전환하면 비워 둬도 됩니다"></label>' : ''}
    <label class="field"><span>이메일</span><input name="email" type="email" autocomplete="email" required maxlength="254"></label>
    <label class="field"><span>비밀번호${register ? ' (10자 이상)' : ''}</span><input name="password" type="password" autocomplete="${register ? 'new-password' : 'current-password'}" required minlength="${register ? 10 : 1}" maxlength="200"></label>
    ${register ? '<label class="check-field"><input type="checkbox" name="consent" required><span>로그인을 위해 이메일 주소를 수집·이용하는 데 동의합니다. 계정을 삭제하면 즉시 함께 삭제됩니다. <a href="/privacy" target="_blank" rel="noopener">자세히</a></span></label>' : ''}
    <p id="login-error" class="form-error" role="alert"></p>
    <button class="btn btn-dark full-width" type="submit">${register ? '매장 계정 만들기' : '로그인'} ${icon('arrow')}</button>
    <p class="form-footnote">${register ? '이미 계정이 있나요? <a href="/login">로그인</a>' : '처음이신가요? <a href="/login?mode=register">매장 계정 만들기</a> · <a href="/signup">가상 매장 체험</a>'}</p>
    ${register ? '' : '<p class="form-footnote staff-device-links"><b>직원이신가요?</b> 로그인 없이 사장님이 준 6자리 코드로 연결해요. <a href="/kitchen">주방 화면 연결</a> · <a href="/kiosk/pair">키오스크 태블릿 연결</a></p>'}
  </form></section>`;
}
export function bindLogin(navigate) {
  let alive = true;
  const register = new URLSearchParams(location.search).get('mode') === 'register';
  $('#login-form').onsubmit = async (event) => {
    event.preventDefault(); const form = event.currentTarget; const button = $('button[type=submit]', form); button.disabled = true; $('#login-error').textContent = '';
    const data = new FormData(form);
    try {
      if (register) await api('/api/auth/register', { method: 'POST', body: { store_name: data.get('store_name') || '', email: data.get('email'), password: data.get('password'), privacy_consent: data.has('consent') } });
      else await api('/api/auth/login', { method: 'POST', body: { email: data.get('email'), password: data.get('password') } });
      if (alive) navigate(register ? '/dashboard?tab=settings' : '/dashboard');
    } catch (err) { if (alive) { $('#login-error').textContent = err.message; button.disabled = false; } }
  };
  return () => { alive = false; };
}

export async function checkout(config, navigate, main) {
  let alive = true;
  try {
    const { store, kit_offer_eligible, account } = await api('/api/merchant/me');
    let kitOfferEligible = kit_offer_eligible;
    if (location.pathname !== '/checkout') return;
    const plan = chosenPlan(config);
    const nonce = crypto.randomUUID();
    main.innerHTML = `<section class="checkout-page section-width">
      <a href="/pricing" class="back-link">← 요금제 선택</a>
      <div class="checkout-grid">
        <div><span class="step-overline">STEP 02 OF 02</span><h1>매장 설치 견적</h1>
          <p class="prose-lead">${e(store.name)}에서 사용할 장비를 선택하세요.</p>
          <fieldset class="equipment-options" form="checkout-form"><legend>설치 방식</legend>
            ${Object.values(config.equipmentOptions).map((option) => `<label>
              <input type="radio" name="equipment" form="checkout-form" value="${e(option.id)}" ${option.id === 'own' ? 'checked' : ''}>
              <span><strong>${e(option.name)}</strong><small>${e(option.description)}</small></span>
              <b>${won(option.price)}원</b>
            </label>`).join('')}
          </fieldset>
          <p class="muted small">매장당 첫 키트 도입 시 첫 달 구독료가 50% 할인됩니다. 모든 금액은 부가세 포함입니다.</p>
        </div>
        <form class="form-card checkout-summary" id="checkout-form">
          <div class="summary-heading"><span>도입 견적</span><span class="demo-tag">DEMO</span></div>
          <h2>${e(plan.name)}</h2><p>${e(store.name)}</p>
          <p class="muted small">음성 주문 설계 기준 월 약 ${won(plan.voiceOrders)}건 · ${account && plan.estimatedVoiceOrders != null ? `현재 매장 예산 기준 약 ${won(plan.estimatedVoiceOrders)}건` : '체험 예산 별도'}</p>
          <dl aria-live="polite" aria-atomic="true">
            <div><dt id="intro-price-label">첫 달 구독료</dt><dd id="intro-price">${won(plan.price)}원</dd></div>
            <div><dt>장비·설치비 (1회)</dt><dd id="equipment-price">0원</dd></div>
            <div><dt>첫 달 합계</dt><dd id="first-month-total">${won(plan.price)}원</dd></div>
            <div><dt>다음 달부터</dt><dd>월 ${won(plan.price)}원</dd></div>
          </dl>
          <div class="summary-total"><span>오늘 실제 청구</span><strong>0<span>원</span></strong></div>
          <label class="check-field"><input type="checkbox" name="acknowledged" required><span>가상 구독이며, 실제 결제나 장비 발송이 없음을 확인했습니다.</span></label>
          <p id="checkout-error" class="form-error" role="alert"></p>
          <button class="btn btn-dark full-width" type="submit">견적 저장 및 구독 체험 ${icon('arrow')}</button>
        </form>
      </div></section>`;
    const form = $('#checkout-form');
    const options = $('.equipment-options');
    const currentDiscount = (equipment) => equipment === 'kit' && kitOfferEligible ? plan.kitIntroDiscount : 0;
    const updateSummary = () => {
      const option = config.equipmentOptions[new FormData(form).get('equipment')];
      const discount = currentDiscount(option.id);
      $('#intro-price-label').textContent = discount ? '첫 달 구독료 (50% 할인)' : '첫 달 구독료';
      $('#intro-price').textContent = `${won(plan.price - discount)}원`;
      $('#equipment-price').textContent = `${won(option.price)}원`;
      $('#first-month-total').textContent = `${won(plan.price - discount + option.price)}원`;
    };
    options.onchange = updateSummary;
    form.onsubmit = async (event) => {
      event.preventDefault();
      const btn = $('button[type=submit]', form);
      const data = new FormData(form);
      btn.disabled = true;
      options.disabled = true;
      try {
        await api('/api/subscription/demo', { method: 'POST', body: {
          plan: plan.id, equipment: data.get('equipment'), expected_discount: currentDiscount(data.get('equipment')),
          idempotency_key: nonce, demo_acknowledged: data.has('acknowledged'),
        } });
        if (alive) { toast('매장 견적을 저장했어요.'); navigate('/dashboard?tab=subscription'); }
      } catch (err) {
        if (alive) {
          options.disabled = false;
          if (err.code === 'kit_offer_changed') {
            kitOfferEligible = false;
            form.elements.acknowledged.checked = false;
            updateSummary();
          }
          $('#checkout-error').textContent = err.message;
          btn.disabled = false;
        }
      }
    };
  } catch (err) { if (err.status === 401) navigate(`/signup?plan=${chosenPlan(config).id}`); else main.innerHTML = errorPanel(err.message); }
  return () => { alive = false; };
}

export async function dashboard(config, navigate, main, { kitchenScreen = false } = {}) {
  let alive = true; let current; let timer; let cleanupReports;
  // /kitchen: the order board alone, for a paired kitchen screen (or the owner) — no menu, settings or sales.
  const boardUrl = kitchenScreen ? '/api/kitchen/board' : '/api/merchant/dashboard';
  const tab = kitchenScreen ? 'orders' : ['orders', 'menu', 'reports', 'subscription', 'settings'].includes(new URLSearchParams(location.search).get('tab')) ? new URLSearchParams(location.search).get('tab') : 'orders';
  const title = { orders: '주문 관리', menu: '메뉴 관리', reports: '판매 리포트', subscription: '구독 관리', settings: '계정·기기' }[tab];
  const kitchen = { known: null, alerts: createKitchenAlerts(), live: false, lastOk: 0, lastLoad: 0, authLost: false, lastChime: 0, lastAlarm: 0, source: null, retry: null, title: document.title };
  const orderCard = (o) => {
    const unpaid = !o.paid_at && !['awaiting_payment', 'expired', 'cancelled'].includes(o.status);
    const simulated = o.payment_method === 'pos' && !!o.pos_order_id;
    const payment = o.paid_at ? `<small class="payment-note">${icon('check')} ${simulated ? 'POS 시연' : e(methodNames[o.payment_method] || '결제')} 결제 확인${o.payment_ref ? ` · 승인 ${e(o.payment_ref)}` : ''}</small>` : '';
    let actions;
    const posDemo = o.pos_order_id && !o.paid_at && ['awaiting_payment', 'expired'].includes(o.status) ? `<button class="btn btn-outline btn-sm" data-pos="${e(o.id)}">POS 결제 완료 보내기 <span class="demo-tag">시연</span></button>` : '';
    if (o.status === 'awaiting_payment' || o.status === 'expired') actions = `${posDemo}<button class="btn btn-dark btn-sm" data-pay="${e(o.id)}">결제 확인 후 주방 전달 ${icon('arrow')}</button><button class="btn btn-plain btn-sm" data-cancel="${e(o.id)}">주문 취소</button>`;
    else if (o.status === 'cancelled') actions = `<span class="muted">${o.paid_at && !simulated ? 'POS 환불 내역을 확인해 주세요.' : '취소한 주문이에요.'}</span>`;
    else if (nextStatus[o.status]) actions = `${unpaid ? `<button class="btn btn-outline btn-sm" data-pay="${e(o.id)}">결제 확인</button>` : ''}${o.status === 'received' ? `<button class="btn btn-plain btn-sm" data-cancel="${e(o.id)}">취소</button>` : ''}<button class="btn btn-dark btn-sm" data-order="${e(o.id)}" data-next="${nextStatus[o.status]}">${actionNames[nextStatus[o.status]]} ${icon('arrow')}</button>`;
    else actions = `${unpaid ? `<button class="btn btn-outline btn-sm" data-pay="${e(o.id)}">결제 확인</button>` : ''}<span class="muted">${icon('check')} 전달했어요</span>`;
    const note = o.status === 'awaiting_payment' && o.pos_order_id ? `<p class="order-hint">POS에 결제 대기 주문으로 들어갔어요(시연). POS에서 결제하면 자동으로 주방에 넘어와요. ${current?.payment_window_minutes || 15}분 안에 결제되지 않으면 만료돼요.</p>`
      : o.status === 'awaiting_payment' ? `<p class="order-hint">손님이 카운터에서 주문번호를 말하면 기존 단말기로 결제하고 ‘결제 확인’을 눌러 주세요. ${current?.payment_window_minutes || 15}분 안에 확인하지 않으면 만료돼요.</p>`
      : o.status === 'expired' ? '<p class="order-hint">결제 없이 만료됐어요. 손님이 늦게 오셨다면 지금 결제 확인을 눌러도 주방으로 넘어가요.</p>' : '';
    return `<article class="order-card order-${o.status}${o.status === 'received' ? ' order-alert' : ''}"><div class="order-card-head"><div><span class="order-number">${orderNo(o)}</span><time>${clock(o.created)}</time></div><span>${unpaid ? '<span class="order-status status-unpaid">미결제</span> ' : ''}<span class="order-status status-${o.status}">${statusNames[o.status] || e(o.status)}</span></span></div>${note}<div class="order-lines">${o.lines.map((l) => `<div><span>${e(l.name)} <small>${temp(l.temperature)}${l.addon_names?.length ? ` · ${e(l.addon_names.join(' · '))}` : ''}</small>${l.note ? `<small class="kitchen-note"><strong>조리 요청</strong> ${e(l.note)}</small>` : ''}</span><b>${e(quantityText(l.quantity, l))}</b></div>`).join('')}</div><div class="order-card-bottom"><strong>${won(o.total)}원 ${payment || `<small>${o.status === 'cancelled' ? '취소 금액' : '결제할 금액'}</small>`}</strong><div class="order-actions">${actions}</div></div></article>`;
  };
  // Redraws keep keyboard focus on the same control (same order or help request and action) instead of pausing updates.
  const focusKey = () => {
    const el = document.activeElement?.closest?.('[data-order],[data-pay],[data-pos],[data-cancel],[data-help]');
    if (!el || !($('#order-list')?.contains(el) || $('#help-list')?.contains(el))) return null;
    const attr = ['data-order', 'data-pay', 'data-pos', 'data-cancel', 'data-help'].find((a) => el.hasAttribute(a));
    return `[${attr}="${CSS.escape(el.getAttribute(attr))}"]`;
  };
  const renderOrders = (data) => {
    const focused = focusKey();
    const orders = data.orders; const s = data.settlement;
    const cooking = orders.filter((o) => ['received', 'preparing', 'ready'].includes(o.status)).length;
    const waiting = orders.filter((o) => o.status === 'awaiting_payment').length;
    $('#dashboard-stats').innerHTML = `<article><span>주방에서 처리할 주문</span><strong>${cooking}<small>건</small></strong><p>카운터 결제 대기 ${waiting}건</p></article><article><span>오늘 키오스크 주문</span><strong>${won(s.ordered_total)}<small>원 · ${s.ordered}건</small></strong><p>영업일 ${e(s.business_day)} · 취소 ${s.cancelled}건 · 만료 ${s.expired}건 제외</p></article><article class="${s.unpaid ? 'stat-warning' : ''}"><span>결제 확인 합계</span><strong>${won(s.paid_total)}<small>원 · ${s.paid}건</small></strong><p>${s.simulated_total ? `POS 시연 ${won(s.simulated_total)}원 포함 · ` : ''}미결제 ${s.unpaid}건 ${won(s.unpaid_total)}원${s.cancelled_paid_total ? ` · 결제 후 취소 ${won(s.cancelled_paid_total)}원 (POS 환불 대조)` : ''}</p></article>`;
    $('#help-list').innerHTML = data.help.length ? `<div class="help-banner">${icon('bell')}<div><b>도움 요청 ${data.help.length}건</b><span>키오스크에서 도움이 필요하다고 알려왔어요.</span></div>${data.help.map((h) => `<button class="btn btn-outline btn-sm" data-help="${e(h.id)}">도움 요청 확인</button>`).join('')}</div>` : '';
    $('#order-list').innerHTML = orders.length ? orders.map((o, i) => `${!o.active && (i === 0 || orders[i - 1].active) ? '<h3 class="order-divider">지난 주문 · 최근 순</h3>' : ''}${i === 0 && o.active ? '<h3 class="order-divider">처리할 주문 · 먼저 들어온 순</h3>' : ''}${orderCard(o)}`).join('') : kitchenScreen ? `<div class="empty-state">${icon('bag')}<h3>첫 주문을 기다리고 있어요.</h3><p>키오스크에서 확정한 주문이 여기에 바로 나타나요.</p></div>` : `<div class="empty-state">${icon('bag')}<h3>첫 주문을 기다리고 있어요.</h3><p>‘내 매장 키오스크’를 열어 주문해 보세요.<br>확정한 주문이 여기에 나타납니다.</p><a class="btn btn-dark" href="${e(data.kiosk_path)}" target="_blank" rel="noopener">내 매장 키오스크 ${icon('diagonal')}</a></div>`;
    if (focused) (document.querySelector(focused) || $('#order-list'))?.focus?.();
  };
  const showConnection = () => {
    const status = $('#connection-status'); if (!status) return;
    const state = connectionState({ now: Date.now(), lastOk: kitchen.lastOk, authLost: kitchen.authLost, live: kitchen.live, failing: kitchen.failing });
    status.textContent = state.label; status.dataset.level = state.level;
    const alert = $('#connection-alert');
    const html = state.message ? `<div class="connection-alert">${icon('bell')}<p>${e(state.message)}</p>${state.level === 'auth' ? (kitchenScreen ? '<a class="btn btn-dark btn-sm" href="/kitchen">다시 연결</a>' : '<a class="btn btn-dark btn-sm" href="/login">다시 로그인</a>') : '<button class="btn btn-dark btn-sm" data-reconnect>다시 연결</button>'}</div>` : '';
    if (alert.dataset.level !== state.level) { alert.innerHTML = html; alert.dataset.level = state.level; }
    if (state.level !== 'ok' && Date.now() - kitchen.lastAlarm > REPEAT_EVERY) { kitchen.lastAlarm = Date.now(); kitchen.alerts.signal('alarm'); }
  };
  const announce = (orders) => {
    const waiting = orders.filter((o) => o.status === 'received');
    document.title = waiting.length ? `(${waiting.length}) 새 주문 · ${kitchen.title}` : kitchen.title;
    if (!kitchen.known) { kitchen.known = new Map(orders.map((o) => [o.id, o.status])); return; }
    const fresh = arrivals(kitchen.known, orders);
    kitchen.known = new Map(orders.map((o) => [o.id, o.status]));
    if (fresh.kitchen.length) { kitchen.lastChime = Date.now(); kitchen.alerts.signal('kitchen'); toast(`주방으로 새 주문 ${fresh.kitchen.map(orderNo).join(', ')}`); }
    else if (fresh.counter.length) { kitchen.alerts.signal('counter'); toast(`카운터 결제 대기 ${fresh.counter.map(orderNo).join(', ')}`); }
    else if (waiting.length && Date.now() - kitchen.lastChime > REPEAT_EVERY) { kitchen.lastChime = Date.now(); kitchen.alerts.signal('kitchen'); }
  };
  const load = async () => {
    kitchen.lastLoad = Date.now();
    try {
      const data = await api(boardUrl); if (!alive) return;
      current = data; kitchen.lastOk = Date.now(); kitchen.authLost = false; kitchen.failing = false;
      if (tab === 'orders') { renderOrders(data); announce(data.orders); }
    } catch (err) {
      if (err.status === 401) kitchen.authLost = true; else kitchen.failing = true;
      throw err;
    } finally { if (alive && tab === 'orders') showConnection(); }
  };
  const connect = () => {
    if (!alive || typeof EventSource === 'undefined') return;
    kitchen.source?.close(); clearTimeout(kitchen.retry);
    const source = new EventSource('/api/merchant/stream'); kitchen.source = source;
    source.addEventListener('ready', () => { kitchen.live = true; load().catch(() => {}); });
    source.addEventListener('change', () => load().catch(() => {}));
    source.addEventListener('ping', () => { kitchen.live = true; showConnection(); });
    source.addEventListener('auth', () => { kitchen.authLost = true; source.close(); showConnection(); });
    source.onerror = () => {
      kitchen.live = false; showConnection();
      // EventSource retries by itself unless the server refused the stream (for example after logout); then try again later.
      if (source.readyState === EventSource.CLOSED && !kitchen.authLost) kitchen.retry = setTimeout(connect, 15000);
    };
  };
  try {
    current = await api(boardUrl);
    if (location.pathname !== (kitchenScreen ? '/kitchen' : '/dashboard')) return;
    const data = current;
    if (kitchenScreen) {
      const who = data.device ? `${e(data.device.name)} · 주방 화면 기기` : '점주 로그인으로 연 주방 화면';
      main.innerHTML = `<div class="kitchen-screen"><header class="dashboard-topbar kitchen-topbar"><span>${icon('store')} <b>${e(data.store.name)}</b> <small class="muted">${who}</small></span>${data.device ? '<button class="btn btn-plain btn-sm" id="unpair-kitchen">이 기기 연결 해제</button>' : '<a class="btn btn-plain btn-sm" href="/dashboard">운영 화면으로</a>'}</header><section class="dashboard-content"><div class="dashboard-heading"><div><div class="eyebrow">KITCHEN</div><h1>주방 주문</h1><p>새 주문은 소리와 함께 바로 나타나요. 이 화면은 주문 처리만 할 수 있어요.</p></div></div><div id="dashboard-body"></div></section></div>`;
      if ($('#unpair-kitchen')) $('#unpair-kitchen').onclick = () => {
        const d = dialog(`<div class="modal-heading"><h2>이 기기의 주방 화면 연결을 해제할까요?</h2><p>다시 쓰려면 점주 운영 화면에서 새 주방 연결 코드를 받아야 해요.</p></div><button class="btn btn-dark full-width" id="unpair-confirm">연결 해제</button><button class="btn btn-plain full-width" type="button" data-dismiss>아니요, 돌아가기</button>`);
        $('#unpair-confirm', d).onclick = async () => { await api('/api/kitchen/unpair', { method: 'POST', body: {} }); d.close(); navigate('/kitchen', true); };
      };
    } else main.innerHTML = `<div class="dashboard-layout"><aside class="dashboard-sidebar">${logo(true)}<div class="workspace-label">${data.account ? 'MY STORE' : 'MY DEMO WORKSPACE'}</div><div class="workspace-store">${icon('store')}<div><b>${e(data.store.name)}</b><small>${data.account ? '매장 계정' : '가상 매장 · 체험 계정'}</small></div></div><nav aria-label="운영 화면 메뉴">${[['orders', 'grid', '주문 관리'], ['menu', 'coffee', '메뉴 관리'], ['reports', 'grid', '판매 리포트'], ['subscription', 'card', '구독 관리'], ['settings', 'settings', data.account ? '계정·기기' : '체험 설정']].map(([t, i, label]) => `<a class="${tab === t ? 'active' : ''}" href="/dashboard?tab=${t}" ${tab === t ? 'aria-current="page"' : ''}>${icon(i)}${label}</a>`).join('')}</nav><div class="sidebar-bottom"><a href="/">${icon('arrow')} 서비스 사이트</a><button id="logout-btn">${icon('logout')} ${data.account ? '로그아웃' : '체험 로그아웃'}</button><p>실제 매장과 연결되지 않은<br>프로젝트 운영 데모입니다.</p></div></aside><div class="dashboard-main"><header class="dashboard-topbar"><span>${icon('store')} ${e(data.store.name)}</span><span class="demo-tag">${data.account ? 'PILOT STORE' : 'DEMO WORKSPACE'}</span></header><section class="dashboard-content"><div class="dashboard-heading"><div><div class="eyebrow">YOUR STORE, AT A GLANCE</div><h1>${title}</h1><p>${tab === 'orders' ? '내 매장의 주문과 도움 요청을 확인해요.' : tab === 'menu' ? '가격, 판매 상태, 추천 우선 메뉴를 설정해요.' : tab === 'reports' ? '체험 주문과 추천 결과를 확인하고 다음 판매 계획을 세워요.' : tab === 'subscription' ? '가상 구독 상태를 확인하고 요금제를 체험해요.' : (data.account ? '매장 계정과 키오스크 기기, AI 사용량을 관리해요.' : '이 브라우저에 연결된 가상 매장을 관리해요.')}</p></div><a class="btn btn-dark" href="${e(data.kiosk_path)}" target="_blank" rel="noopener">내 매장 키오스크 ${icon('diagonal')}</a></div><div id="dashboard-body"></div></section></div></div>`;
    if ($('#logout-btn')) $('#logout-btn').onclick = async () => { await api('/api/auth/logout', { method: 'POST', body: {} }); navigate('/'); };
    if (tab === 'orders') {
      $('#dashboard-body').innerHTML = `<div class="kitchen-bar"><span id="connection-status" class="connection-status" role="status" aria-live="polite">연결 확인 중</span><button id="alerts-btn" class="btn btn-outline btn-sm" aria-pressed="false">${icon('bell')} 주방 알림 켜기</button></div><p class="kitchen-hint muted small" id="alerts-hint">주방·카운터 화면이라면 ‘주방 알림 켜기’를 눌러 새 주문 소리와 화면 꺼짐 방지를 켜 주세요.</p><div id="connection-alert" aria-live="assertive"></div><div class="dashboard-stats" id="dashboard-stats"></div><div id="help-list"></div><div class="orders-heading"><h2>진행 중인 주문 · 최근 주문</h2><div><button id="refresh-orders" class="icon-btn" aria-label="주문 새로고침">${icon('refresh')}</button></div></div><div id="order-list" class="order-grid" tabindex="-1"></div>`;
      kitchen.lastOk = Date.now(); kitchen.lastLoad = Date.now();
      renderOrders(data); announce(data.orders); showConnection(); connect();
      $('#alerts-btn').onclick = async (event) => {
        const button = event.currentTarget;
        if (kitchen.alerts.enabled) { kitchen.alerts.disable(); button.setAttribute('aria-pressed', 'false'); button.innerHTML = `${icon('bell')} 주방 알림 켜기`; $('#alerts-hint').hidden = false; return; }
        const result = await kitchen.alerts.enable();
        button.setAttribute('aria-pressed', 'true'); button.innerHTML = `${icon('bell')} 알림 켜짐`;
        $('#alerts-hint').hidden = true;
        toast(result.wakeLock ? '새 주문 소리와 화면 꺼짐 방지를 켰어요.' : '새 주문 소리를 켰어요. 이 기기는 화면 꺼짐 방지를 지원하지 않으니 화면 자동 잠금을 꺼 주세요.');
      };
      $('#refresh-orders').onclick = () => load().then(() => toast('주문 내역을 새로 불러왔어요.')).catch((err) => toast(err.message));
      const findOrder = (id) => current.orders.find((o) => o.id === id);
      const payDialog = (order) => {
        const d = dialog(`<div class="modal-heading"><h2>${orderNo(order)} 결제 확인</h2><p>기존 카드단말기·POS에서 <b>${won(order.total)}원</b>을 결제한 뒤 확인해 주세요. 카드번호는 입력하지 않아요.</p></div><form id="pay-form" class="pay-form"><fieldset><legend>결제 수단</legend>${Object.entries({ card: '카드', cash: '현금', easy: '간편결제' }).map(([id, label], i) => `<label class="check-field"><input type="radio" name="method" value="${id}" ${i ? '' : 'checked'}><span>${label}</span></label>`).join('')}</fieldset><label class="field"><span>POS 승인번호 뒤 4자리 (선택, 마감 대조용)</span><input name="ref" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off"></label><p class="form-error" role="alert" id="pay-error"></p><button class="btn btn-dark full-width" type="submit">${['awaiting_payment', 'expired'].includes(order.status) ? '결제 확인하고 주방으로 보내기' : '결제 확인'}</button><button class="btn btn-plain full-width" type="button" data-dismiss>아니요, 돌아가기</button></form>`);
        $('#pay-form', d).onsubmit = async (event) => {
          event.preventDefault(); const values = new FormData(event.currentTarget); const button = $('button[type=submit]', d); button.disabled = true;
          try { await api('/api/merchant/order/payment', { method: 'POST', body: { id: order.id, method: values.get('method'), ref: values.get('ref') || undefined } }); d.close(); toast(`${orderNo(order)} 결제를 확인했어요.`); await load(); }
          catch (err) { $('#pay-error', d).textContent = err.message; button.disabled = false; }
        };
      };
      const cancelDialog = (order) => {
        const d = dialog(`<div class="modal-heading"><h2>${orderNo(order)} 주문을 취소할까요?</h2><p>${order.paid_at && order.payment_method !== 'pos' ? '이미 결제된 주문이에요. 취소 후 POS에서 환불해 주세요.' : '실제 환불할 금액은 없어요.'}</p></div><button class="btn btn-dark full-width" id="cancel-order">주문 취소</button><button class="btn btn-plain full-width" type="button" data-dismiss>아니요, 돌아가기</button><p class="form-error" role="alert" id="cancel-error"></p>`);
        $('#cancel-order', d).onclick = async (event) => {
          event.currentTarget.disabled = true;
          try {
            const result = await api('/api/merchant/order/cancel', { method: 'POST', body: { id: order.id, expected_paid: !!order.paid_at } });
            d.close();
            toast(result.refund_needed ? `${orderNo(order)} 취소 완료 · POS에서 ${won(order.total)}원을 환불해 주세요.` : `${orderNo(order)} 주문을 취소했어요.`);
            await load();
          }
          catch (err) { $('#cancel-error', d).textContent = err.message; $('#cancel-order', d).disabled = false; }
        };
      };
      $('#dashboard-body').onclick = async (event) => {
        if (event.target.closest('[data-reconnect]')) { connect(); load().catch(() => {}); return; }
        const pos = event.target.closest('[data-pos]');
        if (pos && !pos.disabled) {
          pos.disabled = true;
          try { await api('/api/merchant/pos-mock/event', { method: 'POST', body: { id: pos.dataset.pos, type: 'completed' } }); toast('POS 결제 완료 신호를 보냈어요(시연). 주방으로 넘어갔어요.'); await load(); }
          catch (err) { toast(err.message); if (pos.isConnected) pos.disabled = false; }
          return;
        }
        const special = event.target.closest('[data-pay],[data-cancel]');
        if (special) { const order = findOrder(special.dataset.pay || special.dataset.cancel); if (order) (special.dataset.pay ? payDialog : cancelDialog)(order); return; }
        const button = event.target.closest('[data-order],[data-help]'); if (!button || button.disabled) return;
        button.disabled = true;
        try {
          await api(button.dataset.order ? '/api/merchant/order' : '/api/merchant/help', { method: 'PATCH', body: button.dataset.order ? { id: button.dataset.order, status: button.dataset.next } : { id: button.dataset.help } });
          await load(); toast('상태를 변경했어요.');
        } catch (err) { toast(err.message); if (alive && button.isConnected) button.disabled = false; }
      };
      // Keeps running while the tab is hidden: live updates come over the stream, polling is the fallback and the safety net.
      timer = setInterval(() => {
        if (!kitchen.live || Date.now() - kitchen.lastLoad >= LIVE_POLL) load().catch(() => {});
        else { showConnection(); announce(current.orders); }
      }, 5000);
    } else if (tab === 'menu') {
      $('#dashboard-body').innerHTML = `
        <div class="info-callout">${icon('refresh')} ‘추천 우선’을 켜고 저장하면, 손님이 추천을 요청했을 때 조건에 맞는 조합 중 이 메뉴가 포함된 조합을 먼저 보여줘요.</div>
        <div class="menu-management">${data.products.map((p) => `
          <form class="menu-management-row" data-menu-form="${e(p.id)}">
            <div class="menu-management-name">
              <span class="menu-initial">${e(p.name[0])}</span>
              <div><b>${e(p.name)}</b><small>${e(p.en)}</small></div>
            </div>
            <label>가격 <span><input type="number" name="price" min="1000" max="50000" step="100" value="${p.price}" aria-label="${e(p.name)} 가격" required> 원</span></label>
            <label class="availability-control"><input name="available" type="checkbox" aria-label="${e(p.name)} 판매 중" ${p.available ? 'checked' : ''}><span>판매 중</span></label>
            <label class="availability-control">
              <input class="recommendation-switch" name="recommended" type="checkbox" role="switch" aria-label="${e(p.name)} 추천 우선" ${p.recommended ? 'checked' : ''}>
              <span>추천 우선</span>
            </label>
            <button class="btn btn-outline btn-sm" type="submit" aria-label="${e(p.name)} 설정 저장">저장</button>
          </form>
          <details class="merchant-menu-info"><summary>${e(p.name)} 원산지·재료 관리</summary>
            <form data-info-form="${e(p.id)}">
              <label>기록 언어 <select name="language">${languages.map((l) => `<option value="${l.id}" ${p.information?.[l.id] ? 'selected' : ''}>${e(l.label)}</option>`).join('')}</select></label>
              <label>원산지 <input name="origin" maxlength="200" value="${e(Object.values(p.information || {})[0]?.origin || '')}" placeholder="예시: 햄의 돼지고기 · 국내산"></label>
              <label>등록 재료 <input name="ingredients" maxlength="200" value="${e(Object.values(p.information || {})[0]?.ingredients || '')}" placeholder="예시: 빵, 햄, 치즈, 채소"></label>
              <p>포장 표시나 납품 자료로 확인한 내용을 입력하세요. 빈 항목은 손님에게 직원 확인을 안내해요.</p>
              <button type="submit" class="btn btn-outline btn-sm">정보 저장</button>
              <small role="status" data-info-status>${p.information_updated ? e('최근 저장 ' + new Date(p.information_updated).toLocaleString('ko-KR')) : ''}</small>
            </form>
          </details>`).join('')}</div>`;
      $$('[data-info-form]').forEach((form) => {
        form.onsubmit = async (event) => {
          event.preventDefault();
          const values = new FormData(form), button = $('button[type=submit]', form), status = $('[data-info-status]', form);
          button.disabled = true;
          try {
            const result = await api('/api/merchant/menu-information', { method: 'PATCH', body: { product_id: form.dataset.infoForm, language: values.get('language'), origin: values.get('origin'), ingredients: values.get('ingredients') } });
            status.textContent = result.product.information_updated ? '최근 저장 ' + new Date(result.product.information_updated).toLocaleString('ko-KR') : '등록한 정보를 지웠어요.';
          } catch (err) { status.textContent = err.message; }
          finally { button.disabled = false; }
        };
      });
      $$('[data-menu-form]').forEach((form) => {
        form.onsubmit = async (event) => {
          event.preventDefault();
          const button = $('button', form);
          const values = new FormData(form);
          button.disabled = true;
          try {
            await api('/api/merchant/menu', {
              method: 'PATCH',
              body: {
                product_id: form.dataset.menuForm,
                price: Number(values.get('price')),
                available: values.has('available'),
                recommended: values.has('recommended'),
              },
            });
            toast('메뉴 설정을 저장했어요.');
          } catch (err) {
            toast(err.message);
          } finally {
            button.disabled = false;
          }
        };
      });
    } else if (tab === 'reports') {
      cleanupReports = bindReports($('#dashboard-body'), data.kiosk_path);
    } else if (tab === 'subscription') {
      const plan = config.plans[data.store.plan];
      const quote = data.latestQuote;
      const equipment = quote && config.equipmentOptions[quote.equipment];
      $('#dashboard-body').innerHTML = `<article class="subscription-panel"><div class="subscription-icon">${icon('card')}</div>
        <span class="demo-tag">가상 구독</span><h2>${plan ? e(plan.name) : '무료 체험 상태'}</h2>
        <p>${plan ? `월 구독료 ${won(plan.price)}원 · 부가세 포함` : '요금제를 선택하고 설치 견적을 만들어 보세요.'}</p>
        ${plan ? `<p>음성 주문 설계 기준 월 약 ${won(plan.voiceOrders)}건 · <a href="/dashboard?tab=settings">현재 AI 사용 한도 보기</a></p>` : ''}
        ${quote && equipment ? `<section class="saved-quote"><h3>최근 저장한 견적</h3>
          <dl><div><dt>요금제</dt><dd>${e(config.plans[quote.plan].name)}</dd></div>
            <div><dt>첫 달 구독료${quote.first_month_discount ? ' (50% 할인)' : ''}</dt><dd>${won(quote.amount - quote.first_month_discount)}원</dd></div>
            <div><dt>${e(equipment.name)} (1회)</dt><dd>${won(quote.equipment_amount)}원</dd></div>
            <div><dt>첫 달 합계</dt><dd>${won(quote.amount - quote.first_month_discount + quote.equipment_amount)}원</dd></div>
            <div><dt>다음 달부터</dt><dd>월 ${won(quote.amount)}원</dd></div></dl></section>` : ''}
        <div class="subscription-zero"><span>실제 청구 금액</span><b>0원</b></div>
        <div class="button-row"><a class="btn btn-dark" href="/pricing">${plan ? '요금제·장비 다시 선택' : '요금제 체험하기'} ${icon('arrow')}</a>
          ${plan ? '<button class="btn btn-outline" id="cancel-plan">가상 구독 해지</button>' : ''}</div>
        <small>교육용 체험이며 장비 발송과 자동 결제는 없습니다.</small></article>`;
      if ($('#cancel-plan')) $('#cancel-plan').onclick = async () => { try { await api('/api/subscription/cancel', { method: 'POST', body: {} }); toast('가상 구독을 해지했어요.'); navigate('/dashboard?tab=subscription', true); } catch (err) { toast(err.message); } };
    } else {
      const account = data.account;
      const budget = data.ai_budget;
      const accountPanel = account
        ? `<article class="settings-panel"><h2>매장 계정</h2><dl><div><dt>매장 이름</dt><dd>${e(data.store.name)}</dd></div><div><dt>로그인 이메일</dt><dd>${e(account.email)}</dd></div><div><dt>로그인 유지</dt><dd>마지막 사용 후 30일</dd></div><div><dt>데이터 보관</dt><dd>계정을 삭제할 때까지 유지</dd></div></dl></article>`
        : `<article class="settings-panel"><h2>체험 계정 안내</h2><dl><div><dt>매장 이름</dt><dd>${e(data.store.name)}</dd></div><div><dt>연결 방식</dt><dd>이 브라우저의 세션 쿠키</dd></div><div><dt>만료</dt><dd>생성 후 7일, 이후 주기적으로 정리</dd></div></dl>
          <form id="convert-form" class="convert-form" novalidate><h3>이 매장을 계속 쓰려면 매장 계정으로 전환하세요</h3><p class="muted small">메뉴·주문·리포트를 그대로 옮기고, 7일 후에도 삭제되지 않아요.</p>
            <label class="field"><span>이메일</span><input name="email" type="email" autocomplete="email" required maxlength="254"></label>
            <label class="field"><span>비밀번호 (10자 이상)</span><input name="password" type="password" autocomplete="new-password" required minlength="10" maxlength="200"></label>
            <label class="check-field"><input type="checkbox" name="consent" required><span>로그인을 위해 이메일 주소를 수집·이용하는 데 동의합니다.</span></label>
            <p class="form-error" role="alert" id="convert-error"></p><button class="btn btn-dark" type="submit">매장 계정으로 전환</button></form></article>`;
      const budgetPanel = budget ? `<article class="settings-panel"><h2>AI 사용량</h2>
        <p>${budget.period === 'day' ? '오늘' : '이번 달'} 예상 사용액 <b>$${budget.spent_usd.toFixed(3)}</b> / 한도 $${budget.limit_usd.toFixed(2)}</p>
        ${budget.estimated_orders_left != null ? `<p>남은 매장 예산으로 음성 주문 약 <b>${won(budget.estimated_orders_left)}건</b></p>` : ''}
        ${!budget.configured ? '<p>현재 AI 연결이 꺼져 있어요.</p>' : budget.daily_status === 'exhausted' ? '<p>오늘의 서버 공용 한도를 소진했어요.</p>' : ''}
        <p class="muted small">발화 3회와 안내 2회를 한 주문으로 계산해요. 대화 길이와 보고서 사용량, 서버 공용 한도에 따라 달라져요. 한도에 도달해도 화면 주문은 계속할 수 있어요.</p></article>` : '';
      const paymentPanel = `<article class="settings-panel"><h2>음식값 결제 방식</h2><form id="payment-form" class="payment-mode-form"><label class="check-field"><input type="radio" name="payment_mode" value="counter" ${!['after', 'pos_mock'].includes(data.store.payment_mode) ? 'checked' : ''}><span><b>카운터 선결제 후 조리 (권장)</b><br>손님이 주문번호로 카운터에서 결제하고, 직원이 ‘결제 확인’을 누르면 주방으로 넘어가요. 15분 안에 결제하지 않으면 만료돼요.</span></label><label class="check-field"><input type="radio" name="payment_mode" value="after" ${data.store.payment_mode === 'after' ? 'checked' : ''}><span><b>주방 먼저, 결제는 나중에</b><br>주문이 바로 주방으로 가고 ‘미결제’로 표시돼요. 좌석 매장·단골 위주 매장에 맞아요.</span></label><label class="check-field"><input type="radio" name="payment_mode" value="pos_mock" ${data.store.payment_mode === 'pos_mock' ? 'checked' : ''}><span><b>POS 연동 시연 <span class="demo-tag">실제 연동 아님</span></b><br>토스플레이스 Open API 연동을 흉내 내요. 주문이 POS에 결제 대기로 들어가고, POS 결제 완료 신호가 오면 자동으로 주방에 넘어가요. 수업·영업 시연용이에요.</span></label><button class="btn btn-outline btn-sm" type="submit">결제 방식 저장</button></form><p class="muted small">카드 결제는 매장의 기존 단말기·POS로 받아요. Open Kiosk는 카드 정보를 다루지 않아요.</p></article>`;
      $('#dashboard-body').innerHTML = `${accountPanel}${paymentPanel}<article class="settings-panel"><h2>키오스크 기기</h2><p>${account ? '매장 계정의 키오스크는 연결한 기기에서만 열려요.' : '체험 매장은 링크만으로 열리지만, 기기를 미리 연결해 둘 수 있어요.'} 태블릿에서 <b>${e(location.origin)}/kiosk/pair</b>를 열고 연결 코드를 입력하세요.</p><div class="button-row"><button class="btn btn-dark" id="pair-code-btn">키오스크 연결 코드</button><button class="btn btn-outline" id="kitchen-code-btn">주방 화면 연결 코드</button><output id="pair-code" class="pair-code" aria-live="polite"></output></div><p class="muted small">주방 태블릿은 <b>${e(location.origin)}/kitchen</b>을 열고 주방 화면 코드를 입력하세요. 점주 로그인 없이 주문 처리만 할 수 있고, 여기서 언제든 연결을 해제할 수 있어요.</p><ul id="device-list" class="device-list"><li class="muted">기기 목록을 불러오는 중…</li></ul></article>${budgetPanel}<article class="settings-panel danger-panel"><h2>${account ? '매장 계정 삭제' : '체험 데이터 삭제'}</h2><p>이 매장의 주문·메뉴 설정·구독 데모 내역${account ? '·계정·연결 기기' : '과 계정'}이 삭제됩니다.</p><button class="btn btn-outline" id="delete-account">${account ? '매장 계정 삭제하기' : '내 체험 매장 삭제하기'}</button></article>`;
      $('#payment-form').onsubmit = async (event) => {
        event.preventDefault(); const button = $('button[type=submit]', event.currentTarget); button.disabled = true;
        try { await api('/api/merchant/settings', { method: 'PATCH', body: { payment_mode: new FormData(event.currentTarget).get('payment_mode') } }); toast('결제 방식을 저장했어요. 다음 주문부터 적용돼요.'); }
        catch (err) { toast(err.message); } finally { button.disabled = false; }
      };
      const loadDevices = async () => {
        const { devices } = await api('/api/merchant/devices'); if (!alive) return;
        $('#device-list').innerHTML = devices.length ? devices.map((d) => `<li><span><b>${e(d.name)}</b> <span class="demo-tag">${d.kind === 'kitchen' ? '주방 화면' : '키오스크'}</span><small>마지막 접속 ${new Date(d.last_seen).toLocaleString('ko-KR')}</small></span><button class="btn btn-outline btn-sm" data-revoke="${e(d.id)}">연결 해제</button></li>`).join('') : '<li class="muted">연결된 기기가 없어요.</li>';
      };
      loadDevices().catch((err) => toast(err.message));
      const makeCode = (kind) => async (event) => {
        const button = event.currentTarget; button.disabled = true;
        try { const { code } = await api('/api/merchant/devices/code', { method: 'POST', body: { kind } }); $('#pair-code').textContent = `${kind === 'kitchen' ? '주방' : '키오스크'} ${code.slice(0, 3)} ${code.slice(3)} · 10분 유효 · 그 기기에서 ${location.host}${kind === 'kitchen' ? '/kitchen' : '/kiosk/pair'} 열기`; }
        catch (err) { toast(err.message); } finally { button.disabled = false; }
      };
      $('#pair-code-btn').onclick = makeCode('kiosk');
      $('#kitchen-code-btn').onclick = makeCode('kitchen');
      $('#device-list').onclick = async (event) => {
        const button = event.target.closest('[data-revoke]'); if (!button) return; button.disabled = true;
        try { await api('/api/merchant/devices/revoke', { method: 'POST', body: { id: button.dataset.revoke } }); toast('기기 연결을 해제했어요.'); await loadDevices(); } catch (err) { toast(err.message); button.disabled = false; }
      };
      if ($('#convert-form')) $('#convert-form').onsubmit = async (event) => {
        event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const button = $('button[type=submit]', form); button.disabled = true;
        try { await api('/api/auth/register', { method: 'POST', body: { email: data.get('email'), password: data.get('password'), privacy_consent: data.has('consent') } }); toast('매장 계정으로 전환했어요.'); navigate('/dashboard?tab=settings', true); }
        catch (err) { $('#convert-error').textContent = err.message; button.disabled = false; }
      };
      $('#delete-account').onclick = () => {
        const d = dialog(`<div class="modal-heading">${icon('store')}<h2>체험 매장을 삭제할까요?</h2><p>이 가상 매장의 주문과 설정이 함께 삭제돼요.<br>다시 체험하려면 새 계정을 만들 수 있어요.</p></div><button class="btn btn-dark full-width" id="delete-confirm">체험 데이터 삭제</button><button class="btn btn-plain full-width" type="button" data-dismiss>아니요, 돌아가기</button><p class="form-error" role="alert" id="delete-error"></p>`);
        $('#delete-confirm', d).onclick = async (event) => { event.currentTarget.disabled = true; try { await api('/api/account/delete', { method: 'POST', body: { confirm: 'DELETE_DEMO' } }); d.close(); navigate('/'); toast('체험 데이터를 삭제했어요.'); } catch (err) { $('#delete-error', d).textContent = err.message; $('#delete-confirm', d).disabled = false; } };
      };
    }
  } catch (err) {
    if (err.status === 401 && kitchenScreen) { const { pairingPage } = await import('./pairing.js'); pairingPage(main, navigate, '', 'kitchen'); }
    else if (err.status === 401) { main.innerHTML = `<section class="section-width account-empty"><span class="empty-symbol">${icon('store')}</span><h1>나의 매장을<br>만나볼 시간이에요.</h1><p>이 브라우저에 연결된 체험 계정이 없어요.<br>가상 매장을 골라 개인정보 없이 시작해 보세요.</p><div class="button-row"><a href="/signup" class="btn btn-dark btn-lg">체험 계정 만들기 ${icon('arrow')}</a><a href="/login" class="btn btn-outline btn-lg">매장 계정 로그인</a></div></section>`; }
    else main.innerHTML = errorPanel(err.message);
  }
  return () => { alive = false; clearInterval(timer); clearTimeout(kitchen.retry); kitchen.source?.close(); kitchen.alerts.destroy(); document.title = kitchen.title; cleanupReports?.(); };
}
