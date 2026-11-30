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

/**
 * Entrega PDFs almacenados en Cloudinary de forma firmada y privada (`inline`),
 * evitando el bloqueo 401 ACL de cuentas gratuitas y protegiendo el documento
 * para que solo usuarios con sesión activa en Love Heals Effect puedan leerlo.
 */
export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return new NextResponse("No autorizado", { status: 401 });
    }

    const rawUrl = req.nextUrl.searchParams.get("url") || "";
    if (!rawUrl.startsWith("https://res.cloudinary.com/")) {
      return NextResponse.redirect(rawUrl);
    }

    const cfg = getCloudinaryConfig();
    if (!cfg) {
      return new NextResponse("Cloudinary no configurado", { status: 500 });
    }

    // Extraer resource_type (image o raw) y public_id de la URL de Cloudinary
    // Ej: https://res.cloudinary.com/vw1e1qma/image/upload/v1795995078/love-heals-effect/recursos/qj56jeglqhlo0uido0vl.pdf
    const m = rawUrl.match(
      /res\.cloudinary\.com\/[^/]+\/(image|raw|video)\/upload\/(?:v\d+\/)?(.+?)(?:\.pdf)?(?:\?.*)?$/i
    );
    if (!m) {
      return NextResponse.redirect(rawUrl);
    }

    const resourceType = m[1].toLowerCase();
    const rawPublicId = decodeURIComponent(m[2]);
    // En 'raw', el public_id suele incluir la extensión .pdf; en 'image', va sin .pdf y con format=pdf
    const publicId =
      resourceType === "raw" && !rawPublicId.toLowerCase().endsWith(".pdf")
        ? `${rawPublicId}.pdf`
        : rawPublicId.replace(/\.pdf$/i, "");

    const timestamp = Math.floor(Date.now() / 1000);
    const params: Record<string, string | number> = {
      public_id: publicId,
      timestamp,
      type: "upload",
      ...(resourceType === "raw" ? {} : { format: "pdf" }),
    };

    const sortedStr = Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join("&");
    const signature = crypto
      .createHash("sha1")
      .update(`${sortedStr}${cfg.apiSecret}`)
      .digest("hex");

    const downloadUrl = `https://api.cloudinary.com/v1_1/${cfg.cloudName}/${resourceType}/download?${sortedStr}&api_key=${cfg.apiKey}&signature=${signature}`;

    const upstream = await fetch(downloadUrl);
    if (!upstream.ok || !upstream.body) {
      return new NextResponse("No se pudo abrir el PDF desde Cloudinary", {
        status: upstream.status || 502,
      });
    }

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="documento-love-heals.pdf"',
        "Cache-Control": "private, max-age=1800",
      },
    });
  } catch {
    return new NextResponse("Error cargando documento PDF", { status: 500 });
  }
}
