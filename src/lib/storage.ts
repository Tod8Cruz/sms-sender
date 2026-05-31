import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";

// 서류/이미지 업로드 저장소. 발신번호 서류는 민감 개인정보(PII)이므로
// 공개 URL을 두지 않고, 항상 인증된 /api/files/[id] 라우트로만 접근한다.
// - 프로덕션: BLOB_READ_WRITE_TOKEN 이 있으면 Vercel Blob(비공개)에 저장.
// - 로컬 개발: 토큰이 없으면 프로젝트 .data/uploads 디렉터리에 저장.
//
// fileUrl 컬럼 저장 형식(둘 다 공개 접근 불가, 라우트가 인증 후 스트리밍):
//   - Blob:  "blob:<pathname>"  (private 블롭 — get()으로 받아 스트리밍)
//   - 로컬:  "local:<key>"      (.data/uploads/<key> 를 읽어 스트리밍)

const LOCAL_DIR = path.join(process.cwd(), ".data", "uploads");

export const ALLOWED_MIME = ["application/pdf", "image/jpeg", "image/png"];
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB
export const LOCAL_PREFIX = "local:";
export const BLOB_PREFIX = "blob:";

function safeName(name: string): string {
  return name.replace(/[^\w.\-가-힣]/g, "_").slice(0, 120);
}

/** 업로드 파일을 저장하고 fileUrl 문자열을 반환한다. */
export async function saveUpload(file: File): Promise<string> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const key = `${randomUUID()}__${safeName(file.name)}`;

  if (token) {
    const { put } = await import("@vercel/blob");
    const result = await put(`sender-docs/${key}`, file, {
      access: "private",
      contentType: file.type || undefined,
      token,
    });
    return `${BLOB_PREFIX}${result.pathname}`;
  }

  // 로컬 파일 저장
  await mkdir(LOCAL_DIR, { recursive: true });
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(LOCAL_DIR, key), buf);
  return `${LOCAL_PREFIX}${key}`;
}

/** 비공개 Blob 콘텐츠를 스트림으로 받는다(인증된 라우트에서만 호출). */
export async function getBlobStream(pathname: string): Promise<{
  stream: ReadableStream;
  contentType: string;
} | null> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const { get } = await import("@vercel/blob");
  const result = await get(pathname, { access: "private", token });
  if (!result || !result.stream) return null;
  return {
    stream: result.stream,
    contentType: result.blob.contentType ?? mimeFromKey(pathname),
  };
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
