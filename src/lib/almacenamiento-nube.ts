import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketPublic: string;
  bucketPrivate: string;
  publicUrl: string;
}

export interface BunnyStreamConfig {
  libraryId: string;
  cdnHost: string;
  apiKey: string;
}

function readEnvVar(key: string): string {
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
    const m = raw.match(new RegExp(`^${key}=(.+)$`, "m"));
    if (m) {
      return m[1].trim().replace(/^["']|["']$/g, "");
    }
  } catch {
    // En producción (Netlify/Vercel) puede no existir archivo .env en disco
  }
  return (process.env[key] || "").trim().replace(/^["']|["']$/g, "");
}

function normalizeHttpUrl(raw: string): string {
  const fixed = raw.trim().replace(/^h+ttps?:\/\//i, (match) =>
    match.toLowerCase().startsWith("hhttps")
      ? "https://"
      : match.toLowerCase()
  );
  return fixed.replace(/\/+$/, "");
}

export function getR2Config(): R2Config | null {
  const accountId = readEnvVar("R2_ACCOUNT_ID");
  const accessKeyId = readEnvVar("R2_ACCESS_KEY_ID");
  const secretAccessKey = readEnvVar("R2_SECRET_ACCESS_KEY");
  const bucketPublic = readEnvVar("R2_BUCKET_PUBLIC") || "love-heals-media";
  const bucketPrivate =
    readEnvVar("R2_BUCKET_PRIVATE") || "love-heals-documentos";
  const publicUrl = normalizeHttpUrl(readEnvVar("R2_PUBLIC_URL"));

  if (!accountId || !accessKeyId || !secretAccessKey || !publicUrl) {
    return null;
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketPublic,
    bucketPrivate,
    publicUrl,
  };
}

export function getR2Client(cfg: R2Config): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
}

export function sanitizeObjectName(fileName: string): string {
  const ext = path.extname(fileName || "").toLowerCase();
  const base = path.basename(fileName || "archivo", ext);
  const cleanBase = base
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const cleanExt = ext.replace(/[^a-z0-9.]/g, "");
  return `${cleanBase || "archivo"}${cleanExt}`;
}

export async function createR2PresignedPublicUpload(params: {
  folder?: string;
  fileName: string;
  contentType?: string;
}): Promise<{
  uploadUrl: string;
  publicUrl: string;
  key: string;
  contentType: string;
}> {
  const cfg = getR2Config();
  if (!cfg) {
    throw new Error("Cloudflare R2 no está configurado en el servidor.");
  }

  const cleanFolder = String(params.folder || "recursos")
    .replace(/^love-heals-effect\//i, "")
    .replace(/[^a-zA-Z0-9/_-]/g, "")
    .replace(/^\/+|\/+$/g, "");
  const safeName = sanitizeObjectName(params.fileName || "archivo");
  const rand = crypto.randomBytes(4).toString("hex");
  const key = `${cleanFolder || "recursos"}/${Date.now()}-${rand}-${safeName}`;
  const contentType =
    (params.contentType || "").trim() || "application/octet-stream";

  const client = getR2Client(cfg);
  const cmd = new PutObjectCommand({
    Bucket: cfg.bucketPublic,
    Key: key,
    ContentType: contentType,
  });
  const uploadUrl = await getSignedUrl(client, cmd, { expiresIn: 900 });

  return {
    uploadUrl,
    publicUrl: `${cfg.publicUrl}/${key}`,
    key,
    contentType,
  };
}

export async function uploadBufferToR2(params: {
  bucketType: "public" | "private";
  key: string;
  buffer: Buffer;
  contentType?: string;
}): Promise<{ key: string; url: string }> {
  const cfg = getR2Config();
  if (!cfg) {
    throw new Error("Cloudflare R2 no está configurado en el servidor.");
  }

  const bucket =
    params.bucketType === "public" ? cfg.bucketPublic : cfg.bucketPrivate;
  const contentType =
    (params.contentType || "").trim() || "application/octet-stream";

  const client = getR2Client(cfg);
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.buffer,
      ContentType: contentType,
    })
  );

  return {
    key: params.key,
    url:
      params.bucketType === "public"
        ? `${cfg.publicUrl}/${params.key}`
        : `r2-private://${params.key}`,
  };
}

