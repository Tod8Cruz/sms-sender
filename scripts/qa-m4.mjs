// M4-QA 통합 하니스 (크레딧/충전). 테스트 전용 — 실발송 없음.
// - DB 불변식: 차감 가드(잔액부족 차단)/환불/충전/관리자 조정(GREATEST 하한)
//   → credit.ts 의 SQL을 동일하게 재현해 검증한다.
// - billing 렌더: 잔액/충전 패키지/결제버튼/크레딧 변동 내역
// - M4-1: 가입 무료 100 크레딧 지급 흔적(grant tx) 검증
import dotenv from "dotenv";
dotenv.config();
import postgres from "postgres";
import { SignJWT } from "jose";

const results = [];
const check = (name, cond, extra = "") =>
  results.push(`${cond ? "PASS" : "FAIL"}: ${name}${extra ? " — " + extra : ""}`);

async function tryFetch(url, opts) {
  try {
    const res = await fetch(url, opts);
    const text = await res.text();
    return { ok: true, status: res.status, text };
  } catch (e) {
    return { ok: false, status: 0, text: String(e) };
  }
}

const sql = postgres(process.env.DATABASE_URL_LOCAL, { prepare: false });

// credit.ts 와 동일한 SQL 재현 -------------------------------------------------
async function deduct(uid, amount, ref) {
  const rows = await sql`
    update credit_accounts set balance = balance - ${amount}
    where user_id = ${uid} and balance >= ${amount} returning balance`;
  if (rows.length === 0) return false;
  await sql`insert into credit_transactions (user_id, type, amount, ref)
    values (${uid}, 'deduct', ${-amount}, ${ref})`;
  return true;
}
async function refund(uid, amount, ref) {
  await sql`update credit_accounts set balance = balance + ${amount} where user_id = ${uid}`;
  await sql`insert into credit_transactions (user_id, type, amount, ref)
    values (${uid}, 'refund', ${amount}, ${ref})`;
}
async function charge(uid, amount, ref) {
  await sql`update credit_accounts set balance = balance + ${amount} where user_id = ${uid}`;
  await sql`insert into credit_transactions (user_id, type, amount, ref)
    values (${uid}, 'charge', ${amount}, ${ref})`;
}
async function adjust(uid, delta, ref) {
  const [r] = await sql`
    update credit_accounts set balance = GREATEST(balance + ${delta}, 0)
    where user_id = ${uid} returning balance`;
  await sql`insert into credit_transactions (user_id, type, amount, ref)
    values (${uid}, ${delta > 0 ? "grant" : "deduct"}, ${delta}, ${ref})`;
  return r.balance;
}
const balanceOf = async (uid) => {
  const [a] = await sql`select balance from credit_accounts where user_id = ${uid}`;
  return a?.balance ?? null;
};

// ---- 0) 테스트 사용자 + 알려진 잔액 ----
const users = await sql`select id, email, role from users order by id`;
const target = users.find((u) => u.role === "user") ?? users[0];
await sql`insert into credit_accounts (user_id, balance) values (${target.id}, 5)
  on conflict (user_id) do update set balance = 5`;
check("테스트 사용자 준비", Boolean(target), `user=${target?.email}`);

// ---- 1) 차감 가드: 잔액 부족 차단 (M4-2) ----
const blocked = await deduct(target.id, 6, "qa:over");
check("잔액부족(5<6) 차감 차단", blocked === false, `blocked=${blocked}`);
check("차단 후 잔액 불변(5)", (await balanceOf(target.id)) === 5);

// ---- 2) 차감 성공 (M4-2) ----
const ok = await deduct(target.id, 5, "qa:exact");
check("충분(5>=5) 차감 성공", ok === true);
check("차감 후 잔액 0", (await balanceOf(target.id)) === 0);

// ---- 3) 환불 (M4-3) ----
await refund(target.id, 2, "qa:refund");
check("환불 +2 → 잔액 2", (await balanceOf(target.id)) === 2);

// ---- 4) 충전 (M4-5) ----
await charge(target.id, 100, "qa:charge");
check("충전 +100 → 잔액 102", (await balanceOf(target.id)) === 102);

// ---- 5) 관리자 조정 + GREATEST 하한 (M4-6) ----
const b1 = await adjust(target.id, -10, "qa:adj");
check("조정 -10 → 잔액 92", b1 === 92);
const b2 = await adjust(target.id, -1000, "qa:floor");
check("조정 하한(음수 방지) → 잔액 0", b2 === 0);

// ---- 6) 거래 로그 기록 확인 (M4-4 데이터) ----
const types = (
  await sql`select distinct type from credit_transactions where user_id = ${target.id}`
).map((r) => r.type);
for (const t of ["deduct", "refund", "charge"]) {
  check(`거래 로그 type '${t}' 기록`, types.includes(t));
}

// ---- 7) 가입 무료 100 크레딧 지급 흔적 (M4-1) ----
const [grant] = await sql`
  select amount from credit_transactions
  where type='grant' and ref='signup_free_grant' and amount=100 limit 1`;
check("가입 무료 100 grant tx 존재", Boolean(grant), grant ? `amount=${grant.amount}` : "none");

// ---- 8) billing 렌더 (HTTP) ----
const secret = new TextEncoder().encode(process.env.SESSION_SECRET);
const token = await new SignJWT({ userId: target.id, role: target.role })
  .setProtectedHeader({ alg: "HS256" })
  .setIssuedAt()
  .setExpirationTime("604800s")
  .sign(secret);
const cookie = `session=${token}`;

let base = null;
for (const p of [3100, 3000, 3002, 3001]) {
  const r = await tryFetch(`http://localhost:${p}/login`);
  if (r.ok && (r.status === 200 || r.status === 307)) {
    base = `http://localhost:${p}`;
    break;
  }
}
check("dev 서버 응답", Boolean(base), base ?? "not found");

if (base) {
  const H = { headers: { Cookie: cookie } };
  const bill = await tryFetch(`${base}/billing`, H);
  check("/billing 200", bill.status === 200, `status=${bill.status}`);
  check("/billing 현재 잔액 표시", bill.text.includes("현재 잔액"));
  for (const kw of ["스타터", "베이직", "프로", "맥스"]) {
    check(`/billing 패키지 '${kw}'`, bill.text.includes(kw));
  }
  check("/billing 결제 버튼", bill.text.includes("결제하기"));
  check("/billing 크레딧 변동 내역", bill.text.includes("크레딧 변동 내역"));
  for (const kw of ["충전", "차감", "환불"]) {
    check(`/billing 로그 배지 '${kw}'`, bill.text.includes(kw));
  }

  // 관리자 페이지: 사용자 크레딧 관리 섹션 (admin 쿠키)
  const admin = users.find((u) => u.role === "admin");
  if (admin) {
    const at = await new SignJWT({ userId: admin.id, role: admin.role })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("604800s")
      .sign(secret);
    const ar = await tryFetch(`${base}/admin`, {
      headers: { Cookie: `session=${at}` },
    });
    check("/admin 사용자 크레딧 관리 섹션", ar.text.includes("사용자 크레딧 관리"));
  }
}

await sql.end();

console.log("\n========= M4-QA 결과 =========");
for (const r of results) console.log(r);
const fails = results.filter((r) => r.startsWith("FAIL"));
console.log(`\n총 ${results.length}건 / 실패 ${fails.length}건`);
console.log(fails.length === 0 ? "RESULT=ALL_PASS" : "RESULT=HAS_FAIL");
