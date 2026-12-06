// Kitchen screen reliability helpers: which orders are new, whether the screen can still be trusted,
// and the sounds, vibration and screen wake lock that make a new ticket hard to miss.

export const STALE_AFTER = 30000;   // no confirmed contact with the server for 30 s = the screen may be missing orders
export const REPEAT_EVERY = 30000;  // repeat the kitchen chime while a ticket is still waiting to be started

// known: Map of order id → status from the previous refresh. Returns orders the kitchen or the counter should be told about.
export function arrivals(known, orders) {
  const kitchen = []; const counter = [];
  for (const order of orders) {
    const was = known.get(order.id);
    if (order.status === 'received' && was !== 'received') kitchen.push(order);       // new post-payment order, or just paid at the counter
    else if (order.status === 'awaiting_payment' && !was) counter.push(order);         // a customer is on the way to the counter
  }
  return { kitchen, counter };
}

// failing: the last refresh failed while the live stream is down, so warn now instead of waiting out STALE_AFTER.
export function connectionState({ now, lastOk, authLost, live, failing = false }) {
  const time = lastOk ? new Date(lastOk).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : null;
  if (authLost) return { level: 'auth', label: '로그인 만료', message: '로그인이 만료되어 새 주문을 받을 수 없어요. 다시 로그인해 주세요.' };
  if (!lastOk || now - lastOk > STALE_AFTER || (failing && !live)) {
    return { level: 'stale', label: time ? `연결 끊김 · 마지막 갱신 ${time}` : '연결 확인 중', message: `서버와 연결이 끊겼어요${time ? ` (마지막 갱신 ${time})` : ''}. 새 주문이 보이지 않을 수 있으니 카운터와 직접 확인해 주세요.` };
  }
  return { level: 'ok', label: `${live ? '실시간 연결됨' : '연결됨 · 5초마다 확인'} · 마지막 갱신 ${time}`, message: '' };
}

const SOUNDS = {
  kitchen: [[880, 0, 0.18], [1175, 0.2, 0.18], [1568, 0.4, 0.35]],
  counter: [[784, 0, 0.22], [988, 0.25, 0.3]],
  alarm: [[440, 0, 0.35], [330, 0.4, 0.35], [440, 0.8, 0.35], [330, 1.2, 0.35]],
};

// Browsers only allow sound after a tap, so the kitchen turns alerts on once per visit.
export function createKitchenAlerts() {
  let audio = null; let wakeLock = null; let enabled = false;
  const play = (notes) => {
    if (!audio) return;
    const start = audio.currentTime;
    for (const [frequency, at, duration] of notes) {
      const tone = audio.createOscillator(); const gain = audio.createGain();
      tone.type = 'sine'; tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start + at);
      gain.gain.exponentialRampToValueAtTime(0.4, start + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + at + duration);
      tone.connect(gain).connect(audio.destination);
      tone.start(start + at); tone.stop(start + at + duration + 0.05);
    }
  };
  const lock = async () => {
    if (!enabled || document.hidden || !('wakeLock' in navigator) || (wakeLock && !wakeLock.released)) return;
    try { wakeLock = await navigator.wakeLock.request('screen'); } catch { wakeLock = null; }
  };
  const onVisible = () => { if (!document.hidden) { lock(); audio?.resume().catch(() => {}); } };
  return {
    get enabled() { return enabled; },
    async enable() {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (Context) { audio ||= new Context(); await audio.resume().catch(() => {}); }
      enabled = true;
      document.addEventListener('visibilitychange', onVisible);
      await lock();
      play(SOUNDS.counter);
      return { sound: !!audio, wakeLock: !!wakeLock };
    },
    disable() {
      enabled = false;
      document.removeEventListener('visibilitychange', onVisible);
      wakeLock?.release().catch(() => {}); wakeLock = null;
    },
    signal(kind) {
      if (!enabled) return;
      play(SOUNDS[kind]);
      if (kind !== 'counter') navigator.vibrate?.(kind === 'alarm' ? [400, 200, 400] : [200, 100, 200]);
    },
    destroy() { this.disable(); audio?.close().catch(() => {}); audio = null; },
  };
}