export async function downloadBufferFromR2(params: {
  bucketType: "public" | "private";
  key: string;
}): Promise<{ buffer: Buffer; contentType: string | null }> {
  const cfg = getR2Config();
  if (!cfg) {
    throw new Error("Cloudflare R2 no está configurado en el servidor.");
  }

  const bucket =
    params.bucketType === "public" ? cfg.bucketPublic : cfg.bucketPrivate;
  const client = getR2Client(cfg);
  const res = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: params.key,
    })
  );

  if (!res.Body) {
    throw new Error("Archivo vacío o no encontrado en Cloudflare R2.");
  }

  const bytes = await res.Body.transformToByteArray();
  return {
    buffer: Buffer.from(bytes),
    contentType: res.ContentType || null,
  };
}

export async function deleteFromR2(params: {
  bucketType: "public" | "private";
  key: string;
}): Promise<void> {
  const cfg = getR2Config();
  if (!cfg || !params.key) return;

  const bucket =
    params.bucketType === "public" ? cfg.bucketPublic : cfg.bucketPrivate;
  try {
    const client = getR2Client(cfg);
    await client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: params.key,
      })
    );
  } catch {
    // Silencioso si el objeto ya no existe en el bucket
  }
}

export function getBunnyStreamConfig(): BunnyStreamConfig | null {
  const libraryId = readEnvVar("BUNNY_STREAM_LIBRARY_ID");
  const cdnHost = readEnvVar("BUNNY_STREAM_CDN_HOST");
  const apiKey = readEnvVar("BUNNY_STREAM_API_KEY");

  if (!libraryId || !cdnHost || !apiKey) {
    return null;
  }

  return { libraryId, cdnHost, apiKey };
}

export async function createBunnyDirectVideoUpload(params: {
  title?: string;
}): Promise<{
  libraryId: string;
  videoId: string;
  expirationTime: number;
  signature: string;
  tusEndpoint: string;
  embedUrl: string;
  thumbnailUrl: string;
}> {
  const cfg = getBunnyStreamConfig();
  if (!cfg) {
    throw new Error("Bunny Stream no está configurado en el servidor.");
  }

  const cleanTitle =
    String(params.title || "Video Love Heals Effect").trim().slice(0, 140) ||
    "Video Love Heals Effect";

  const createRes = await fetch(
    `https://video.bunnycdn.com/library/${cfg.libraryId}/videos`,
    {
      method: "POST",
      headers: {
        AccessKey: cfg.apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ title: cleanTitle }),
    }
  );

  const created = await createRes.json().catch(() => ({}));
  if (!createRes.ok || !created?.guid) {
    throw new Error(
      created?.message ||
        created?.Message ||
        `Bunny Stream rechazó la creación del video (${createRes.status}).`
    );
  }

  const videoId = String(created.guid);
  const expirationTime = Math.floor(Date.now() / 1000) + 3600;
  const signature = crypto
    .createHash("sha256")
    .update(`${cfg.libraryId}${cfg.apiKey}${expirationTime}${videoId}`)
    .digest("hex");

  return {
    libraryId: cfg.libraryId,
    videoId,
    expirationTime,
    signature,
    tusEndpoint: "https://video.bunnycdn.com/tusupload",
    embedUrl: `https://iframe.mediadelivery.net/embed/${cfg.libraryId}/${videoId}`,
    thumbnailUrl: `https://${cfg.cdnHost}/${videoId}/thumbnail.jpg`,
  };
}

export async function deleteBunnyVideo(videoId: string): Promise<void> {
  const cfg = getBunnyStreamConfig();
  const cleanId = String(videoId || "").trim();
  if (!cfg || !cleanId) return;

  try {
    await fetch(
      `https://video.bunnycdn.com/library/${cfg.libraryId}/videos/${encodeURIComponent(cleanId)}`,
      {
        method: "DELETE",
        headers: {
          AccessKey: cfg.apiKey,
          Accept: "application/json",
        },
      }
    );
  } catch {
    // Silencioso si el video ya fue eliminado
  }
}

export async function deleteMediaByUrl(rawUrl: string): Promise<void> {
  const url = String(rawUrl || "").trim();
  if (!url) return;

  // 1. Video en Bunny Stream: https://iframe.mediadelivery.net/embed/{libraryId}/{videoId}
  const bunnyMatch = url.match(
    /iframe\.mediadelivery\.net\/embed\/(\d+)\/([a-zA-Z0-9-]+)/i
  );
  if (bunnyMatch?.[2]) {
    await deleteBunnyVideo(bunnyMatch[2]);
    return;
  }

  // 2. Archivo en bucket público de Cloudflare R2
  const r2Cfg = getR2Config();
  if (r2Cfg && url.startsWith(`${r2Cfg.publicUrl}/`)) {
    const key = decodeURIComponent(
      url.slice(r2Cfg.publicUrl.length + 1).split("?")[0]
    );
    if (key) {
      await deleteFromR2({ bucketType: "public", key });
    }
  }
}
