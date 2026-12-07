import { plans } from './catalog.mjs';

// Money-based AI budget. Every provider call reserves an estimated cost before it runs.
// Unit costs are conservative estimates in micro-USD (1 USD = 1,000,000) and are configurable,
// because the real price depends on the model and on audio length. Calibrate them against the
// OpenAI usage dashboard after the first pilot week (see docs/DEPLOYMENT_PLAN.md).
const usd = (value, fallback) => {
  const n = value === '' ? NaN : Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 1e6) : Math.round(fallback * 1e6);
};

export function budgetConfig(env = {}) {
  const dailyCalls = Number(env.OPEN_KIOSK_DAILY_AI_LIMIT || 200);
  return {
    dailyCalls: Number.isSafeInteger(dailyCalls) && dailyCalls >= 0 ? Math.min(5000, dailyCalls) : 200,
    unit: {
      interpret: usd(env.OPEN_KIOSK_COST_INTERPRET_USD, 0.002),
      transcribe: usd(env.OPEN_KIOSK_COST_TRANSCRIBE_USD, 0.002),
      speech: usd(env.OPEN_KIOSK_COST_SPEECH_USD, 0.003),
      report: usd(env.OPEN_KIOSK_COST_REPORT_USD, 0.01),
    },
    globalDaily: usd(env.OPEN_KIOSK_AI_DAILY_USD, 5),
    demoDaily: usd(env.OPEN_KIOSK_DEMO_DAILY_USD, 1),
    trialMonthly: usd(env.OPEN_KIOSK_TRIAL_MONTHLY_USD, 0.5),
    storeMonthly: usd(env.OPEN_KIOSK_STORE_MONTHLY_USD, 10),
  };
}

// One reference order consists of three user turns and two spoken replies.
// Only provider calls spend budget. Cache hits, local rules and long conversations change the actual mix.
export function referenceOrderCost({ unit }) {
  return 3 * (unit.transcribe + unit.interpret) + 2 * unit.speech;
}

export function storeLimit(config, { storeId, hasAccount, plan }) {
  if (storeId === 'demo') return { period: 'day', limit: config.demoDaily };
  if (!hasAccount) return { period: 'month', limit: config.trialMonthly };
  // The demo checkout cannot grant spending beyond the operator's configured ceiling.
  const target = Object.hasOwn(plans, plan) ? plans[plan].voiceOrders * referenceOrderCost(config) : null;
  return { period: 'month', limit: target ? Math.min(target, config.storeMonthly) : config.storeMonthly };
}

export function budgetEstimate(config, scope, spent = 0) {
  const cost = referenceOrderCost(config);
  if (!cost) return null;
  const remaining = Math.max(0, scope.limit - spent);
  return Math.floor(remaining / cost);
}

// Decide whether a call may run. Pure function: the caller records the spend when allowed.
export function checkBudget({ cost, globalToday, storeSpent, storeBudget, globalDaily }) {
  if (globalToday + cost > globalDaily) return { ok: false, code: 'global_budget', message: '오늘의 AI 사용 한도에 도달했어요. 화면 주문을 이용해 주세요.' };
  if (storeSpent + cost > storeBudget.limit) return { ok: false, code: 'store_budget', message: storeBudget.period === 'day' ? '오늘의 AI 체험 한도에 도달했어요. 화면 주문을 이용해 주세요.' : '이 매장의 이번 달 AI 사용 한도에 도달했어요. 화면 주문을 이용해 주세요.' };
  return { ok: true };
}
