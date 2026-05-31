"use server";

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { senderNumbers, messages, messageRecipients } from "@/db/schema";
import { requireUser, getCreditBalance } from "@/lib/dal";
import {
  detectType,
  resolveTokens,
  applyAd,
  creditCost,
  isValidPhone,
  normalizePhone,
  type MessageType,
} from "@/lib/message";
import { sendMany } from "@/lib/solapi";
import { deductCredits, refundCredits } from "@/lib/credit";

export interface SendRecipientInput {
  name?: string | null;
  phone: string;
  className?: string | null;
  grade?: string | null;
  age?: number | null;
}

export interface SendInput {
  senderNumberId: number;
  body: string;
  title?: string | null;
  isAd: boolean;
  recipients: SendRecipientInput[];
}

export type SendResult =
  | {
      ok: true;
      messageId: number;
      type: MessageType;
      total: number;
      success: number;
      fail: number;
      /** 실제 차감된 크레딧(성공분 = 전체차감 − 실패환불). */
      creditUsed: number;
      /** 접수 실패분 자동 환불액. */
      creditRefunded: number;
      /** 발송 후 잔여 크레딧. */
      balanceAfter: number;
      /** test=mock(테스트 성공) / live=실발송. */
      mode: "test" | "live";
      /** live에서 Solapi 정상 응답(접수) 수신 여부 = 실발송 성공 기준. test에서는 false. */
      responded: boolean;
      /** responded=false(실발송 실패) 시 사유. */
      reason?: string;
    }
  | { ok: false; error: string };

/** 잔액 부족 시 트랜잭션 롤백용 내부 에러. */
class InsufficientCreditsError extends Error {}

/**
 * 즉시 발송. PRD §4.5 / M3-6 / M4-2·3
 * - 게이트: 승인완료 발신번호 + 수신자≥1 + 본문 존재 + 크레딧 충분
 * - 수신자별 치환문구 적용 → Solapi 그룹 발송(send-many) → 결과 집계
 * - 크레딧: 메시지 생성과 같은 트랜잭션에서 전체 차감(부족 시 롤백+차단) →
 *   접수 실패분 자동 환불. live인데 Solapi 응답 미수신이면 전원 실패 → 전액 환불.
 */
export async function sendMessage(input: SendInput): Promise<SendResult> {
  const user = await requireUser();

  const body = (input.body ?? "").trim();
  if (!body) return { ok: false, error: "메시지 내용을 입력해 주세요." };

  // 발신번호 게이트: 본인 소유 + 승인완료여야 함
  const [sender] = await db
    .select({ id: senderNumbers.id, number: senderNumbers.number, status: senderNumbers.status })
    .from(senderNumbers)
    .where(
      and(
        eq(senderNumbers.id, input.senderNumberId),
        eq(senderNumbers.userId, user.id)
      )
    )
    .limit(1);

  if (!sender) return { ok: false, error: "발신번호를 찾을 수 없습니다." };
  if (sender.status !== "approved")
    return { ok: false, error: "승인완료된 발신번호로만 발송할 수 있습니다." };

  // 수신자 정규화 + 유효성 + 중복 제거(번호 기준)
  const seen = new Set<string>();
  const recipients = (input.recipients ?? []).filter((r) => {
    if (!isValidPhone(r.phone)) return false;
    const key = normalizePhone(r.phone);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (recipients.length === 0)
    return { ok: false, error: "유효한 수신자가 없습니다." };

  // 본문(광고 접두 포함) 기준으로 유형 판별. 이미지(MMS)는 v1 미지원.
  const composed = applyAd(body, input.isAd);
  const type = detectType(composed, 0);
  const title = type === "LMS" ? (input.title ?? null) : null;
  const cost = creditCost(type, recipients.length);

  // 수신자별 치환 본문 생성
  const resolved = recipients.map((r) => ({
    to: r.phone,
    name: r.name ?? null,
    text: applyAd(
      resolveTokens(body, {
        name: r.name,
        className: r.className,
        grade: r.grade,
        age: r.age,
      }),
      input.isAd
    ),
  }));

  // 메시지 생성 + 전체 차감을 한 트랜잭션으로. 잔액 부족 시 롤백되어 메시지도 안 생긴다. (M4-2)
  let msgId: number;
  try {
    msgId = await db.transaction(async (tx) => {
      const [msg] = await tx
        .insert(messages)
        .values({
          userId: user.id,
          senderNumberId: sender.id,
          type,
          title,
          body: composed,
          isAd: input.isAd,
          status: "sending",
          recipientCount: recipients.length,
          creditUsed: cost,
        })
        .returning({ id: messages.id });

      const ok = await deductCredits(tx, user.id, cost, `message:${msg.id}`);
      if (!ok) throw new InsufficientCreditsError();
      return msg.id;
    });
  } catch (err) {
    if (err instanceof InsufficientCreditsError) {
      return {
        ok: false,
        error: `크레딧이 부족합니다. (필요 ${cost}) 충전 후 다시 시도해 주세요.`,
      };
    }
    throw err;
  }

  // Solapi 발송 (키 없거나 SMS_LIVE_SEND!=true 이면 test/mock)
  const result = await sendMany({
    from: sender.number,
    type,
    subject: title,
    recipients: resolved.map((r) => ({ to: r.to, text: r.text })),
  });

  const byPhone = new Map(result.results.map((r) => [normalizePhone(r.to), r]));

  let success = 0;
  let fail = 0;
  const rows = resolved.map((r) => {
    const res = byPhone.get(normalizePhone(r.to));
    const ok = res?.ok ?? false;
    if (ok) success += 1;
    else fail += 1;
    return {
      messageId: msgId,
      name: r.name,
      phone: r.to,
      resolvedBody: r.text,
      status: (ok ? "sent" : "failed") as "sent" | "failed",
      solapiMessageId: res?.messageId ?? null,
    };
  });

  // 접수 실패분 자동 환불(실패 건수 × 가중치). live 미응답이면 전원 실패 → 전액 환불. (M4-3)
  const refund = fail > 0 ? creditCost(type, fail) : 0;
  const netUsed = cost - refund;

  // 메시지 상태 판정.
  // - live인데 Solapi 정상 응답을 못 받음(responded=false) → 발송 실패.
  // - 그 외엔 접수 결과로 판정(전건 실패면 failed, 그 외 sent).
  // (test/mock도 sent로 기록하되, solapiGroupId의 'mock_' 접두로 테스트 발송임을 구분.)
  const liveFailed = result.mode === "live" && !result.responded;
  const status = liveFailed || success === 0 ? "failed" : "sent";

  await db.transaction(async (tx) => {
    await tx.insert(messageRecipients).values(rows);
    if (refund > 0) {
      await refundCredits(tx, user.id, refund, `message:${msgId}:fail`);
    }
    await tx
      .update(messages)
      .set({
        status,
        successCount: success,
        failCount: fail,
        creditUsed: netUsed, // 실제 차감(성공분)으로 정정
        solapiGroupId: result.groupId,
      })
      .where(eq(messages.id, msgId));
  });

  const balanceAfter = await getCreditBalance(user.id);

  return {
    ok: true,
    messageId: msgId,
    type,
    total: recipients.length,
    success,
    fail,
    creditUsed: netUsed,
    creditRefunded: refund,
    balanceAfter,
    mode: result.mode,
    responded: result.responded,
    ...(result.reason ? { reason: result.reason } : {}),
  };
}
