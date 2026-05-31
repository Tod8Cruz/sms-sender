# 🚨 테스트 중 실제 문자 발송 절대 금지

테스트·QA·디버깅·데모 중에는 **어떤 경우에도 실제 SMS/LMS/MMS를 발송하지 말 것.**

- 발송은 [src/lib/solapi.ts](src/lib/solapi.ts) `sendMany()`를 통해 이뤄진다. 실제 발송은 **다음 두 조건을 모두 만족할 때만** 일어난다:
  1. `SOLAPI_API_KEY`와 `SOLAPI_API_SECRET`가 둘 다 설정됨
  2. `SMS_LIVE_SEND=true`가 명시적으로 설정됨 (실발송 스위치)
- 둘 중 하나라도 빠지면 **키가 `.env`에 들어 있어도 무조건 mock 모드**(실발송 없이 전부 "접수 성공" 시뮬레이션)로 동작한다. 따라서 테스트 중에는 `SMS_LIVE_SEND`를 `false`로 두기만 하면 안전하다.
- 테스트·개발 중에는 **절대 `SMS_LIVE_SEND=true`로 두지 말 것.** 실발송이 필요한 프로덕션에서만 켠다.
- 발송 동작을 검증할 때는 mock 응답(`mock: true`, `groupId`가 `mock_`로 시작)으로만 확인한다. 실제 발송이 필요하다고 판단되면 **임의로 진행하지 말고 사용자에게 먼저 확인**한다.
- 수신번호로 본인 번호든 더미 번호든 **실제 단말로 가는 발송을 트리거하지 않는다.** 의심스러우면 발송하지 않는 쪽을 택한다.

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->
