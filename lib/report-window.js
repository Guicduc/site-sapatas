// Janela de datas unica dos relatorios do admin (/admin/relatorios). Funcao pura, sem
// dependencias: o horario de Brasilia e fixo em UTC-3 desde 2019 (sem horario de verao).
// A janela cobre `days` dias-calendario de Brasilia, do inicio do primeiro dia ate `now`,
// para que cartoes, graficos diarios e "Origem das vendas" contem exatamente os mesmos pedidos.

const DAY_MS = 24 * 60 * 60 * 1000;
const SAO_PAULO_OFFSET_MS = -3 * 60 * 60 * 1000;

export const REPORT_TIME_ZONE = "America/Sao_Paulo";
export const DEFAULT_REPORT_WINDOW_DAYS = 30;

export function buildReportWindow({ now = new Date(), days = DEFAULT_REPORT_WINDOW_DAYS } = {}) {
  const end = toValidDate(now) || new Date();
  const length = Math.max(1, Math.round(Number(days)) || DEFAULT_REPORT_WINDOW_DAYS);
  const todayStartMs = startOfSaoPauloDayMs(end);
  const startMs = todayStartMs - (length - 1) * DAY_MS;

  return {
    days: length,
    startsAt: new Date(startMs),
    endsAt: end,
    startDateKey: saoPauloDateKey(new Date(startMs)),
    endDateKey: saoPauloDateKey(end)
  };
}

export function isInReportWindow(value, window) {
  const date = toValidDate(value);
  if (!date || !window) return false;
  const time = date.getTime();
  return time >= window.startsAt.getTime() && time <= window.endsAt.getTime();
}

// "AAAA-MM-DD" do dia de Brasilia em que o instante cai.
export function saoPauloDateKey(value) {
  const date = toValidDate(value);
  if (!date) return "";
  return new Date(date.getTime() + SAO_PAULO_OFFSET_MS).toISOString().slice(0, 10);
}

function startOfSaoPauloDayMs(date) {
  const shifted = date.getTime() + SAO_PAULO_OFFSET_MS;
  const dayStartShifted = Math.floor(shifted / DAY_MS) * DAY_MS;
  return dayStartShifted - SAO_PAULO_OFFSET_MS;
}

function toValidDate(value) {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
