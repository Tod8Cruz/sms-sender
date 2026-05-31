"use client";

import { useMemo, useState, useTransition, type ChangeEvent } from "react";
import Link from "next/link";
import { Search, Upload, Users, X, Send as SendIcon } from "lucide-react";
import type { ApiClass, ApiStudent } from "@/lib/students";
import {
  countBytes,
  detectType,
  resolveTokens,
  applyAd,
  creditCost,
  isValidPhone,
  normalizePhone,
  TOKENS,
} from "@/lib/message";
import { CREDIT_UNIT_PRICE_KRW } from "@/lib/constants";
import { sendMessage, type SendResult } from "./actions";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Recipient = {
  key: string; // 정규화된 번호 (중복 제거 키)
  name: string | null;
  phone: string;
  className: string | null;
  grade: string | null;
  age: number | null;
};

type Tab = "individual" | "class" | "upload";

export function SendClient({
  senders,
  classes,
  balance,
  apiError,
}: {
  senders: { id: number; number: string }[];
  classes: ApiClass[];
  balance: number;
  apiError: string | null;
}) {
  const classMap = useMemo(
    () => new Map(classes.map((c) => [c.id, c])),
    [classes]
  );

  const [senderId, setSenderId] = useState(senders[0]?.id ?? 0);
  const [tab, setTab] = useState<Tab>("individual");
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [body, setBody] = useState("");
  const [title, setTitle] = useState("");
  const [isAd, setIsAd] = useState(false);

  // 발송 후 잔액을 즉시 반영하기 위한 로컬 상태(서버 응답의 balanceAfter로 갱신). PRD §4.7
  const [balanceState, setBalanceState] = useState(balance);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<SendResult | null>(null);

  // ---- 수신자 추가/제거 (번호 기준 중복 제거) ----
  function addRecipients(list: Recipient[]) {
    setRecipients((prev) => {
      const map = new Map(prev.map((r) => [r.key, r]));
      for (const r of list) {
        if (isValidPhone(r.phone)) map.set(r.key, r);
      }
      return Array.from(map.values());
    });
  }
  function removeRecipient(key: string) {
    setRecipients((prev) => prev.filter((r) => r.key !== key));
  }
  function studentToRecipient(s: ApiStudent): Recipient {
    const cls = classMap.get(s.classId);
    return {
      key: normalizePhone(s.parentPhone),
      name: s.name,
      phone: s.parentPhone,
      className: cls?.name ?? null,
      grade: cls?.grade ?? null,
      age: s.age,
    };
  }

  // ---- 메시지 유형/바이트/요약 ----
  const composed = applyAd(body, isAd);
  const bytes = countBytes(composed);
  const type = detectType(composed, 0);
  const cost = creditCost(type, recipients.length);
  const afterBalance = balanceState - cost;

  // ---- 미리보기 (첫 수신자 기준) ----
  const previewRecipient = recipients[0];
  const previewText = previewRecipient
    ? applyAd(
        resolveTokens(body, {
          name: previewRecipient.name,
          className: previewRecipient.className,
          grade: previewRecipient.grade,
          age: previewRecipient.age,
        }),
        isAd
      )
    : applyAd(body, isAd);

  const canSend =
    senderId > 0 && recipients.length > 0 && body.trim().length > 0 && !pending;

  function insertToken(token: string) {
    setBody((b) => (b ? `${b}${token}` : token));
  }

  function doSend() {
    setResult(null);
    startTransition(async () => {
      const res = await sendMessage({
        senderNumberId: senderId,
        body,
        title: title || null,
        isAd,
        recipients: recipients.map((r) => ({
          name: r.name,
          phone: r.phone,
          className: r.className,
          grade: r.grade,
          age: r.age,
        })),
      });
      setResult(res);
      if (res.ok) {
        setRecipients([]);
        setBalanceState(res.balanceAfter);
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* 좌측: 수신자 선택 + 메시지 작성 */}
      <div className="space-y-6 lg:col-span-2">
        {/* 발신번호 선택 */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">발신번호</CardTitle>
          </CardHeader>
          <CardContent>
            <select
              value={senderId}
              onChange={(e) => setSenderId(Number(e.target.value))}
              className="w-full rounded-md border border-[var(--border,#e5e7eb)] bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring,#94a3b8)]"
            >
              {senders.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.number}
                </option>
              ))}
            </select>
          </CardContent>
        </Card>

        {/* 수신자 선택 3탭 */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">수신자 선택</CardTitle>
            <CardDescription>
              개인별 · 반별 · 직접 업로드 (중복 번호는 자동 제거)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-4 flex gap-1 rounded-md bg-[var(--muted,#f1f5f9)] p-1 text-sm">
              {(
                [
                  ["individual", "개인별", Search],
                  ["class", "반별", Users],
                  ["upload", "직접 업로드", Upload],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-1.5 rounded px-3 py-1.5 transition",
                    tab === key
                      ? "bg-[var(--background,#fff)] font-medium shadow-sm"
                      : "text-[var(--muted-foreground,#64748b)]"
                  )}
                >
                  <Icon className="size-3.5" /> {label}
                </button>
              ))}
            </div>

            {apiError && tab !== "upload" ? (
              <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                학생 API를 불러오지 못했습니다: {apiError}
              </p>
            ) : tab === "individual" ? (
              <IndividualTab
                onAdd={(students) =>
                  addRecipients(students.map(studentToRecipient))
                }
              />
            ) : tab === "class" ? (
              <ClassTab
                classes={classes}
                onAdd={(students) =>
                  addRecipients(students.map(studentToRecipient))
                }
              />
            ) : (
              <UploadTab onAdd={addRecipients} />
            )}
          </CardContent>
        </Card>

        {/* 메시지 작성 */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">메시지 작성</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {type === "LMS" && (
              <div className="space-y-1.5">
                <Label htmlFor="title">제목 (LMS)</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="장문 메시지 제목"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <Label htmlFor="body">내용</Label>
                {TOKENS.map((t) => (
                  <button
                    key={t.token}
                    type="button"
                    onClick={() => insertToken(t.token)}
                    className="rounded border border-[var(--border,#e5e7eb)] px-1.5 py-0.5 text-xs text-[var(--muted-foreground,#64748b)] hover:bg-[var(--muted,#f1f5f9)]"
                  >
                    {t.token}
                  </button>
                ))}
              </div>
              <Textarea
                id="body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="안녕하세요 #이름 학부모님, ..."
                className="min-h-32"
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isAd}
                onChange={(e) => setIsAd(e.target.checked)}
              />
              광고성 메시지 (광고) 접두 + 무료수신거부 자동 삽입
            </label>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground,#64748b)]">
              <Badge variant={type === "SMS" ? "secondary" : "default"}>
                {type}
              </Badge>
              <span>
                {bytes} byte
                {type === "SMS" ? " / 90 byte" : ""}
              </span>
              <span>· 수신자 {recipients.length}명</span>
            </div>
          </CardContent>
        </Card>

        {/* 미리보기 */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">미리보기</CardTitle>
            <CardDescription>
              {previewRecipient
                ? `첫 수신자(${previewRecipient.name ?? previewRecipient.phone}) 기준 치환 적용`
                : "수신자를 추가하면 치환 결과가 표시됩니다"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border bg-[var(--muted,#f8fafc)] p-4 text-sm whitespace-pre-wrap">
              {previewText || (
                <span className="text-[var(--muted-foreground,#94a3b8)]">
                  내용을 입력하세요
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 우측: 선택 요약 + 발송 */}
      <div className="space-y-6">
        {/* 선택된 수신자 */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">선택 수신자</CardTitle>
              {recipients.length > 0 && (
                <button
                  type="button"
                  onClick={() => setRecipients([])}
                  className="text-xs text-[var(--muted-foreground,#64748b)] hover:underline"
                >
                  전체 삭제
                </button>
              )}
            </div>
            <CardDescription>총 {recipients.length}명</CardDescription>
          </CardHeader>
          <CardContent className="max-h-64 space-y-1.5 overflow-y-auto">
            {recipients.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground,#94a3b8)]">
                선택된 수신자가 없습니다.
              </p>
            ) : (
              recipients.map((r) => (
                <div
                  key={r.key}
                  className="flex items-center justify-between rounded border px-2.5 py-1.5 text-sm"
                >
                  <span className="truncate">
                    {r.name ?? "이름없음"}
                    <span className="ml-1.5 text-xs text-[var(--muted-foreground,#94a3b8)]">
                      {r.phone}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRecipient(r.key)}
                    className="text-[var(--muted-foreground,#94a3b8)] hover:text-red-500"
                    aria-label="삭제"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* 발송 요약 */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">발송 요약</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="발송 유형" value={type} />
            <Row label="수신자 수" value={`${recipients.length}명`} />
            <Row
              label="차감 크레딧"
              value={`${cost} (≈ ${(cost * CREDIT_UNIT_PRICE_KRW).toLocaleString()}원)`}
            />
            <Row label="현재 잔액" value={`${balanceState.toLocaleString()}`} />
            <Row label="발송 후 잔액" value={`${afterBalance.toLocaleString()}`} />
            {cost > balanceState && (
              <p className="rounded bg-red-50 p-2 text-xs text-red-700">
                잔액이 부족합니다. 충전 후 발송하세요.
              </p>
            )}

            <Button
              className="mt-2 w-full"
              disabled={!canSend || cost > balanceState}
              onClick={doSend}
            >
              <SendIcon className="size-4" />
              {pending ? "발송 중..." : "즉시 발송"}
            </Button>

            {result && !result.ok && (
              <p className="rounded bg-red-50 p-2 text-xs text-red-700">
                {result.error}
              </p>
            )}
            {result && result.ok && <SendOutcome result={result} />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[var(--muted-foreground,#64748b)]">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

// 발송 결과 표시: 테스트 성공 / 실발송 성공 / 실발송 실패 3분기.
// 성공 기준 = Solapi 정상 응답(responded=true). mode=test 는 "테스트 성공"으로 구분.
// 크레딧 차감/환불/잔여(M4)도 함께 노출.
function SendOutcome({
  result,
}: {
  result: Extract<SendResult, { ok: true }>;
}) {
  const detail = (
    <>
      <p className="mt-1">
        성공 {result.success} · 실패 {result.fail} · 차감 {result.creditUsed}
        {result.creditRefunded > 0 ? ` · 환불 ${result.creditRefunded}` : ""}
      </p>
      <p className="mt-1">잔여 크레딧 {result.balanceAfter.toLocaleString()}</p>
      <Link
        href={`/history/${result.messageId}`}
        className="mt-1 inline-block underline"
      >
        발송 내역 보기
      </Link>
    </>
  );

  // 1) 테스트(mock) 성공 — 실제 발송 안 됨
  if (result.mode === "test") {
    return (
      <div className="rounded bg-sky-50 p-3 text-xs text-sky-800">
        <p className="font-medium">🧪 테스트 성공 — 실제 발송 안 됨 (mock)</p>
        <p className="mt-1 text-sky-700">
          실발송하려면 SOLAPI 키 + <code>SMS_LIVE_SEND=true</code> 가 필요합니다.
        </p>
        {detail}
      </div>
    );
  }

  // 2) 실발송 실패 — Solapi 정상 응답을 받지 못함 (전액 환불됨)
  if (!result.responded) {
    return (
      <div className="rounded bg-red-50 p-3 text-xs text-red-700">
        <p className="font-medium">❌ 발송 실패 — Solapi 응답을 받지 못했습니다</p>
        {result.reason && <p className="mt-1">사유: {result.reason}</p>}
        {detail}
      </div>
    );
  }

  // 3) 실발송 성공 — Solapi 정상 응답(접수) 수신
  const partial = result.fail > 0;
  return (
    <div
      className={
        partial
          ? "rounded bg-amber-50 p-3 text-xs text-amber-800"
          : "rounded bg-emerald-50 p-3 text-xs text-emerald-800"
      }
    >
      <p className="font-medium">
        {partial
          ? "⚠️ 발송 완료 (일부 실패) — Solapi 접수됨"
          : "✅ 발송 성공 — Solapi 접수 완료"}
      </p>
      {detail}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 개인별 탭: 이름 검색 → 체크 추가
// ---------------------------------------------------------------------------
function IndividualTab({ onAdd }: { onAdd: (s: ApiStudent[]) => void }) {
  const [q, setQ] = useState("");
  const [students, setStudents] = useState<ApiStudent[]>([]);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);

  async function search() {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/students${q ? `?search=${encodeURIComponent(q)}` : ""}`
      );
      const json = await res.json();
      setStudents(json.data ?? []);
      setChecked(new Set());
    } finally {
      setLoading(false);
    }
  }

  function toggle(id: number) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function addChecked() {
    onAdd(students.filter((s) => checked.has(s.id)));
    setChecked(new Set());
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
          placeholder="이름으로 검색 (빈칸=전체)"
        />
        <Button type="button" variant="secondary" onClick={search}>
          검색
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-[var(--muted-foreground,#64748b)]">조회 중...</p>
      ) : students.length === 0 ? (
        <p className="text-sm text-[var(--muted-foreground,#94a3b8)]">
          검색 버튼을 눌러 학생을 조회하세요.
        </p>
      ) : (
        <>
          <div className="max-h-56 space-y-1 overflow-y-auto">
            {students.map((s) => (
              <label
                key={s.id}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-[var(--muted,#f1f5f9)]"
              >
                <input
                  type="checkbox"
                  checked={checked.has(s.id)}
                  onChange={() => toggle(s.id)}
                />
                <span className="flex-1">{s.name}</span>
                <span className="text-xs text-[var(--muted-foreground,#94a3b8)]">
                  {s.parentPhone}
                </span>
              </label>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            disabled={checked.size === 0}
            onClick={addChecked}
          >
            선택 {checked.size}명 추가
          </Button>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 반별 탭: 반 선택 → 반 전체 추가
// ---------------------------------------------------------------------------
function ClassTab({
  classes,
  onAdd,
}: {
  classes: ApiClass[];
  onAdd: (s: ApiStudent[]) => void;
}) {
  const [loading, setLoading] = useState<number | null>(null);

  async function addClass(classId: number) {
    setLoading(classId);
    try {
      const res = await fetch(`/api/students?classId=${classId}`);
      const json = await res.json();
      onAdd(json.data ?? []);
    } finally {
      setLoading(null);
    }
  }

  if (classes.length === 0) {
    return (
      <p className="text-sm text-[var(--muted-foreground,#94a3b8)]">
        반 목록이 없습니다.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {classes.map((c) => (
        <div
          key={c.id}
          className="flex items-center justify-between rounded border px-3 py-2 text-sm"
        >
          <div>
            <span className="font-medium">{c.name}</span>
            <span className="ml-2 text-xs text-[var(--muted-foreground,#94a3b8)]">
              {c.grade} · {c.studentCount}명
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={loading === c.id}
            onClick={() => addClass(c.id)}
          >
            {loading === c.id ? "추가 중..." : "반 전체 추가"}
          </Button>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 직접 업로드 탭: CSV 업로드 (이름, 전화번호)
// ---------------------------------------------------------------------------
function UploadTab({ onAdd }: { onAdd: (r: Recipient[]) => void }) {
  const [info, setInfo] = useState<string | null>(null);

  function parseCsv(text: string): Recipient[] {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const out: Recipient[] = [];
    for (const line of lines) {
      const cols = line
        .split(/[,\t;]/)
        .map((c) => c.trim().replace(/^"|"$/g, ""));
      // 헤더 행 스킵
      if (/이름|name/i.test(cols[0]) && /전화|번호|phone/i.test(cols[1] ?? "")) {
        continue;
      }
      let name: string | null = null;
      let phone: string | null = null;
      if (cols.length >= 2) {
        name = cols[0] || null;
        phone = cols[1];
      } else if (cols.length === 1) {
        phone = cols[0];
      }
      if (phone && isValidPhone(phone)) {
        out.push({
          key: normalizePhone(phone),
          name,
          phone,
          className: null,
          grade: null,
          age: null,
        });
      }
    }
    return out;
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsv(text);
    onAdd(parsed);
    setInfo(`${parsed.length}명 추가됨 (유효 번호 기준)`);
    e.target.value = "";
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-[var(--muted-foreground,#64748b)]">
        CSV 파일을 업로드하세요. 컬럼 순서: <b>이름, 전화번호</b> (헤더 행은 자동
        무시). 엑셀은 CSV로 저장 후 업로드하세요.
      </p>
      <Input type="file" accept=".csv,.txt" onChange={onFile} />
      {info && <p className="text-sm text-emerald-700">{info}</p>}
    </div>
  );
}
