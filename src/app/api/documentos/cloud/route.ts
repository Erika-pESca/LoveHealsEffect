import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import {
  getMimeTypeFromFilename,
  getSessionFromRequest,
  resolveUserFichaId,
} from "@/lib/local-documents";
import { downloadBufferFromR2 } from "@/lib/almacenamiento-nube";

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

function parseCloudinaryUrl(rawUrl: string, expectedCloudName: string) {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.hostname !== "res.cloudinary.com") return null;

  const segments = parsed.pathname.split("/").filter(Boolean);
  // Esperado: [cloudName, resourceType, deliveryType, ...rest]
  if (segments.length < 4 || segments[0] !== expectedCloudName) return null;

  const resourceType = segments[1];
  if (resourceType !== "raw" && resourceType !== "image" && resourceType !== "video") {
    return null;
  }
  const deliveryType = segments[2] || "upload";

  let rest = segments.slice(3);
  if (rest[0] && /^v\d+$/.test(rest[0])) {
    rest = rest.slice(1);
  }
  if (rest.length === 0) return null;

  const fullPath = decodeURIComponent(rest.join("/"));
  return { resourceType, deliveryType, fullPath };
}

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
    }

    const rawUrl = req.nextUrl.searchParams.get("url") || "";
    const fileNameParam = req.nextUrl.searchParams.get("name") || "documento.pdf";
    const download = req.nextUrl.searchParams.get("download") === "1";

    if (session.rol === "sanador") {
      return NextResponse.json(
        { ok: false, error: "Los sanadores no pueden abrir ni descargar documentos clínicos de la paciente." },
        { status: 403 }
      );
    }
    if (download && session.rol !== "paciente") {
      return NextResponse.json(
        { ok: false, error: "Solo la paciente titular puede descargar documentos o reportes." },
        { status: 403 }
      );
    }

    // Documentos médicos privados alojados en Cloudflare R2 (bucket privado)
    if (rawUrl.startsWith("r2-private://")) {
      const key = rawUrl.slice("r2-private://".length).replace(/^\/+/, "");
      if (!key) {
        return NextResponse.json(
          { ok: false, error: "Ruta de documento R2 inválida." },
          { status: 400 }
        );
      }

      if (session.rol === "paciente" || session.rol === "cuidador") {
        const fichaId = await resolveUserFichaId(session);
        if (!fichaId || !key.startsWith(`ficha-${fichaId}/`)) {
          return NextResponse.json(
            { ok: false, error: "No autorizado para ver este documento." },
            { status: 403 }
          );
        }
      }

      const { buffer, contentType } = await downloadBufferFromR2({
        bucketType: "private",
        key,
      });
      const inferredMime =
        contentType && !contentType.includes("application/octet-stream")
          ? contentType
          : getMimeTypeFromFilename(fileNameParam || key);
      const safeName = path.basename(fileNameParam || key);

      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": inferredMime,
          "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${encodeURIComponent(safeName)}"`,
          "Cache-Control": "private, max-age=3600",
        },
      });
    }

    const cfg = getCloudinaryConfig();
    if (!cfg) {
      return NextResponse.json(
        { ok: false, error: "Cloudinary no está configurado en el servidor." },
        { status: 500 }
      );
    }

    const parsed = parseCloudinaryUrl(rawUrl, cfg.cloudName);
    if (!parsed) {
      return NextResponse.json(
        { ok: false, error: "URL de documento inválida." },
        { status: 400 }
      );
    }

    // 1. Intentar descarga directa primero
    let upstream = await fetch(rawUrl);

    // 2. Si Cloudinary bloquea entrega anónima (401 deny / ACL failure), usar endpoint firmado de descarga
    if (!upstream.ok) {
      const timestamp = Math.floor(Date.now() / 1000);
      const ext = path.extname(parsed.fullPath).replace(/^\./, "");
      const isRaw = parsed.resourceType === "raw";
      const publicId = isRaw
        ? parsed.fullPath
        : ext
          ? parsed.fullPath.slice(0, -(ext.length + 1))
          : parsed.fullPath;

      const signParams: Record<string, string | number> = {
        public_id: publicId,
        timestamp,
        type: parsed.deliveryType,
      };
      if (!isRaw && ext) {
        signParams.format = ext;
      }

      const signature = signCloudinaryParams(signParams, cfg.apiSecret);
      const dlUrl = new URL(
        `https://api.cloudinary.com/v1_1/${cfg.cloudName}/${parsed.resourceType}/download`
      );
      dlUrl.searchParams.set("api_key", cfg.apiKey);
      dlUrl.searchParams.set("public_id", publicId);
      dlUrl.searchParams.set("type", parsed.deliveryType);
      if (!isRaw && ext) dlUrl.searchParams.set("format", ext);
      dlUrl.searchParams.set("timestamp", String(timestamp));
      dlUrl.searchParams.set("signature", signature);

      upstream = await fetch(dlUrl.toString());
    }

    if (!upstream.ok) {
      return NextResponse.json(
        { ok: false, error: `No se pudo recuperar el documento (${upstream.status}).` },
        { status: upstream.status }
      );
    }

    const arrayBuffer = await upstream.arrayBuffer();
    const inferredMime =
      upstream.headers.get("content-type") &&
      !upstream.headers.get("content-type")?.includes("application/octet-stream")
        ? upstream.headers.get("content-type")!
        : getMimeTypeFromFilename(fileNameParam || parsed.fullPath);

    const safeName = path.basename(fileNameParam || parsed.fullPath);

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": inferredMime,
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${encodeURIComponent(safeName)}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Error sirviendo documento." },
      { status: 500 }
    );
  }
}
