import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/local-documents";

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

/**
 * GET: Entrega una firma segura para que Admin o Sanador suban videos, audios,
 * PDFs o portadas directamente a Cloudinary desde el navegador (sin límite de tamaño del servidor).
 */
export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || !canManageMedia(session.rol)) {
    return NextResponse.json(
      { ok: false, error: "No autorizado para subir recursos multimedia." },
      { status: 401 }
    );
  }

  const cfg = getCloudinaryConfig();
  if (!cfg) {
    return NextResponse.json(
      { ok: false, error: "Cloudinary no está configurado en .env" },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(req.url);
  const rawFolder = searchParams.get("folder") || "love-heals-effect/recursos";
  const folder = rawFolder.replace(/[^a-zA-Z0-9/_-]/g, "");
  const timestamp = Math.floor(Date.now() / 1000);

  const signature = signCloudinaryParams(
    { folder, timestamp },
    cfg.apiSecret
  );

  return NextResponse.json({
    ok: true,
    cloudName: cfg.cloudName,
    apiKey: cfg.apiKey,
    timestamp,
    folder,
    signature,
  });
}

/**
 * POST: Subida directa desde el servidor hacia Cloudinary (útil para portadas, PDFs o audios ligeros).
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

    const cfg = getCloudinaryConfig();
    if (!cfg) {
      return NextResponse.json(
        { ok: false, error: "Cloudinary no está configurado en .env" },
        { status: 500 }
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
      { ok: false, error: error?.message || "Error subiendo a Cloudinary." },
      { status: 500 }
    );
  }
}
