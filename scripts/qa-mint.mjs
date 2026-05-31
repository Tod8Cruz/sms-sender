// QA helper: 테스트 DB에서 사용자 1명을 골라 승인 발신번호+크레딧을 보장하고
// 세션 쿠키(JWT)를 발급한다. M3-QA용. (테스트 전용)
import dotenv from "dotenv";
dotenv.config();
import postgres from "postgres";
import { SignJWT } from "jose";

const url = process.env.DATABASE_URL_LOCAL;
const sql = postgres(url, { prepare: false });
const secret = new TextEncoder().encode(process.env.SESSION_SECRET);

const users = await sql`select id, email, role from users order by id`;
const target = users.find((u) => u.role === "user") ?? users[0];
if (!target) {
  console.error("NO_USERS");
  process.exit(2);
}

let [sn] = await sql`
  select id, status from sender_numbers
  where user_id=${target.id} and status='approved' limit 1`;
if (!sn) {
  [sn] = await sql`
    insert into sender_numbers (user_id, number, status, approved_at)
    values (${target.id}, '01099998888', 'approved', now())
    returning id, status`;
}

await sql`
  insert into credit_accounts (user_id, balance) values (${target.id}, 100)
  on conflict (user_id) do update set balance = greatest(credit_accounts.balance, 100)`;
const [acct] = await sql`select balance from credit_accounts where user_id=${target.id}`;

const token = await new SignJWT({ userId: target.id, role: target.role })
  .setProtectedHeader({ alg: "HS256" })
  .setIssuedAt()
  .setExpirationTime("604800s")
  .sign(secret);

console.log("COOKIE=session=" + token);
console.log("USERID=" + target.id);
console.log("EMAIL=" + target.email);
console.log("SENDERID=" + sn.id);
console.log("BALANCE=" + acct.balance);
await sql.end();
