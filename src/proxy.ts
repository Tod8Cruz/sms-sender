import { NextResponse, type NextRequest } from "next/server";
import { decrypt, SESSION_COOKIE } from "@/lib/jwt";

// 로그인 없이 접근 가능한 경로
const PUBLIC_PATHS = ["/login", "/signup"];

export default async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some(
    (p) => path === p || path.startsWith(p + "/")
  );

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = await decrypt(token);
  const isAuthed = Boolean(session?.userId);

  // 미인증 사용자가 보호된 경로 접근 → /login
  if (!isAuthed && !isPublic) {
    const url = new URL("/login", req.nextUrl);
    return NextResponse.redirect(url);
  }

  // 인증된 사용자가 로그인/회원가입 접근 → /dashboard
  if (isAuthed && isPublic) {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
  }

  return NextResponse.next();
}

// 정적 파일/이미지/API는 제외하고 모든 페이지 경로에서 실행
export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
