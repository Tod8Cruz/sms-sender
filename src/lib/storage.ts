import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";

// 서류/이미지 업로드 저장소.
// - 프로덕션: BLOB_READ_WRITE_TOKEN 이 있으면 Vercel Blob 사용.
// - 로컬 개발: 토큰이 없으면 프로젝트 .data/uploads 디렉터리에 저장.
//   (로컬 파일은 /api/files/[id] 라우트가 인증 후 스트리밍한다.)
//
// fileUrl 컬럼 저장 형식:
//   - Blob:  "https://...."  (공개 URL — 라우트에서 redirect)
//   - 로컬:  "local:<key>"   (라우트에서 .data/uploads/<key> 를 읽어 스트리밍)

const LOCAL_DIR = path.join(process.cwd(), ".data", "uploads");

export const ALLOWED_MIME = ["application/pdf", "image/jpeg", "image/png"];
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB
export const LOCAL_PREFIX = "local:";

function safeName(name: string): string {
  return name.replace(/[^\w.\-가-힣]/g, "_").slice(0, 120);
}

/** 업로드 파일을 저장하고 fileUrl 문자열을 반환한다. */
export async function saveUpload(file: File): Promise<string> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const key = `${randomUUID()}__${safeName(file.name)}`;

  if (token) {
    // @vercel/blob 가 설치되어 있지 않아도 빌드가 깨지지 않도록 번들러에
    // 보이지 않는 런타임 동적 import 사용. (이 분기는 토큰이 있을 때만 실행)
    const dynamicImport = new Function("s", "return import(s)") as (
      s: string
    ) => Promise<{
      put: (k: string, body: File, opts: object) => Promise<{ url: string }>;
    }>;
    const blob = await dynamicImport("@vercel/blob");
    const result = await blob.put(`sender-docs/${key}`, file, {
      access: "public",
      token,
    });
    return result.url;
  }

  // 로컬 파일 저장
  await mkdir(LOCAL_DIR, { recursive: true });
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(LOCAL_DIR, key), buf);
  return `${LOCAL_PREFIX}${key}`;
}

/** 로컬 저장 파일을 읽는다(경로 탈출 방지). */
export async function readLocalUpload(key: string): Promise<Buffer> {
  if (key.includes("/") || key.includes("\\") || key.includes("..")) {
    throw new Error("invalid key");
  }
  return readFile(path.join(LOCAL_DIR, key));
}

/** 확장자로 Content-Type 추정. */
export function mimeFromKey(key: string): string {
  const ext = key.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "application/pdf";
  if (ext === "png") return "image/png";
  return "image/jpeg";
}
