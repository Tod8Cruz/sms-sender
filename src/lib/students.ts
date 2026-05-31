import "server-only";

// ---------------------------------------------------------------------------
// 외부 학생/반 API 어댑터 (StudentProvider). PRD §6
//   - 학생/반 데이터는 우리 DB에 저장하지 않고 조회 시점에 외부 API로 읽어온다.
//   - 실제 운영 API는 추후 동일 인터페이스(StudentProvider)로 교체.
//   - 서버에서만 호출(키 노출/CORS 회피). 짧은 캐싱(revalidate) 적용.
// ---------------------------------------------------------------------------

export interface ApiClass {
  id: number;
  name: string;
  grade: string;
  teacher: string;
  studentCount: number;
}

export interface ApiStudent {
  id: number;
  name: string;
  classId: number;
  age: number;
  gender: "M" | "F";
  /** ⚠️ 발송 수신번호는 학생 본인이 아니라 학부모 번호. PRD §6 */
  parentPhone: string;
}

const BASE_URL = process.env.STUDENT_API_BASE_URL ?? "http://localhost:4000";

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    // 외부 소스라 짧게 캐싱. 발송 직전 최신성이 크게 중요하진 않음.
    next: { revalidate: 60 },
  });
  if (!res.ok) {
    throw new Error(`학생 API 호출 실패: GET ${path} → ${res.status}`);
  }
  return (await res.json()) as T;
}

export interface StudentProvider {
  listClasses(): Promise<ApiClass[]>;
  listStudents(opts?: { classId?: number; search?: string }): Promise<ApiStudent[]>;
  getStudentsByClass(classId: number): Promise<ApiStudent[]>;
  searchStudents(q: string): Promise<ApiStudent[]>;
}

export const studentProvider: StudentProvider = {
  async listClasses() {
    const { data } = await apiGet<{ data: ApiClass[] }>("/api/classes");
    return data;
  },

  async listStudents(opts) {
    const params = new URLSearchParams();
    if (opts?.classId != null) params.set("classId", String(opts.classId));
    if (opts?.search) params.set("search", opts.search);
    const qs = params.toString();
    const { data } = await apiGet<{ data: ApiStudent[] }>(
      `/api/students${qs ? `?${qs}` : ""}`
    );
    return data;
  },

  async getStudentsByClass(classId) {
    const { data } = await apiGet<{ data: ApiStudent[] }>(
      `/api/classes/${classId}/students`
    );
    return data;
  },

  async searchStudents(q) {
    return studentProvider.listStudents({ search: q });
  },
};

/** 반 id → 반 정보 맵 (치환문구 #반/#학년 해석용). */
export async function getClassMap(): Promise<Map<number, ApiClass>> {
  const classes = await studentProvider.listClasses();
  return new Map(classes.map((c) => [c.id, c]));
}
