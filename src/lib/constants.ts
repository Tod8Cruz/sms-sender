/** 신규 가입 시 무료 지급 크레딧 (SMS 1건 = 1크레딧). PRD §4.7 */
export const FREE_SIGNUP_CREDITS = 100;

/** 발송 유형별 크레딧 차감 가중치. PRD §4.7 */
export const CREDIT_WEIGHTS = {
  SMS: 1,
  LMS: 2,
  MMS: 2,
} as const;

/** SMS 단문 최대 바이트. 초과 시 LMS. PRD §4.4 */
export const SMS_MAX_BYTES = 90;

/** 참고용 단가(원) — 표시 전용. */
export const CREDIT_UNIT_PRICE_KRW = 9.9;

/**
 * 충전 패키지(목업). PRD §3.3 / §4.7 — 임시값(추후 확정).
 * credits = 기본 충전 크레딧, bonus = 보너스 크레딧, priceKrw = 목업 결제 금액(원).
 */
export const CREDIT_PACKAGES = [
  { id: "starter", label: "스타터", credits: 100, bonus: 0, priceKrw: 10_000 },
  { id: "basic", label: "베이직", credits: 500, bonus: 25, priceKrw: 50_000 },
  { id: "pro", label: "프로", credits: 1_000, bonus: 100, priceKrw: 100_000 },
  { id: "max", label: "맥스", credits: 3_000, bonus: 450, priceKrw: 300_000 },
] as const;

export type CreditPackageId = (typeof CREDIT_PACKAGES)[number]["id"];
