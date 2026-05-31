# PROGRESS — 선생님 문자 발송 서비스

> 이 파일은 **마일스톤 진행 트래킹 + Resume용** 문서입니다.
> 새 세션 시작 시: 이 파일 + [PRD.md](PRD.md) 를 먼저 읽고 `현재 상태` → `다음 할 일`부터 이어서 진행하세요.
> 작업 완료할 때마다 체크박스(`[ ]`→`[x]`)와 `최근 업데이트`/`현재 상태`를 갱신하세요.
>
> **마일스톤 종료 규칙**: 각 마일스톤의 마지막 작업은 항상 `**Mx-QA**` — 해당 마일스톤 기능을 `/qa` 스킬로 검증하고, 발견된 버그를 수정해 **통과해야** 다음 마일스톤으로 넘어갑니다. QA 결과/수정 내역은 아래 `작업 로그`에 한 줄 남기세요.

---

## 📍 현재 상태 (Resume 지점)

- **진행 마일스톤**: M4 (크레딧/충전) ✅ 완료 (빌드 + QA 26/26 ALL PASS) → **M5 시작 대기**
- **최근 업데이트**: 2026-05-31
- **다음 할 일**: M5-1 (예약 발송 UI)부터 시작. ※ M4 잔여: ⓐ MMS 이미지 첨부 여전히 v1 미구현 ⓑ 충전은 **목업**(실 PG 없음 — `billing/actions.ts chargePackage` 앞단에 PG 승인만 끼우면 됨) ⓒ 발송 차감→실패 환불 통합 경로는 build+로직+불변식 QA로 검증(실클릭 브라우저 검증 권장). **작업은 워크트리 `../sms-sender-m4`(브랜치 `m4-credits`)에서 진행 — main 병합 필요.**
- **블로커/대기**: 없음. 크레딧 변동의 단일 진입점은 `lib/credit.ts`(deduct/refund/charge/adjust — 모두 잔액 갱신 + `credit_transactions` 로그). 차감은 `balance >= amount` 가드로 원자적 차단(음수 방지). 발송은 `lib/solapi.ts sendMany()` — 실발송은 **SOLAPI 키 + `SMS_LIVE_SEND=true`** 둘 다일 때만, 그 외 mock. 로컬 Docker Postgres:5433. QA 헬퍼: `scripts/qa-all.mjs`(M3), `scripts/qa-m4.mjs`(M4).

> 작업 재개 시 이 4줄을 먼저 갱신할 것.

---

## 🔑 핵심 컨텍스트 (요약 — 자세한 건 PRD.md)

- **스택**: Next.js 16(App Router, TS, React 19) + Tailwind v4(+shadcn 스타일 primitive) + Postgres(Drizzle, `postgres-js` 드라이버 — 로컬 Docker / 프로덕션 Neon 공용) + Vercel Blob + Vercel 배포
  - ⚠️ Next 16: 미들웨어는 `proxy.ts`, `cookies()`는 async. 인증 가드 = `src/proxy.ts`(optimistic) + `requireUser/requireAdmin`(DAL)
- **문자 발송**: Solapi (`/messages/v4/send-many`), 서버에서만 호출
- **학생/반**: 외부 더미 API (`dummy-api-server`), 어댑터 계층으로 추상화. 수신번호는 학생이 아니라 **`parentPhone`(학부모)**
- **발신번호 인증**: 사용자 서류 제출 → 관리자가 **Solapi에 수동 신청** → 승인되면 관리자가 사이트 상태 동기화. (API 자동화 X)
  - 상태: `미등록 → 신청중 → Solapi심사중 → 승인완료 / 반려`
- **크레딧**: 단위=SMS 1건. 가입 시 무료 100. 차감 가중치 **SMS 1 / LMS 2 / MMS 2**. 접수 실패분 자동 환불
- **결제**: 목업
- **관리자**: 같은 앱 내 별도 라우트 `/admin/*` + role 접근제어
- **수신자 탭**: v1은 3개(개인별/반별/직접업로드). 상태별 탭은 숨김

