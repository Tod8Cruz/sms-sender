import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/dal";
import { studentProvider } from "@/lib/students";

// 학생 목록 프록시(검색/반 필터 지원). 인증된 사용자에게만 반환. PRD §6
export async function GET(req: NextRequest) {
  // API 라우트는 리다이렉트 대신 401 JSON으로 차단(requireUser는 /login 리다이렉트).
  const user = await verifySession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = req.nextUrl;
  const classIdParam = searchParams.get("classId");
  const search = searchParams.get("search") ?? undefined;
  const classId = classIdParam != null ? Number(classIdParam) : undefined;

  try {
    const students = await studentProvider.listStudents({
      classId: classId != null && !Number.isNaN(classId) ? classId : undefined,
      search,
    });
    return NextResponse.json({ data: students });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "학생 목록 조회 실패" },
      { status: 502 }
    );
  }
}
