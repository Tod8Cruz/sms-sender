# PRD — 선생님 문자 발송 서비스 (Teachers Message)

> 작성일: 2026-05-31
> 작성자: jordan@aisahub.com
> 상태: Draft v1 (참고: https://teachers-message-mock.vercel.app/)

---

## 1. 개요 (Overview)

학원·교습소 선생님이 **자신의 발신번호로 학생/학부모에게 문자(SMS/LMS/MMS)를 보내는 웹 서비스**.
반/학생 목록은 외부 API로 읽어오며, 사용자는 최초 가입 후 **발신번호 인증(통신사실증명원 서류 제출 → 관리자 승인)** 을 완료해야 발송이 가능하다.
문자는 **최초 100건 무료**, 이후 **충전(크레딧) 방식**으로 사용한다. 결제는 **목업(mock)** 으로만 구현한다.

### 1.1 목표
- 선생님이 반/상태/개인 단위로 빠르게 수신자를 고르고, 치환문구로 개인화된 문자를 발송
- 발신번호 인증 절차를 통해 신뢰 가능한 발송자만 발송하도록 통제
- 무료 100건 → 충전 모델로 자연스러운 과금 전환

> **문자 발송은 Solapi(쏠라피)** 를 통해 실제 발송한다. **DB는 Neon(Serverless Postgres)** 을 사용한다.

### 1.2 비목표 (Out of Scope, v1)
- 실제 PG 결제 연동 (목업으로 대체 — 충전은 mock 결제 후 크레딧만 반영)
- 카카오 알림톡/친구톡
- 다국어

---

## 2. 사용자 & 역할 (Personas & Roles)

| 역할 | 설명 | 권한 |
|------|------|------|
| **선생님 (User)** | 학원 강사/원장. 문자를 보내는 주체 | 수신자 선택, 문자 작성/발송, 발신번호 등록, 충전, 발송내역 조회 |
| **관리자 (Admin)** | 서비스 운영자 | 발신번호 신청 처리(Solapi 수동 등록 후 상태 동기화), 사용자/크레딧 관리, 발송 모니터링 |

- **인증/계정**: 자체 회원가입(이메일+비밀번호). SSO 미사용.
- **관리자 화면**: 같은 앱 내 **별도 라우트**(`/admin/*`)로 구성하고 role 기반 접근 제어.

---

## 3. 핵심 사용자 흐름 (Key User Flows)

### 3.1 온보딩 & 발신번호 인증
> 핵심: 발신번호 승인 주체는 **Solapi**다. 우리 사이트는 사용자 서류를 받아 **관리자가 Solapi에 대신 신청**하고, Solapi 승인이 나면 관리자가 우리 사이트 상태를 **승인으로 동기화**한다. (우리가 자체적으로 인증을 판단하지 않음)

```
[사용자]  가입/로그인
            → 발신번호 등록 (전화번호 입력)
            → 통신사실증명원 등 서류 업로드
            → 상태: [신청중] (Solapi 신청 대기)

[관리자]  관리자 콘솔에서 신청 건 확인
            → 제출 서류로 Solapi 콘솔에 발신번호 등록 신청
            → 상태: [Solapi 심사중]

[Solapi]  발신번호 승인/반려

[관리자]  Solapi 결과 확인
            → 승인: 우리 사이트 상태 [승인완료]로 변경 → 사용자 발송 가능
            → 반려: 상태 [반려] + 사유 입력 → 사용자에게 노출 → 재제출
```

상태값: `미등록 → 신청중(submitted) → Solapi심사중(solapi_pending) → 승인완료(approved) / 반려(rejected)`

> **게이트(Gate):** 발신번호가 `승인완료` 상태가 아니면 "메세지 보내기"의 발송 버튼은 비활성화되며, 인증 유도 배너를 노출한다.

### 3.2 문자 발송
```
메세지 보내기 진입
  → 수신자 선택 (개인별 / 반별 / 상태별 / 직접 업로드)
  → 메시지 작성 (텍스트 + 치환문구 + 이미지 최대 3장)
  → 발송 유형 자동 판별 (SMS/LMS/MMS) + 건수/차감 크레딧 미리보기
  → 발송 (즉시 / 예약)
  → 발송 결과 & 잔여 크레딧 갱신
```

### 3.3 충전
```
크레딧 부족 또는 결제 메뉴
  → 충전 금액/패키지 선택
  → (목업 결제: 카드 선택 → 결제하기)
  → 크레딧 즉시 충전 반영
```

---

## 4. 기능 요구사항 (Functional Requirements)

### 4.1 레이아웃 / 네비게이션
좌측 사이드바 + 메인 콘텐츠 (참고 사이트와 동일 구조).

사이드바 메뉴:
1. **대시보드** — 잔여 크레딧, 발신번호 인증 상태, 최근 발송 요약
2. **학생 관리** — API로 불러온 학생 목록 (조회 위주)
3. **반/출결/상담** — API로 불러온 반 목록 (수신자 그룹 소스)
4. **메세지 보내기** — 핵심 발송 화면
5. **발송 내역** — 과거 발송 기록
6. **발신번호 관리** — 발신번호 등록/서류/인증 상태
7. **결제/충전** — 크레딧 충전 (목업)

### 4.2 발신번호 인증 (Sender Number Verification)
**사용자 측**
- 발신번호(휴대폰/유선/070) 입력
- **서류 업로드**: 통신사실증명원(필수), 기타 증빙(선택). 파일(PDF/JPG/PNG) 업로드
- 상태 표시: `미등록 → 신청중 → Solapi심사중 → 승인완료 / 반려(사유)`
- 한 사용자가 복수 발신번호 등록 가능, 발송 시 **승인완료** 번호 중 선택
- 반려 시 사유 표시 및 재제출 가능

**관리자 측 (Solapi 신청 대행 프로세스)**
- 발신번호 신청 큐: 제출 서류 미리보기/다운로드
- 관리자가 **Solapi 콘솔에 발신번호 등록 신청**(수동 작업) 후, 우리 사이트 상태를 `Solapi심사중`으로 변경
- Solapi 승인 결과 확인 후 → `승인완료`로 변경(발송 활성화) 또는 `반려` + 사유 입력
- 상태 변경 이력(누가/언제/메모) 기록
- v1은 **완전 수동**: Solapi 발신번호 등록/조회 API는 사용하지 않으며, 관리자가 Solapi 콘솔에서 직접 등록·확인 후 우리 사이트 상태를 손으로 변경한다.

### 4.3 수신자 선택 (Recipient Selection)
v1 탭 (3개):
- **개인별**: 학생 목록에서 체크 선택 (검색 가능)
- **반별**: 반 선택 시 해당 반 학생 전체 자동 포함
- **직접 업로드**: Excel/CSV 업로드 (이름, 전화번호 컬럼 매핑)
- 선택 결과: `총 N명`, 중복 제거, 개별 제거 가능

> **상태별 탭은 v1 제외(숨김).** 더미 학생 API에 status(재원/휴원/퇴원) 필드가 없어 필터 기준이 없음. 실제 API에 status가 추가되면 탭 활성화.

> 학생/반 데이터는 **외부 API**로 조회 (스펙은 추후 제공). v1 개발 단계에서는 어댑터 인터페이스 + mock 데이터로 선행 구현.

### 4.4 메시지 작성 (Compose)
- 텍스트 입력 + 실시간 **byte/건수 카운터** (예: `0 / 90 byte · 1건 단문 SMS`)
- **발송 유형 자동 판별**:
  - SMS(단문): ≤ 90 byte
  - LMS(장문): > 90 byte (제목 입력란 노출)
  - MMS: 이미지 첨부 시 (최대 3장)
- **치환문구**: `#이름`, `#학년`, `#반` 등 → 수신자별 개인화 (수신자 데이터 필드 기반)
- **광고성 메시지 토글**: 켜면 `(광고)` 접두 + 무료수신거부 안내 자동 삽입
- 템플릿 저장/불러오기 (선택), AI 문구 생성 (선택/후순위)
- **미리보기**: 첫 수신자 기준 치환 적용 결과

### 4.5 발송 (Send) — Solapi 연동
- 발송 전 요약: 수신자 수, 발송 유형, **건당 단가 × 건수 = 차감 크레딧**, 발송 후 잔여 크레딧
- **즉시 발송 / 예약 발송**(날짜·시간)
- 발송 게이트 검사: ① 발신번호 인증완료 ② 수신자 ≥ 1 ③ 메시지 내용 존재 ④ 크레딧 충분
- **실제 발송은 Solapi**:
  - 다건 발송은 Solapi **그룹 발송 API**(`/messages/v4/send-many`) 사용, 치환문구는 수신자별로 본문 치환 후 전송
  - 발신번호(`from`)는 **승인완료 발신번호**만 사용. (이 번호는 §4.2 프로세스를 통해 이미 Solapi에 등록·승인된 번호이므로 Solapi 발송이 정상 동작)
  - MMS는 이미지 업로드(`storage`) 후 `imageId` 첨부, LMS는 `subject` 포함
  - 예약 발송은 `scheduledDate` 파라미터
- 발송 결과: Solapi 응답의 groupId/메시지별 상태로 성공/실패 집계 → 발송 내역에 기록
- **크레딧 차감 시점**: 발송 요청 시 전체 차감 → Solapi 응답에서 **접수 실패한 건은 자동 환불**(크레딧 복원, `CreditTransaction type=refund` 기록)
- 서버에서만 `SOLAPI_API_KEY` / `SOLAPI_API_SECRET` 사용 (클라이언트 노출 금지)

### 4.6 발송 내역 (History)
- 일시, 발신번호, 발송유형, 수신자 수, 성공/실패, 차감 크레딧, 메시지 내용
- 상세 보기 (수신자별 상태), 검색/필터(기간·유형)

### 4.7 크레딧 & 과금 (Credits & Billing)
- **크레딧 단위 = SMS 1건**. 신규 가입 시 **무료 100 크레딧(=SMS 100건)** 지급
- 발송 시 차감 = `건수 × 유형 가중치`
  - **SMS 1, LMS 2, MMS 2** (확정). 즉 무료 100 크레딧으로 SMS 100건, LMS/MMS 각 50건 발송 가능
- 단가 표시는 참고용(`SMS 건당 9.9원` 등)
- 잔액 부족(차감액 > 잔액) 시 발송 차단 → 충전 유도
- **충전(목업)**: 패키지/금액 선택 → 목업 결제 → 즉시 크레딧 반영
- 크레딧 변동 로그(지급/차감/충전) 기록

### 4.8 대시보드
- 발신번호 인증 상태 카드 (CTA: 미인증 시 등록 유도)
- 잔여 크레딧 카드 (CTA: 충전)
- 최근 발송 요약 (건수, 성공률)
- 학생/반 수 요약

---

## 5. 데이터 모델 (Neon / Postgres)

> 아래는 **자체 DB(Neon)** 에 저장하는 테이블. 학생/반 데이터는 외부 API 소스이므로 **DB에 저장하지 않고 조회 시점에 API로 읽어온다**(필요 시 발송 스냅샷만 `MessageRecipient`에 보존).

```
User { id, name, email, freeCreditsGranted: bool, createdAt }
SenderNumber { id, userId, number,
               status(unregistered|submitted|solapi_pending|approved|rejected),
               rejectReason, adminMemo, approvedAt, createdAt }
SenderStatusLog { id, senderNumberId, fromStatus, toStatus, adminId, memo, createdAt }
SenderDocument { id, senderNumberId, kind(통신사실증명원|기타), fileUrl, uploadedAt }
CreditAccount { userId, balance }
CreditTransaction { id, userId, type(grant|deduct|charge|refund), amount, ref, createdAt }
Message { id, userId, senderNumberId, type(SMS|LMS|MMS), title?, body,
          isAd: bool, scheduledAt?, status, recipientCount, successCount,
          failCount, creditUsed, solapiGroupId, createdAt }
MessageRecipient { id, messageId, name, phone, resolvedBody,
                   status, solapiMessageId }     // 발송 시점 스냅샷
```

- 첨부파일/서류는 Blob 스토리지(Vercel Blob 등)에 저장하고 URL만 DB에 보관.
- DB 접근은 Neon serverless driver + ORM(Drizzle 권장) 또는 `@neondatabase/serverless`.

---

## 6. 외부 API 연동 (학생/반) — Dummy API Server

학생/반 목록은 **별도 더미 API 서버**(`dummy-api-server`)에서 조회한다. 실제 운영 API는 추후 동일 인터페이스로 교체.

**엔드포인트** (base URL은 env `STUDENT_API_BASE_URL`):

| Method | Path | 설명 |
| ------ | ---- | ---- |
| GET | `/api/classes` | 반 목록 (각 반 학생 수 포함) |
| GET | `/api/classes/:id` | 반 단건 |
| GET | `/api/classes/:id/students` | 특정 반 학생 목록 |
| GET | `/api/students` | 전체 학생 목록 |
| GET | `/api/students?classId=1` | 반으로 필터 |
| GET | `/api/students?search=민준` | 이름 부분검색 |
| GET | `/api/students/:id` | 학생 단건 |

**응답 스키마**:
```
Class   { id, name, grade, teacher, studentCount }
Student { id, name, classId, age, gender, parentPhone }
```

> ⚠️ 발송 수신번호는 학생 본인 번호가 아니라 **`parentPhone`(학부모 번호)** 이다. 치환문구 가능 필드: `#이름`(name), `#반`(class name), `#나이`(age). "학년"은 반 단위 `grade` 사용.
> ⚠️ 더미 데이터에는 **재원/휴원 등 status 필드가 없다** → §4.3 "상태별" 탭은 v1에서 비활성/숨김 처리하거나, 실제 API에 status 추가될 때 활성화. (Open Question)

- **어댑터 계층**으로 추상화: `StudentProvider` 인터페이스(`listClasses()`, `listStudents()`, `getStudentsByClass()`, `searchStudents()`).
- 서버 라우트에서 호출(키 노출/CORS 회피), 짧은 캐싱 고려.

---

## 7. 비기능 요구사항 (Non-Functional)
- 반응형 (데스크톱 우선, 모바일 대응)
- 한국어 UI
- 개인정보(전화번호) 마스킹 표시 옵션
- 발송/심사 등 상태 변화에 대한 명확한 피드백
- 접근성 기본 준수

---

## 8. 기술 스택

- **Frontend/Backend**: Next.js (App Router) + TypeScript
- **UI**: Tailwind CSS (+ shadcn/ui)
- **DB**: **Neon (Serverless Postgres)** + Drizzle ORM
- **파일 스토리지**: Vercel Blob (서류/이미지)
- **배포**: Vercel
- **문자 발송**: **Solapi** (`solapi` Node SDK 또는 REST `/messages/v4/send-many`), 서버 라우트에서만 호출
- **결제**: 목업 모듈 (인터페이스만 실 PG 교체 가능하게 설계)

### 8.1 환경변수 (env)
```
DATABASE_URL=               # Neon
SOLAPI_API_KEY=
SOLAPI_API_SECRET=
STUDENT_API_BASE_URL=       # dummy-api-server
BLOB_READ_WRITE_TOKEN=      # Vercel Blob
```

---

## 9. 마일스톤 (제안)
1. **M1 — 골격**: 레이아웃/사이드바, 대시보드, mock 데이터
2. **M2 — 발신번호 인증**: 등록/서류 업로드/상태 + 관리자 심사
3. **M3 — 발송**: 수신자 선택 3탭 + 작성(byte/치환/미리보기) + 발송 게이트 + Solapi 즉시발송 + 내역
4. **M4 — 크레딧/충전**: 무료 100크레딧 + 차감(SMS1/LMS2/MMS2) + 실패 자동환불 + 목업 충전
5. **M5 — 예약 발송**: Solapi `scheduledDate` 예약발송 + 예약 관리(조회/취소)

---

## 10. 결정 사항 (Resolved)
1. **인증 주체**: 자체 회원가입(이메일+비밀번호). SSO 미사용. ✅
2. **크레딧 가중치**: SMS 1 / LMS 2 / MMS 2. 무료 100크레딧. ✅
3. **Solapi 발신번호 등록**: 완전 수동. Solapi 등록/조회 API 미사용 — 관리자가 콘솔에서 직접 처리 후 사이트 상태 동기화. ✅
4. **상태별 수신자 탭**: v1 숨김(더미 API에 status 없음). 실제 API status 추가 시 활성화. ✅
5. **관리자 화면**: 같은 앱 내 별도 라우트(`/admin/*`) + role 접근제어. ✅
6. **예약 발송**: 마지막 마일스톤(M5)으로 분리. ✅
7. **발송 실패 환불**: 접수 실패 건 자동 환불(크레딧 복원). ✅

### 남은 항목
- 충전 패키지/단가표(목업) 구성안 — 개발 중 임시값으로 진행 가능
- 광고성 자동문구(`(광고)`+수신거부) v1 포함 여부

```
