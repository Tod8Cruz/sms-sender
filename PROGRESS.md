# PROGRESS — 선생님 문자 발송 서비스

> 이 파일은 **마일스톤 진행 트래킹 + Resume용** 문서입니다.
> 새 세션 시작 시: 이 파일 + [PRD.md](PRD.md) 를 먼저 읽고 `현재 상태` → `다음 할 일`부터 이어서 진행하세요.
> 작업 완료할 때마다 체크박스(`[ ]`→`[x]`)와 `최근 업데이트`/`현재 상태`를 갱신하세요.
>
> **마일스톤 종료 규칙**: 각 마일스톤의 마지막 작업은 항상 `**Mx-QA**` — 해당 마일스톤 기능을 `/qa` 스킬로 검증하고, 발견된 버그를 수정해 **통과해야** 다음 마일스톤으로 넘어갑니다. QA 결과/수정 내역은 아래 `작업 로그`에 한 줄 남기세요.

---

## 📍 현재 상태 (Resume 지점)

- **진행 마일스톤**: M1 (골격) ✅ 완료 (M1-QA 통과) → **M2 시작 대기**
- **최근 업데이트**: 2026-05-31
- **다음 할 일**: M2-1 (발신번호 등록 폼 + Vercel Blob 서류 업로드)부터 시작
- **블로커/대기**: 없음. (배포 시 Neon `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN` 필요 — 로컬은 Docker Postgres:5433 사용)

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
DATABASE_URL=           # Neon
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

### M2 — 발신번호 인증  ⬜  (다음)
- [ ] M2-1. 발신번호 등록 폼 + 서류 업로드(Vercel Blob)
- [ ] M2-2. 발신번호 상태 표시(미등록→신청중→Solapi심사중→승인완료/반려) + 재제출
- [ ] M2-3. 관리자 라우트 `/admin` + role 가드
- [ ] M2-4. 관리자 발신번호 신청 큐(서류 미리보기/다운로드)
- [ ] M2-5. 관리자 상태 변경 + 반려사유/메모 + SenderStatusLog 기록
- [ ] M2-6. 발송 게이트 연동(승인완료 번호 없으면 발송 차단 배너)
- [ ] **M2-QA.** `/qa` 스킬로 QA (서류 업로드/상태 전이/관리자 승인 플로우/게이트) → 수정 후 통과

### M3 — 발송 (즉시)  ⬜
- [ ] M3-1. 학생/반 더미 API 어댑터(StudentProvider) + 서버 라우트 프록시
- [ ] M3-2. 수신자 선택 3탭(개인별/반별/직접업로드 CSV/Excel) + 선택 요약/중복제거
- [ ] M3-3. 메시지 작성(byte·건수 카운터, SMS/LMS/MMS 자동판별, 제목/이미지)
- [ ] M3-4. 치환문구(#이름/#반/#나이) + 미리보기(첫 수신자 기준)
- [ ] M3-5. 발송 전 요약(수신자수/유형/차감크레딧/잔여) + 게이트 검사
- [ ] M3-6. Solapi 즉시 발송(send-many) + 결과 집계
- [ ] M3-7. 발송 내역 목록/상세(수신자별 상태)
- [ ] **M3-QA.** `/qa` 스킬로 QA (수신자 선택 3탭/치환·미리보기/byte계산/발송 게이트/내역) → 수정 후 통과
      ※ Solapi 실발송은 테스트 발신번호/소량으로만 검증

### M4 — 크레딧 / 충전  ⬜
- [ ] M4-1. 가입 시 무료 100 크레딧 지급
- [ ] M4-2. 발송 차감 로직(가중치 SMS1/LMS2/MMS2) + 잔액 부족 차단
- [ ] M4-3. 접수 실패분 자동 환불(CreditTransaction refund)
- [ ] M4-4. 크레딧 변동 로그 화면
- [ ] M4-5. 충전(목업) — 패키지 선택 → 목업 결제 → 즉시 반영
- [ ] M4-6. 관리자 크레딧 조정(선택)
- [ ] **M4-QA.** `/qa` 스킬로 QA (무료지급/차감 가중치/잔액부족 차단/실패 환불/목업 충전) → 수정 후 통과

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
| 2026-05-31 | **M1 완료 + M1-QA 통과** | 골격 전체 구현. /qa 12개 체크 전부 PASS, 소스 버그 0건. 로컬 Docker Postgres(5433)에 8테이블 마이그레이션 적용. 테스트 계정 admin@example.com/teacher@example.com(pw: password123) |
| 2026-05-31 | M0 완료, PROGRESS.md 생성 | PRD 확정, 결정사항 반영 |

---

## ⚠️ 미정/보류 항목
- 충전 패키지/단가표 (목업) — 임시값으로 진행, 추후 확정
- 광고성 자동문구(`(광고)`+수신거부) v1 포함 여부
