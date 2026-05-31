import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { senderDocuments, senderNumbers } from "@/db/schema";
import { verifySession } from "@/lib/dal";
import {
  readLocalUpload,
  mimeFromKey,
  getBlobStream,
  LOCAL_PREFIX,
  BLOB_PREFIX,
} from "@/lib/storage";

// 서류 파일 스트리밍. 소유자 또는 관리자만 접근 가능.
// proxy.ts 의 matcher가 /api 를 제외하므로 여기서 직접 인증한다.
export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const user = await verifySession();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const { id } = await ctx.params;
  const docId = Number(id);
  if (!Number.isInteger(docId)) {
    return new NextResponse("Bad Request", { status: 400 });
  }

  const [row] = await db
    .select({
      fileUrl: senderDocuments.fileUrl,
      ownerId: senderNumbers.userId,
    })
    .from(senderDocuments)
    .innerJoin(senderNumbers, eq(senderDocuments.senderNumberId, senderNumbers.id))
    .where(eq(senderDocuments.id, docId))
    .limit(1);

  if (!row) return new NextResponse("Not Found", { status: 404 });
  if (user.role !== "admin" && row.ownerId !== user.id) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  if (row.fileUrl.startsWith(LOCAL_PREFIX)) {
    const key = row.fileUrl.slice(LOCAL_PREFIX.length);
    try {
      const buf = await readLocalUpload(key);
      const displayName = key.split("__").pop() ?? key;
      return new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type": mimeFromKey(key),
          "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(displayName)}`,
          "Cache-Control": "private, no-store",
        },
      });
    } catch {
      return new NextResponse("Not Found", { status: 404 });
    }
  }

  if (row.fileUrl.startsWith(BLOB_PREFIX)) {
    const pathname = row.fileUrl.slice(BLOB_PREFIX.length);
    try {
      const blob = await getBlobStream(pathname);
      if (!blob) return new NextResponse("Not Found", { status: 404 });
      const displayName = pathname.split("__").pop() ?? pathname;
      return new NextResponse(blob.stream, {
        headers: {
          "Content-Type": blob.contentType,
          "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(displayName)}`,
          "Cache-Control": "private, no-store",
        },
      });
    } catch {
      return new NextResponse("Not Found", { status: 404 });
    }
  }

  return new NextResponse("Not Found", { status: 404 });
}
