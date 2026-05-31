// 발신번호 인증 관련 공용 상수/타입.
// ⚠️ 클라이언트 컴포넌트에서도 import하므로 여기서는 db/server-only 모듈을 import하지 않는다.

export type SenderStatus =
  | "unregistered"
  | "submitted"
  | "solapi_pending"
  | "approved"
  | "rejected";

/** 상태 한글 라벨. PRD §3.1 */
export const SENDER_STATUS_LABEL: Record<SenderStatus, string> = {
  unregistered: "미등록",
  submitted: "신청중",
  solapi_pending: "Solapi 심사중",
  approved: "승인완료",
  rejected: "반려",
};

type BadgeVariant = "secondary" | "warning" | "success" | "destructive" | "default";

/** 상태별 배지 색상. */
export const SENDER_STATUS_BADGE: Record<SenderStatus, BadgeVariant> = {
  unregistered: "secondary",
  submitted: "warning",
  solapi_pending: "warning",
  approved: "success",
  rejected: "destructive",
};

/** 관리자가 변경 가능한 상태(미등록 제외). */
export const ADMIN_ASSIGNABLE_STATUSES: SenderStatus[] = [
  "submitted",
  "solapi_pending",
  "approved",
  "rejected",
];

/** 서버 액션 폼 상태 (성공/에러 메시지). */
export type FormState = { error?: string; success?: string } | undefined;
