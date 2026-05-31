// 메시지 바이트/유형/치환 계산. 클라이언트·서버 공용 (server-only import 금지). PRD §4.4
import { SMS_MAX_BYTES, CREDIT_WEIGHTS } from "@/lib/constants";

export type MessageType = "SMS" | "LMS" | "MMS";

/**
 * EUC-KR(CP949) 기준 바이트 수. 한글 등 비ASCII는 2바이트, ASCII는 1바이트.
 * 국내 문자 발송 유형 판별은 이 기준을 따른다.
 */
export function countBytes(text: string): number {
  let bytes = 0;
  for (const ch of text) {
    bytes += ch.charCodeAt(0) > 0x7f ? 2 : 1;
  }
  return bytes;
}

/** 발송 유형 자동 판별. 이미지가 있으면 MMS, 90byte 초과 시 LMS, 그 외 SMS. */
export function detectType(body: string, imageCount = 0): MessageType {
  if (imageCount > 0) return "MMS";
  return countBytes(body) > SMS_MAX_BYTES ? "LMS" : "SMS";
}

export interface TokenContext {
  name?: string | null;
  className?: string | null;
  grade?: string | null;
  age?: number | null;
}

/** 사용 가능한 치환 토큰 목록 (UI 버튼/안내용). PRD §4.4 */
export const TOKENS: { token: string; label: string }[] = [
  { token: "#이름", label: "이름" },
  { token: "#반", label: "반" },
  { token: "#학년", label: "학년" },
  { token: "#나이", label: "나이" },
];

/** 치환문구 적용: #이름 #반 #학년 #나이 → 수신자 데이터. */
export function resolveTokens(template: string, ctx: TokenContext): string {
  return template
    .replaceAll("#이름", ctx.name ?? "")
    .replaceAll("#반", ctx.className ?? "")
    .replaceAll("#학년", ctx.grade ?? "")
    .replaceAll("#나이", ctx.age != null ? String(ctx.age) : "");
}

export const AD_PREFIX = "(광고)";
export const AD_SUFFIX = "\n무료수신거부 080-000-0000";

/** 광고성 메시지면 (광고) 접두 + 무료수신거부 안내 자동 삽입. PRD §4.4 */
export function applyAd(body: string, isAd: boolean): string {
  if (!isAd) return body;
  return `${AD_PREFIX} ${body}${AD_SUFFIX}`;
}

/** 차감 크레딧 = 건수 × 유형 가중치 (SMS1/LMS2/MMS2). PRD §4.7 */
export function creditCost(type: MessageType, recipientCount: number): number {
  return CREDIT_WEIGHTS[type] * recipientCount;
}

/** 휴대폰/유선 번호 정규화: 숫자만 남긴다. */
export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

/** 유효한(국내) 전화번호인지 간단 검증: 숫자 9~11자리. */
export function isValidPhone(raw: string): boolean {
  const digits = normalizePhone(raw);
  return digits.length >= 9 && digits.length <= 11;
}
