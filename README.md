# 선생님 문자 발송 서비스 (Teachers Message)

학원·교습소 선생님이 자신의 발신번호로 학생/학부모에게 문자(SMS/LMS/MMS)를 보내는 웹 서비스.

자세한 요구사항은 [PRD.md](PRD.md), 진행 상황은 [PROGRESS.md](PROGRESS.md) 참고.

## 기술 스택

- **Next.js 16** (App Router) + TypeScript
- **Tailwind CSS v4** + shadcn 스타일 UI 컴포넌트
- **Neon (Serverless Postgres)** + **Drizzle ORM** (로컬은 Docker Postgres)
- 인증: 자체 이메일+비밀번호, JWT 세션 쿠키(jose), `proxy.ts` 라우트 가드
- 배포: Vercel / 문자 발송: Solapi (M3~)

## 로컬 실행

### 1. 환경변수

```bash
cp .env.example .env
# .env 의 SESSION_SECRET 을 무작위 값으로 채웁니다:
#   openssl rand -base64 32
```

`DATABASE_URL` 기본값은 아래 Docker Postgres(포트 5433)에 맞춰져 있습니다.

### 2. 로컬 DB 기동 (Docker)

```bash
docker compose up -d          # Postgres 17 (localhost:5433)
```

> Docker가 없다면 Neon 등 외부 Postgres의 connection string을 `DATABASE_URL`에 넣어도 됩니다.

### 3. 의존성 설치 & 마이그레이션

```bash
npm install
npm run db:migrate            # drizzle 마이그레이션 적용 (8개 테이블 생성)
```

### 4. 개발 서버

```bash
npm run dev                   # http://localhost:3000
```

- 첫 접속 시 세션이 없으면 `/login`으로 이동합니다.
- `/signup`에서 가입하면 무료 100크레딧이 지급됩니다.
- **첫 번째 가입자는 자동으로 관리자(admin)** 권한을 받습니다(운영 부트스트랩). 이후 가입자는 일반 사용자.

## DB 작업 (Drizzle)

| 명령 | 설명 |
| --- | --- |
| `npm run db:generate` | 스키마 변경 → 마이그레이션 SQL 생성 |
| `npm run db:migrate`  | 생성된 마이그레이션 적용 |
| `npm run db:push`     | (개발 편의) 스키마를 DB에 바로 반영 |
| `npm run db:studio`   | Drizzle Studio (DB 브라우저) |

## 프로젝트 구조

```
src/
  app/
    (auth)/            로그인·회원가입 + auth server actions
    (app)/             인증 필요한 앱 영역 (사이드바 레이아웃)
      dashboard/       대시보드
      students/ classes/ send/ history/ sender-numbers/ billing/
      admin/           관리자 (role 가드)
  components/          UI 컴포넌트 (ui/ = shadcn 스타일 primitive)
  db/                  Drizzle 스키마 + 클라이언트
  lib/                 session/jwt/dal/nav/constants
  proxy.ts             라우트 가드(미들웨어, Next 16 명칭)
drizzle/               생성된 마이그레이션 SQL
```

## 마일스톤

`PROGRESS.md`의 체크리스트로 진행 관리. 현재 **M1(골격)** 완료 단계.