### env
```
DATABASE_URL_LOCAL=     # 로컬/테스트 (Docker Postgres:5433) — 기본
DATABASE_URL_PROD=      # 프로덕션 (Neon pooled)
DATABASE_URL=           # (선택) 지정 시 강제 우선. Vercel은 이 값만 Neon으로 줘도 됨
SOLAPI_API_KEY=
SOLAPI_API_SECRET=
STUDENT_API_BASE_URL=   # dummy-api-server
BLOB_READ_WRITE_TOKEN=  # Vercel Blob
```

---

## 🧭 마일스톤 체크리스트

### M0 — 기획 ✅
- [x] PRD 작성 및 확정
- [x] Open Questions 결정 (PRD §10)
- [x] 진행 트래킹 파일(PROGRESS.md) 생성

### M1 — 골격 (Skeleton)  ✅ 완료
- [x] M1-1. Next.js 프로젝트 초기화 (App Router, TS, Tailwind) — Next 16 + React 19 + Tailwind v4
- [x] M1-2. shadcn/ui 셋업, 공통 레이아웃(좌측 사이드바 + 메인) — shadcn 스타일 primitive 직접 구성
- [x] M1-3. 사이드바 메뉴 라우트 스캐폴딩 (대시보드/학생관리/반/메세지보내기/발송내역/발신번호관리/결제 + admin)
- [x] M1-4. Neon 연결 + Drizzle 셋업, 마이그레이션 파이프라인 — postgres-js 드라이버(로컬/Neon 공용), `db:generate/migrate/push/studio`
- [x] M1-5. DB 스키마 정의 (8개 테이블 전부 + enum, 마이그레이션 적용 완료)
- [x] M1-6. 자체 회원가입/로그인(이메일+비번) + 세션, role(user/admin) — bcrypt + jose JWT 쿠키 + `proxy.ts` 가드, 첫 가입자 admin 부트스트랩
- [x] M1-7. 대시보드 기본(인증상태/잔여크레딧/최근발송/학생·반 수 카드 — 일부 실값/일부 더미)
- [x] M1-8. `.env.example` + README(로컬 실행법) + `docker-compose.yml`(로컬 Postgres)
- [x] **M1-QA.** `/qa` 스킬로 QA (레이아웃/라우팅/로그인/DB연결/role 가드) → **통과** (버그 0건, `.gstack/qa-reports/qa-report-m1-2026-05-31.md`)

### M2 — 발신번호 인증  ✅  (완료)
- [x] M2-1. 발신번호 등록 폼 + 서류 업로드 — `sender-numbers/{page,sender-client,actions}.tsx`, 저장소 추상화 `lib/storage.ts`(로컬FS↔Vercel Blob), 서빙 `api/files/[id]/route.ts`
- [x] M2-2. 발신번호 상태 표시(미등록→신청중→Solapi심사중→승인완료/반려) + 재제출 — 사용자 목록/배지/반려사유/재제출 폼
- [x] M2-3. 관리자 라우트 `/admin` + role 가드 — `requireAdmin()` (기존 유지)
- [x] M2-4. 관리자 발신번호 신청 큐(서류 미리보기/다운로드) — `admin/page.tsx` 처리대기/완료 섹션 + 서류 링크
- [x] M2-5. 관리자 상태 변경 + 반려사유/메모 + SenderStatusLog 기록 — `admin/{actions,sender-controls}.tsx`, 처리 이력 표시
- [x] M2-6. 발송 게이트 연동(승인완료 번호 없으면 발송 차단 배너) — `send/page.tsx` 게이트 + 대시보드 배너
- [x] **M2-QA.** 통과 — `npm run build` ✅(tsc 0 에러, 14 라우트) + 인증 쿠키 기반 페이지 QA 전항목 PASS:
      anon→307 / admin·user 페이지 렌더 / role 가드(user→/admin 307) / send 게이트 배너 present. (서류 업로드·승인 mutation은 브라우저 클릭으로 추가 확인 권장)

