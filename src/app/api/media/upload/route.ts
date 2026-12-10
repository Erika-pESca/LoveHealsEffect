import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/local-documents";
import {
  createBunnyDirectVideoUpload,
  createR2PresignedPublicUpload,
  deleteBunnyVideo,
  deleteMediaByUrl,
  getBunnyStreamConfig,
  getR2Config,
  sanitizeObjectName,
  uploadBufferToR2,
} from "@/lib/almacenamiento-nube";

function readDotEnvKey(key: string): string {
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
    const m = raw.match(new RegExp(`^${key}=(.+)$`, "m"));
    return m ? m[1].trim().replace(/^["']|["']$/g, "") : "";
  } catch {
    return "";
  }
}

function getCloudinaryConfig() {
  const cloudName = readDotEnvKey("CLOUDINARY_CLOUD_NAME") || (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = readDotEnvKey("CLOUDINARY_API_KEY") || (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = readDotEnvKey("CLOUDINARY_API_SECRET") || (process.env.CLOUDINARY_API_SECRET || "").trim();
  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }
  return { cloudName, apiKey, apiSecret };
}

function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string
): string {
  const sorted = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== "")
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return crypto
    .createHash("sha1")
    .update(`${sorted}${apiSecret}`)
    .digest("hex");
}

function canManageMedia(rol?: string) {
  return rol === "admin" || rol === "sanador";
}

function isVideoUpload(fileName: string, contentType: string): boolean {
  if (contentType.toLowerCase().startsWith("video/")) return true;
  return /\.(mp4|mov|webm|m4v|avi|mkv)$/i.test(fileName);
}

/**
 * GET: Entrega una autorización directa desde el navegador (sin pasar el archivo por la RAM del servidor):
 * - Videos -> Bunny Stream (streaming adaptativo HLS)
 * - Imágenes, audios y PDFs -> Cloudflare R2 (bucket público con URL firmada PUT)
 * - Respaldo -> Cloudinary si R2 no está configurado
 */
export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || !canManageMedia(session.rol)) {
    return NextResponse.json(
      { ok: false, error: "No autorizado para subir recursos multimedia." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const rawFolder = searchParams.get("folder") || "love-heals-effect/recursos";
  const folder = rawFolder.replace(/[^a-zA-Z0-9/_-]/g, "");
  const fileName = searchParams.get("fileName") || "archivo";
  const contentType = searchParams.get("contentType") || "application/octet-stream";
  const title = searchParams.get("title") || fileName;
  const preferDirect = searchParams.get("preferDirect") === "1";

  try {
    if (!preferDirect && isVideoUpload(fileName, contentType) && getBunnyStreamConfig()) {
      const bunny = await createBunnyDirectVideoUpload({ title });
      return NextResponse.json({
        ok: true,
        provider: "bunny",
        ...bunny,
      });
    }

    if (getR2Config()) {
      const r2 = await createR2PresignedPublicUpload({
        folder,
        fileName,
        contentType,
      });
      return NextResponse.json({
        ok: true,
        provider: "r2",
        ...r2,
      });
    }
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "No se pudo autorizar la subida en la nube." },
      { status: 500 }
    );
  }

  const cfg = getCloudinaryConfig();
  if (!cfg) {
    return NextResponse.json(
      { ok: false, error: "Almacenamiento en la nube no configurado en .env" },
      { status: 500 }
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);

  const signature = signCloudinaryParams(
    { folder, timestamp },
    cfg.apiSecret
  );

  return NextResponse.json({
    ok: true,
    provider: "cloudinary",
    cloudName: cfg.cloudName,
    apiKey: cfg.apiKey,
    timestamp,
    folder,
    signature,
  });
}

/**
 * POST: Subida directa desde el servidor hacia Cloudflare R2 (o Cloudinary de respaldo).
 */
export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session || !canManageMedia(session.rol)) {
      return NextResponse.json(
        { ok: false, error: "No autorizado para subir recursos multimedia." },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") || "love-heals-effect/recursos");
    const folder = folderRaw.replace(/[^a-zA-Z0-9/_-]/g, "");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Debes adjuntar un archivo válido." },
        { status: 400 }
      );
    }

    const r2Cfg = getR2Config();
    if (r2Cfg) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const cleanFolder = folder
        .replace(/^love-heals-effect\//i, "")
        .replace(/^\/+|\/+$/g, "");
      const safeName = sanitizeObjectName(file.name);
      const rand = crypto.randomBytes(4).toString("hex");
      const key = `${cleanFolder || "recursos"}/${Date.now()}-${rand}-${safeName}`;
      const uploaded = await uploadBufferToR2({
        bucketType: "public",
        key,
        buffer,
        contentType: file.type || "application/octet-stream",
      });
      return NextResponse.json({
        ok: true,
        provider: "r2",
        url: uploaded.url,
        public_id: uploaded.key,
        bytes: buffer.length,
      });
    }

    const cfg = getCloudinaryConfig();
    if (!cfg) {
      return NextResponse.json(
        { ok: false, error: "Almacenamiento en la nube no configurado en .env" },
        { status: 500 }
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signCloudinaryParams({ folder, timestamp }, cfg.apiSecret);

    const cloudForm = new FormData();
    cloudForm.append("file", file);
    cloudForm.append("api_key", cfg.apiKey);
    cloudForm.append("timestamp", String(timestamp));
    cloudForm.append("folder", folder);
    cloudForm.append("signature", signature);

    const uploadRes = await fetch(
      `https://api.cloudinary.com/v1_1/${cfg.cloudName}/auto/upload`,
      { method: "POST", body: cloudForm }
    );
    const json = await uploadRes.json();

    if (!uploadRes.ok || json.error) {
      return NextResponse.json(
        {
          ok: false,
          error: json?.error?.message || "Cloudinary rechazó el archivo.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      url: json.secure_url,
      public_id: json.public_id,
      resource_type: json.resource_type,
      format: json.format,
      duration: json.duration || null,
      bytes: json.bytes || null,
    });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: error?.message || "Error subiendo a la nube." },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Permite eliminar un archivo recién subido o cancelar un video en curso
 * en Cloudflare R2 o Bunny Stream cuando el Admin o Sanador se equivoca de archivo.
 */
export async function DELETE(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session || !canManageMedia(session.rol)) {
      return NextResponse.json(
        { ok: false, error: "No autorizado." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const url = String(body?.url || "").trim();
    const videoId = String(body?.videoId || "").trim();

    if (videoId) {
      await deleteBunnyVideo(videoId);
    }
    if (url) {
      await deleteMediaByUrl(url);
    }

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: error?.message || "No se pudo eliminar el archivo." },
      { status: 500 }
    );
  }
}
