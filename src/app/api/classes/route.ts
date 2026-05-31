import { NextResponse } from "next/server";
import { verifySession } from "@/lib/dal";
import { studentProvider } from "@/lib/students";

// 반 목록 프록시. 외부 학생 API를 서버에서 호출해 인증된 사용자에게만 반환. PRD §6
export async function GET() {
  // API 라우트는 리다이렉트 대신 401 JSON으로 차단(requireUser는 /login 리다이렉트).
  const user = await verifySession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const classes = await studentProvider.listClasses();
    return NextResponse.json({ data: classes });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "반 목록 조회 실패" },
      { status: 502 }
    );
  }
}
