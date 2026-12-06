// Money-based AI budget. Every provider call reserves an estimated cost before it runs.
// Unit costs are conservative estimates in micro-USD (1 USD = 1,000,000) and are configurable,
// because the real price depends on the model and on audio length. Calibrate them against the
// OpenAI usage dashboard after the first pilot week (see docs/DEPLOYMENT_PLAN.md).
const usd = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 1e6) : Math.round(fallback * 1e6);
};

export function budgetConfig(env = {}) {
  return {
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

// Which budget applies to a store: the public demo store, a trial store, or a store with an owner account.
export function storeLimit(config, { storeId, hasAccount }) {
  if (storeId === 'demo') return { period: 'day', limit: config.demoDaily };
  return { period: 'month', limit: hasAccount ? config.storeMonthly : config.trialMonthly };
}

// Decide whether a call may run. Pure function: the caller records the spend when allowed.
export function checkBudget({ cost, globalToday, storeSpent, storeBudget, globalDaily }) {
  if (globalToday + cost > globalDaily) return { ok: false, code: 'global_budget', message: '오늘의 AI 사용 한도에 도달했어요. 화면 주문을 이용해 주세요.' };
  if (storeSpent + cost > storeBudget.limit) return { ok: false, code: 'store_budget', message: storeBudget.period === 'day' ? '오늘의 AI 체험 한도에 도달했어요. 화면 주문을 이용해 주세요.' : '이 매장의 이번 달 AI 사용 한도에 도달했어요. 화면 주문을 이용해 주세요.' };
  return { ok: true };
}
