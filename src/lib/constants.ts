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
