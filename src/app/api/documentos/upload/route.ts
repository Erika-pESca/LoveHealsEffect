import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import {
  getMimeTypeFromFilename,
  getSessionFromRequest,
  isAllowedDocumentFile,
  MAX_DOC_SIZE_BYTES,
  resolveUserFichaId,
  saveLocalDocument,
} from "@/lib/local-documents";
import { analyzeUploadedDocument } from "@/lib/lector-documentos";
import {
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
  const cloudName =
    readDotEnvKey("CLOUDINARY_CLOUD_NAME") ||
    (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey =
    readDotEnvKey("CLOUDINARY_API_KEY") ||
    (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret =
    readDotEnvKey("CLOUDINARY_API_SECRET") ||
    (process.env.CLOUDINARY_API_SECRET || "").trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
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

async function tryUploadPatientDocToR2(
  fichaId: number,
  file: File,
  buffer: Buffer
): Promise<{
  archivoNombre: string;
  archivoStorageName: string;
  archivoRuta: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: "r2";
} | null> {
  if (!getR2Config()) return null;

  try {
    const safeName = sanitizeObjectName(file.name);
    const rand = crypto.randomBytes(4).toString("hex");
    const key = `ficha-${fichaId}/${Date.now()}-${rand}-${safeName}`;
    const mimeType = file.type || getMimeTypeFromFilename(file.name);

    const uploaded = await uploadBufferToR2({
      bucketType: "private",
      key,
      buffer,
      contentType: mimeType,
    });

    return {
      archivoNombre: file.name,
      archivoStorageName: uploaded.key,
      archivoRuta: uploaded.url,
      mimeType,
      sizeBytes: file.size,
      storageProvider: "r2",
    };
  } catch (err) {
    console.error("Error subiendo documento privado a Cloudflare R2:", err);
    return null;
  }
}

async function tryUploadPatientDocToCloudinary(
  fichaId: number,
  file: File,
  buffer: Buffer
): Promise<{
  archivoNombre: string;
  archivoStorageName: string;
  archivoRuta: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: "cloudinary";
} | null> {
  const cfg = getCloudinaryConfig();
  if (!cfg) return null;

  try {
    const folder = `love-heals-effect/pacientes/ficha-${fichaId}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signCloudinaryParams({ folder, timestamp }, cfg.apiSecret);

    const ext = path.extname(file.name).toLowerCase();
    const isImage = [".jpg", ".jpeg", ".png", ".webp"].includes(ext);
    const resourceType = isImage ? "image" : "raw";
    const mimeType = file.type || getMimeTypeFromFilename(file.name);

    const cloudForm = new FormData();
    cloudForm.append("file", new Blob([new Uint8Array(buffer)], { type: mimeType }), file.name);
    cloudForm.append("api_key", cfg.apiKey);
    cloudForm.append("timestamp", String(timestamp));
    cloudForm.append("folder", folder);
    cloudForm.append("signature", signature);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${cfg.cloudName}/${resourceType}/upload`,
      { method: "POST", body: cloudForm }
    );

    if (!res.ok) return null;
    const json = await res.json();
    if (!json?.secure_url) return null;

    return {
      archivoNombre: file.name,
      archivoStorageName: String(json.public_id || ""),
      archivoRuta: String(json.secure_url),
      mimeType,
      sizeBytes: file.size,
      storageProvider: "cloudinary",
    };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: "Sesión no iniciada" },
        { status: 401 }
      );
    }

    const fichaId = await resolveUserFichaId(session);
    if (!fichaId) {
      return NextResponse.json(
        { ok: false, error: "No se encontró una ficha de paciente vinculada." },
        { status: 404 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const rawLang = String(
      formData.get("lang") || req.nextUrl.searchParams.get("lang") || "en"
    ).trim();
    const lang: "en" | "es" = rawLang === "es" ? "es" : "en";
    const isEs = lang === "es";

    if (!(file instanceof File)) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Debes adjuntar un archivo válido."
            : "Please attach a valid file.",
        },
        { status: 400 }
      );
    }

    if (!isAllowedDocumentFile(file.name)) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Formato no permitido. Usa PDF, Word (.doc, .docx) o imagen (.jpg, .png, .webp)."
            : "Unsupported format. Use PDF, Word (.doc, .docx), or image (.jpg, .png, .webp).",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_DOC_SIZE_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "El archivo debe pesar entre 1 byte y 10 MB."
            : "File size must be between 1 byte and 10 MB.",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // Ejecutar en paralelo: lectura híbrida (script local + visión PONO) + guardado privado en Cloudflare R2
    const [analyzed, cloudSaved] = await Promise.all([
      analyzeUploadedDocument(
        buffer,
        file.name,
        file.type || getMimeTypeFromFilename(file.name),
        lang
      ),
      (async () => {
        const r2Res = await tryUploadPatientDocToR2(fichaId, file, buffer);
        if (r2Res) return r2Res;
        return tryUploadPatientDocToCloudinary(fichaId, file, buffer);
      })(),
    ]);

    const saved = cloudSaved || {
      ...(await saveLocalDocument(
        fichaId,
        new File([new Uint8Array(buffer)], file.name, {
          type: file.type || getMimeTypeFromFilename(file.name),
        })
      )),
      storageProvider: "local" as const,
    };

    return NextResponse.json({
      ok: true,
      ...saved,
      resumenExtraido: analyzed.resumenExtraido,
      hallazgosClave: analyzed.hallazgosClave,
      categoriaOrigen: analyzed.categoriaOrigen,
    });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: error?.message || "No se pudo guardar el archivo." },
      { status: 400 }
    );
  }
}
