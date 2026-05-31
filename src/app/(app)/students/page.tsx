import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { studentProvider } from "@/lib/students";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function StudentsPage() {
  await requireUser();

  let classes: Awaited<ReturnType<typeof studentProvider.listClasses>> = [];
  let students: Awaited<ReturnType<typeof studentProvider.listStudents>> = [];
  let error: string | null = null;

  try {
    [classes, students] = await Promise.all([
      studentProvider.listClasses(),
      studentProvider.listStudents(),
    ]);
  } catch (err) {
    error = err instanceof Error ? err.message : "학생/반 데이터를 불러오지 못했습니다.";
  }

  const classMap = new Map(classes.map((c) => [c.id, c]));

  return (
    <div>
      <PageHeader
        title="학생 관리"
        description="외부 API로 불러온 반/학생 목록 (조회 위주). 수신번호는 학부모 번호입니다."
      />

      {error ? (
        <Card className="border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="text-base text-amber-900">
              데이터를 불러오지 못했습니다
            </CardTitle>
            <CardDescription className="text-amber-800">
              {error} — 학생 API 서버(STUDENT_API_BASE_URL)가 실행 중인지 확인해 주세요.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* 반 요약 */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((c) => (
              <Card key={c.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{c.name}</CardTitle>
                    <Badge variant="secondary">{c.grade}</Badge>
                  </div>
                  <CardDescription>담임 {c.teacher}</CardDescription>
                </CardHeader>
                <CardContent>
                  <span className="text-sm text-[var(--muted-foreground)]">
                    학생 {c.studentCount}명
                  </span>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* 학생 목록 */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">학생 목록</CardTitle>
                <Button asChild size="sm">
                  <Link href="/send">문자 보내기</Link>
                </Button>
              </div>
              <CardDescription>총 {students.length}명</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-[var(--muted-foreground)]">
                    <th className="py-2 pr-4 font-medium">이름</th>
                    <th className="py-2 pr-4 font-medium">반</th>
                    <th className="py-2 pr-4 font-medium">나이</th>
                    <th className="py-2 pr-4 font-medium">학부모 번호</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.id} className="border-b last:border-0">
                      <td className="py-2 pr-4">{s.name}</td>
                      <td className="py-2 pr-4">
                        {classMap.get(s.classId)?.name ?? "-"}
                      </td>
                      <td className="py-2 pr-4">{s.age}세</td>
                      <td className="py-2 pr-4 tabular-nums">{s.parentPhone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