### M3 — 발송 (즉시)  ✅  (완료)
- [x] M3-1. 학생/반 더미 API 어댑터(StudentProvider) + 서버 라우트 프록시 — `lib/students.ts`(server-only, revalidate 60s) + `api/classes`·`api/students`(미인증 401)
- [x] M3-2. 수신자 선택 3탭(개인별 검색/반별 전체/직접업로드 CSV) + 선택요약/중복제거(번호 정규화 기준) — `send/send-client.tsx`. (Excel은 CSV 변환 업로드 안내)
- [x] M3-3. 메시지 작성(byte·건수 카운터, SMS/LMS 자동판별, LMS 제목) — `lib/message.ts` countBytes(EUC-KR 2byte)/detectType. ※MMS 이미지 첨부는 v1 미구현
- [x] M3-4. 치환문구(#이름/#반/#학년/#나이) + 미리보기(첫 수신자 기준) — `resolveTokens`, 토큰 삽입 버튼, 광고 토글
- [x] M3-5. 발송 전 요약(수신자수/유형/차감크레딧/잔여) + 게이트 검사(승인발신번호+수신자≥1+본문)
- [x] M3-6. Solapi 즉시 발송(send-many) + 결과 집계 — `lib/solapi.ts`(HMAC, **mock 안전장치**: 키+`SMS_LIVE_SEND=true` 동시일 때만 실발송). `send/actions.ts` 수신자별 치환→발송→성공/실패 집계→Message/MessageRecipient 기록
- [x] M3-7. 발송 내역 목록/상세(수신자별 상태, 번호 마스킹) — `history/page.tsx` + `history/[id]/page.tsx`. 대시보드 최근발송/학생·반 수 실값 연동
- [x] **M3-QA.** 통과 — `npm run build` ✅(tsc 0 에러, 15 라우트) + 자동 QA 하니스(`scripts/qa-all.mjs`, Node fetch) **23/23 ALL PASS**:
      더미API/세션쿠키/authed 4페이지 200/API프록시(검색필터 강민준)/미인증 401 차단/`/send`·`/students` UI 키워드/내역 목록·상세(마스킹 010-****-0001·실패상태)/byte경계(45=90 SMS·46=92 LMS). 발송은 mock 시드로 내역 검증(실발송 0건).

### M4 — 크레딧 / 충전  ✅  (완료)
- [x] M4-1. 가입 시 무료 100 크레딧 지급 — `(auth)/actions.ts` 가입 트랜잭션에서 `creditAccounts` 100 + `grant` tx(ref=`signup_free_grant`). `freeCreditsGranted=true`
- [x] M4-2. 발송 차감 로직(가중치 SMS1/LMS2/MMS2) + 잔액 부족 차단 — `lib/credit.ts deductCredits`(`balance>=amount` 가드, 원자적). `send/actions.ts`가 메시지 생성+차감을 한 트랜잭션으로 처리, 부족 시 롤백+에러. send-client 게이트(`cost>balance` 발송 차단 + 충전 링크)
- [x] M4-3. 접수 실패분 자동 환불(CreditTransaction refund) — 발송 후 `실패건수 × 가중치` 만큼 `refundCredits`, `creditUsed`는 성공분(net)으로 정정
- [x] M4-4. 크레딧 변동 로그 화면 — `billing/page.tsx` 변동 내역(지급/충전/차감/환불, 최신 50건, +/− 색상)
- [x] M4-5. 충전(목업) — 패키지 선택 → 목업 결제 → 즉시 반영 — `CREDIT_PACKAGES`(스타터/베이직/프로/맥스+보너스), `billing/{billing-client,actions}.tsx`(`chargePackage`→`chargeCredits`), 결제 후 `router.refresh()`
- [x] M4-6. 관리자 크레딧 조정 — `admin/{actions,credit-controls}.tsx`(`adjustUserCreditsAction`→`adjustCredits`, GREATEST 0 하한), admin 페이지 사용자별 잔액+인라인 조정 폼
- [x] **M4-QA.** 통과 — `npm run build` ✅(tsc 0 에러, 15 라우트) + `scripts/qa-m4.mjs` **26/26 ALL PASS**:
      차감 가드(5<6 차단·5≥5 성공)/환불/충전/관리자 조정+음수하한/거래로그 type 기록/가입 grant tx/billing 렌더(잔액·패키지4종·결제·변동내역·배지)/admin 크레딧 섹션. (실발송 0건 — mock)

### M5 — 예약 발송  ⬜
- [ ] M5-1. 예약 발송 UI(날짜·시간)
- [ ] M5-2. Solapi `scheduledDate` 연동
- [ ] M5-3. 예약 내역 조회/취소
- [ ] **M5-QA.** `/qa` 스킬로 QA (예약 등록/취소/scheduledDate 반영) → 수정 후 통과

### 배포 / 마무리  ⬜
- [ ] Vercel 배포 + 환경변수 설정
- [ ] Neon 프로덕션 DB 마이그레이션
- [ ] Solapi 실발송 점검 (승인된 발신번호로)

---

## 📝 작업 로그 (최신이 위로)

| 날짜 | 작업 | 메모 |
|------|------|------|
| 2026-05-31 | **M4 완료 + M4-QA 통과(26/26)** | 워크트리 `../sms-sender-m4`(브랜치 `m4-credits`)에서 진행. 크레딧 단일 진입점 `lib/credit.ts`(deduct 원자적 가드/refund/charge/adjust). 발송: 차감↔메시지 생성 트랜잭션 + 실패분 자동환불(creditUsed=net). 충전: 목업 패키지 4종(`billing/`). 변동 로그 화면 + 관리자 크레딧 조정(`admin/credit-controls`). 신규: `lib/credit.ts`, `billing/{actions,billing-client}.tsx`, `admin/credit-controls.tsx`, `scripts/qa-m4.mjs`. QA: build ✅(15라우트) + qa-m4 26/26 PASS. **main 병합 대기.** |
| 2026-05-31 | **M3 완료 + M3-QA 통과(23/23)** | 수신자 3탭(개인/반/CSV)+중복제거, byte/건수(SMS/LMS), 치환(#이름/#반/#학년/#나이)+미리보기, 광고 토글, 게이트+요약, Solapi `send-many`(mock 안전장치: 키+`SMS_LIVE_SEND=true` 동시 충족 시만 실발송), 발송 내역 목록/상세(번호 마스킹). 학생/반은 외부 더미 API 어댑터+서버 프록시(미인증 401). 신규: `lib/{students,message,solapi}.ts`, `ui/textarea.tsx`, `api/{classes,students}`, `send/{page,send-client,actions}`, `history/{page,[id]/page}`, `scripts/qa-all.mjs`. QA: build ✅(15라우트) + Node fetch 하니스 23/23 PASS. **잔여**: MMS 이미지·크레딧 차감/환불(M4). |
| 2026-05-31 | **DB URL 환경 분리 (로컬/Neon)** | `DATABASE_URL_LOCAL`(Docker) / `DATABASE_URL_PROD`(Neon) 분리 + `DATABASE_URL` 강제우선. 선택 로직 `src/db/url.ts`(우선순위: 명시 DATABASE_URL → DB_TARGET=prod → NODE_ENV=production → 로컬). drizzle.config·db/index 공용 사용. `db:migrate:prod`/`db:push:prod`/`db:studio:prod` 추가. **db 클라이언트 lazy화**(Proxy) — 빌드 시 prod URL 없어도 안 깨짐. `npm run build` ✅(prod env, prod URL 미설정 상태에서도 통과) |
| 2026-05-31 | **M2 완료 + M2-QA 통과** | 발신번호 등록/서류업로드/상태/재제출(사용자) + 신청큐/상태변경/이력/서류뷰(관리자) + 발송 게이트. 서류는 로컬FS(`.data/uploads`)→`/api/files/[id]` 인증 스트리밍, 토큰 있으면 Vercel Blob(`@vercel/blob` 설치). QA: build ✅(tsc 0 에러, 14 라우트) + 쿠키 인증 페이지 검증 전항목 PASS(렌더/role가드/게이트). admin@example.com=admin, teacher@example.com=user. |
| 2026-05-31 | **M1 완료 + M1-QA 통과** | 골격 전체 구현. /qa 12개 체크 전부 PASS, 소스 버그 0건. 로컬 Docker Postgres(5433)에 8테이블 마이그레이션 적용. 테스트 계정 admin@example.com/teacher@example.com(pw: password123) |
| 2026-05-31 | M0 완료, PROGRESS.md 생성 | PRD 확정, 결정사항 반영 |

---

## ⚠️ 미정/보류 항목
- 충전 패키지/단가표 (목업) — 임시값으로 진행, 추후 확정
- 광고성 자동문구(`(광고)`+수신거부) v1 포함 여부
