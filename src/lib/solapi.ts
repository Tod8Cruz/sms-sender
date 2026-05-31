import "server-only";
import crypto from "node:crypto";
import type { MessageType } from "@/lib/message";
import { normalizePhone } from "@/lib/message";

// ---------------------------------------------------------------------------
// Solapi 그룹 발송(send-many) 클라이언트. PRD §4.5
//   - 서버에서만 SOLAPI_API_KEY / SOLAPI_API_SECRET 사용 (클라이언트 노출 금지).
//   - 실발송은 다음 조건을 "모두" 만족할 때만 일어난다:
//       1) SOLAPI_API_KEY 와 SOLAPI_API_SECRET 가 둘 다 설정됨
//       2) SMS_LIVE_SEND=true 가 명시적으로 설정됨 (실발송 스위치)
//     → 둘 중 하나라도 빠지면 키가 .env 에 들어 있어도 무조건 mock 모드로 동작:
//       실제 발송 없이 전부 "접수 성공"으로 시뮬레이션한다. PRD M3-QA 참고.
//   - 테스트/개발 중 실수로 실제 문자가 나가는 것을 막기 위한 이중 안전장치.
//     자세한 내용은 AGENTS.md "테스트 중 실제 문자 발송 절대 금지" 참고.
// ---------------------------------------------------------------------------

const API_BASE = "https://api.solapi.com";

export interface SolapiRecipient {
  to: string;
  text: string;
}

/** 발송 모드: test=mock(실발송 안 함), live=실제 Solapi 호출. */
export type SendMode = "test" | "live";

export interface SolapiSendResult {
  mode: SendMode;
  /**
   * 성공 판정 기준. live 모드에서 Solapi가 **정상 응답(2xx + groupId)** 을
   * 반환했는지. true 라야 "실발송 성공"으로 본다.
   * - test(mock) 모드에서는 항상 false (실제 응답이 아니므로). 테스트 성공 여부는 mode 로 구분.
   * - live 인데 HTTP 오류(401 등)/네트워크 오류면 false + reason.
   */
  responded: boolean;
  groupId: string | null;
  /** responded=false 일 때의 사유(HTTP 상태/네트워크 오류 등). */
  reason?: string;
  /** 수신번호별 접수 결과. ok=false 인 건은 호출부에서 환불/실패 처리. */
  results: { to: string; ok: boolean; messageId: string | null; reason?: string }[];
}

function hasKeys(): boolean {
  return Boolean(process.env.SOLAPI_API_KEY && process.env.SOLAPI_API_SECRET);
}

/**
 * 실발송(라이브) 스위치. 키가 모두 있어도 SMS_LIVE_SEND=true 가 명시적으로
 * 설정되지 않으면 false → mock 모드로 강제. 테스트 중 실문자 발송 방지용.
 */
function liveSendEnabled(): boolean {
  return process.env.SMS_LIVE_SEND?.trim().toLowerCase() === "true";
}

/** 실제 발송 조건: 키가 모두 있고 + 라이브 스위치가 켜져 있을 때만. */
function shouldSendLive(): boolean {
  return hasKeys() && liveSendEnabled();
}

/** Solapi HMAC-SHA256 인증 헤더 생성. */
function authHeader(): string {
  const key = process.env.SOLAPI_API_KEY as string;
  const secret = process.env.SOLAPI_API_SECRET as string;
  const date = new Date().toISOString();
  const salt = crypto.randomBytes(32).toString("hex");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(date + salt)
    .digest("hex");
  return `HMAC-SHA256 apiKey=${key}, date=${date}, salt=${salt}, signature=${signature}`;
}

export async function sendMany(params: {
  from: string;
  type: MessageType;
  subject?: string | null;
  recipients: SolapiRecipient[];
}): Promise<SolapiSendResult> {
  const { from, type, subject, recipients } = params;
  const stamp = Date.now();

  // --- test(mock) 모드: 실발송 조건(키 + SMS_LIVE_SEND=true)을 만족하지 않으면
  //     실제 발송하지 않고 전부 접수 성공으로 시뮬레이션. responded=false(실응답 아님). ---
  if (!shouldSendLive()) {
    return {
      mode: "test",
      responded: false,
      groupId: `mock_${stamp}`,
      results: recipients.map((r, i) => ({
        to: r.to,
        ok: true,
        messageId: `mock_${stamp}_${i}`,
      })),
    };
  }

  const fromDigits = normalizePhone(from);
  const body = {
    messages: recipients.map((r) => ({
      to: normalizePhone(r.to),
      from: fromDigits,
      text: r.text,
      type,
      ...(subject ? { subject } : {}),
    })),
  };

  try {
    const res = await fetch(`${API_BASE}/messages/v4/send-many/detail`, {
      method: "POST",
      headers: {
        Authorization: authHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const json = (await res.json()) as {
      groupInfo?: { groupId?: string };
      failedMessageList?: { to?: string; statusMessage?: string }[];
    };

    const groupId = json.groupInfo?.groupId ?? null;

    // HTTP 오류이거나 groupId가 없으면 "정상 응답/접수 실패" → responded=false.
    if (!res.ok || !groupId) {
      const reason = !res.ok ? `Solapi 응답 오류 (HTTP ${res.status})` : "Solapi 접수 실패 (groupId 없음)";
      return {
        mode: "live",
        responded: false,
        groupId,
        reason,
        results: recipients.map((r) => ({
          to: r.to,
          ok: false,
          messageId: null,
          reason,
        })),
      };
    }

    const failedSet = new Map<string, string>();
    for (const f of json.failedMessageList ?? []) {
      if (f.to) failedSet.set(normalizePhone(f.to), f.statusMessage ?? "접수 실패");
    }

    // 정상 응답(2xx + groupId) 수신 → responded=true = 실발송 성공.
    return {
      mode: "live",
      responded: true,
      groupId,
      results: recipients.map((r, i) => {
        const reason = failedSet.get(normalizePhone(r.to));
        return {
          to: r.to,
          ok: !reason,
          messageId: reason ? null : `${groupId}_${i}`,
          ...(reason ? { reason } : {}),
        };
      }),
    };
  } catch (err) {
    // 네트워크 오류 등 → Solapi 응답 자체를 못 받음 → responded=false.
    const reason = err instanceof Error ? err.message : "네트워크 오류";
    return {
      mode: "live",
      responded: false,
      groupId: null,
      reason: `Solapi 응답 없음 (${reason})`,
      results: recipients.map((r) => ({
        to: r.to,
        ok: false,
        messageId: null,
        reason,
      })),
    };
  }
}
