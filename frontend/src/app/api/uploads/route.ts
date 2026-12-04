import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";

/** Stay under Vercel serverless body limit (~4.5 MB). */
const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function extensionFor(type: string) {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  if (type === "image/gif") return "gif";
  return "jpg";
}

async function storeLocally(filename: string, buffer: Buffer) {
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadsDir, { recursive: true });
  await writeFile(path.join(uploadsDir, filename), buffer);
  return `/uploads/${filename}`;
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ detail: "No file uploaded" }, { status: 400 });
    }
    if (!ALLOWED.has(file.type)) {
      return NextResponse.json(
        { detail: "Only JPEG, PNG, WebP or GIF images are allowed" },
        { status: 400 },
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { detail: "Image must be 4 MB or smaller" },
        { status: 400 },
      );
    }

    const filename = `${crypto.randomUUID()}.${extensionFor(file.type)}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

    let fileUrl: string;
    let storage: "blob" | "local";

    if (blobToken) {
      const blob = await put(`uploads/${filename}`, buffer, {
        access: "public",
        contentType: file.type,
        token: blobToken,
      });
      fileUrl = blob.url;
      storage = "blob";
    } else if (process.env.NODE_ENV !== "production") {
      fileUrl = await storeLocally(filename, buffer);
      storage = "local";
    } else {
      console.error(
        "[uploads] BLOB_READ_WRITE_TOKEN is required in production",
      );
      return NextResponse.json(
        { detail: "File storage is not configured" },
        { status: 503 },
      );
    }

    await writeAuditLog({
      actorEmail: auth.email,
      action: "upload.create",
      targetType: "Upload",
      targetLabel: filename,
      details: `${storage}; ${file.type}; ${file.size} bytes`,
    });

    return NextResponse.json(
      { file_url: fileUrl, storage },
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error, 500);
  }
}
