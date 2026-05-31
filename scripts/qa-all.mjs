// M3-QA 통합 하니스 (curl 없이 Node fetch 사용). 테스트 전용.
// - 더미 학생 API(:4000) 기동 보장
// - 테스트 사용자에 승인 발신번호 + 크레딧 보장, 세션 쿠키 발급
// - dev 서버(:3000)에 인증/비인증 요청을 보내 라우트/렌더/게이트 검증
// - mock 발송 결과를 시드해 발송 내역(목록/상세) 렌더 검증
import dotenv from "dotenv";
dotenv.config();
import postgres from "postgres";
import { SignJWT } from "jose";
import { spawn } from "node:child_process";
import path from "node:path";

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

// ---- 1) 더미 학생 API 기동 보장 ----
let api = await tryFetch("http://localhost:4000/api/classes");
if (!api.ok) {
  const serverPath = path.resolve(process.cwd(), "..", "dummy-api-server", "server.js");
  const child = spawn("node", [serverPath], {
    env: { ...process.env, PORT: "4000" },
    detached: true,
    stdio: "ignore",
  });
  child.unref();
  for (let i = 0; i < 20 && !api.ok; i++) {
    await new Promise((r) => setTimeout(r, 300));
    api = await tryFetch("http://localhost:4000/api/classes");
  }
}
check("더미 학생 API /api/classes", api.ok && api.status === 200, `status=${api.status}`);
check("더미 API 데이터 포함", /햇님반|"count"/.test(api.text));

// ---- 2) DB 준비 + 쿠키 발급 ----
const sql = postgres(process.env.DATABASE_URL_LOCAL, { prepare: false });
const users = await sql`select id, email, role from users order by id`;
const target = users.find((u) => u.role === "user") ?? users[0];

let [sn] = await sql`
  select id from sender_numbers where user_id=${target.id} and status='approved' limit 1`;
if (!sn) {
  [sn] = await sql`
    insert into sender_numbers (user_id, number, status, approved_at)
    values (${target.id}, '01099998888', 'approved', now()) returning id`;
}
await sql`
  insert into credit_accounts (user_id, balance) values (${target.id}, 100)
  on conflict (user_id) do update set balance = greatest(credit_accounts.balance, 100)`;

const secret = new TextEncoder().encode(process.env.SESSION_SECRET);
const token = await new SignJWT({ userId: target.id, role: target.role })
  .setProtectedHeader({ alg: "HS256" })
  .setIssuedAt()
  .setExpirationTime("604800s")
  .sign(secret);
const cookie = `session=${token}`;
check("세션 쿠키 발급", Boolean(token), `user=${target.email} sender=${sn.id}`);

// ---- 3) dev 서버 포트 탐지 ----
// PORT 환경변수로 강제 지정 가능. 아니면 sms-sender 앱인지 검증하며 스캔.
// (같은 머신에 다른 Next 앱이 :3000 등에 떠 있을 수 있으므로 /login 200만으론 부족.
//  미인증 /api/classes 가 401 Unauthorized JSON 이면 우리 앱으로 확정.)
let base = null;
const ports = process.env.PORT ? [Number(process.env.PORT)] : [3002, 3001, 3000, 3003];
for (const p of ports) {
  const probe = await tryFetch(`http://localhost:${p}/api/classes`);
  if (probe.ok && probe.status === 401 && /Unauthorized/.test(probe.text)) {
    base = `http://localhost:${p}`;
    break;
  }
}
check("sms-sender dev 서버 확인", Boolean(base), base ?? "not found (sms-sender 앱이 안 떠 있음)");

if (base) {
  const H = { headers: { Cookie: cookie } };

  // 인증 페이지 렌더
  for (const p of ["/dashboard", "/students", "/send", "/history"]) {
    const r = await tryFetch(`${base}${p}`, H);
    check(`authed ${p} 200`, r.status === 200, `status=${r.status}`);
  }

  // API 프록시(인증)
  const cls = await tryFetch(`${base}/api/classes`, H);
  check("authed /api/classes 200", cls.status === 200, `status=${cls.status}`);
  check("/api/classes 데이터", /햇님반/.test(cls.text));

  const srch = await tryFetch(`${base}/api/students?search=${encodeURIComponent("민준")}`, H);
  check("authed /api/students?search 200", srch.status === 200, `status=${srch.status}`);
  check("검색 필터 동작(강민준)", /강민준/.test(srch.text), srch.text.slice(0, 120));

  // 비인증 게이트
  const noauth = await tryFetch(`${base}/api/students`);
  check("unauthed /api/students 차단", noauth.status === 307 || noauth.status === 401 || noauth.status === 302, `status=${noauth.status}`);

  // /send UI 키워드
  const send = await tryFetch(`${base}/send`, H);
  for (const kw of ["수신자 선택", "메시지 작성", "발송 요약"]) {
    check(`/send UI '${kw}'`, send.text.includes(kw));
  }

  // /students 테이블
  const stu = await tryFetch(`${base}/students`, H);
  for (const kw of ["학생 목록", "학부모 번호"]) {
    check(`/students '${kw}'`, stu.text.includes(kw));
  }

  // ---- 4) mock 발송 내역 시드 + 렌더 검증 ----
  const body = "(광고) 안녕하세요 학부모님, 수업 안내드립니다. 무료수신거부 080-000-0000";
  const [msg] = await sql`
    insert into messages
      (user_id, sender_number_id, type, title, body, is_ad, status,
       recipient_count, success_count, fail_count, credit_used, solapi_group_id)
    values (${target.id}, ${sn.id}, 'LMS', '수업 안내', ${body}, true, 'sent',
            3, 2, 1, 6, 'mock_qa_seed') returning id`;
  for (const r of [
    { n: "강민준", p: "010-1000-0001", s: "sent" },
    { n: "김서연", p: "010-1000-0002", s: "sent" },
    { n: "이도윤", p: "010-1000-0003", s: "failed" },
  ]) {
    await sql`insert into message_recipients (message_id, name, phone, resolved_body, status, solapi_message_id)
      values (${msg.id}, ${r.n}, ${r.p}, ${`${r.n} 학부모님께`}, ${r.s}, ${r.s === "sent" ? "mock_" + r.p : null})`;
  }

  const hist = await tryFetch(`${base}/history`, H);
  check("/history 목록에 발송건", hist.text.includes("수업 안내") && hist.text.includes("LMS"));

  const detail = await tryFetch(`${base}/history/${msg.id}`, H);
  check(`/history/${msg.id} 200`, detail.status === 200, `status=${detail.status}`);
  check("상세 수신자/마스킹/실패", detail.text.includes("강민준") && /010-\*{4}-0001/.test(detail.text) && detail.text.includes("수신자별 상태"));
}

// ---- 5) byte/유형 경계 (순수 로직) ----
const countBytes = (t) => { let b = 0; for (const c of t) b += c.charCodeAt(0) > 0x7f ? 2 : 1; return b; };
check("byte 경계 45한글=90=SMS", countBytes("가".repeat(45)) === 90 && !(countBytes("가".repeat(45)) > 90));
check("byte 경계 46한글=92=LMS", countBytes("가".repeat(46)) === 92 && countBytes("가".repeat(46)) > 90);

await sql.end();

console.log("\n========= M3-QA 결과 =========");
for (const r of results) console.log(r);
const fails = results.filter((r) => r.startsWith("FAIL"));
console.log(`\n총 ${results.length}건 / 실패 ${fails.length}건`);
console.log(fails.length === 0 ? "RESULT=ALL_PASS" : "RESULT=HAS_FAIL");
