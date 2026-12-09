import crypto from "crypto";
import fs from "fs";
import path from "path";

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

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeS3Key(key: string): string {
  return key
    .split("/")
    .map((seg) => encodeRfc3986(seg))
    .join("/");
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function getSigV4Key(
  secretAccessKey: string,
  dateStamp: string,
  region = "auto",
  service = "s3"
): Buffer {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, "aws4_request");
}

async function signedR2Fetch(params: {
  cfg: R2Config;
  method: "GET" | "PUT" | "DELETE";
  bucket: string;
  key: string;
  body?: Buffer;
  contentType?: string;
}): Promise<Response> {
  const host = `${params.cfg.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${encodeRfc3986(params.bucket)}/${encodeS3Key(params.key)}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(params.body ?? "");

  const hdrs: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (params.contentType) {
    hdrs["content-type"] = params.contentType;
  }

  const sortedHeaderKeys = Object.keys(hdrs).sort();
  const canonicalHeaders = sortedHeaderKeys
    .map((k) => `${k}:${hdrs[k].trim()}\n`)
    .join("");
  const signedHeaders = sortedHeaderKeys.join(";");

  const canonicalRequest = [
    params.method,
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = getSigV4Key(params.cfg.secretAccessKey, dateStamp);
  const signature = crypto
    .createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex");

  const fetchHeaders: Record<string, string> = {
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${params.cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (params.contentType) {
    fetchHeaders["Content-Type"] = params.contentType;
  }

  return fetch(`https://${host}${canonicalUri}`, {
    method: params.method,
    headers: fetchHeaders,
    body: params.body ? new Uint8Array(params.body) : undefined,
  });
}

function createPresignedR2PutUrl(params: {
  cfg: R2Config;
  bucket: string;
  key: string;
  expiresIn?: number;
}): string {
  const host = `${params.cfg.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${encodeRfc3986(params.bucket)}/${encodeS3Key(params.key)}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const expiresIn = params.expiresIn ?? 900;

  const queryEntries: Array<[string, string]> = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${params.cfg.accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expiresIn)],
    ["X-Amz-SignedHeaders", "host"],
  ];

  const canonicalQuery = queryEntries
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .sort()
    .join("&");

  const canonicalRequest = [
    "PUT",
    canonicalUri,
    canonicalQuery,
    `host:${host}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = getSigV4Key(params.cfg.secretAccessKey, dateStamp);
  const signature = crypto
    .createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex");

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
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

  const uploadUrl = createPresignedR2PutUrl({
    cfg,
    bucket: cfg.bucketPublic,
    key,
    expiresIn: 900,
  });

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

  const putRes = await signedR2Fetch({
    cfg,
    method: "PUT",
    bucket,
    key: params.key,
    body: params.buffer,
    contentType,
  });
  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => "");
    throw new Error(`Error subiendo archivo a R2 (${putRes.status}): ${errText}`);
  }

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
  const res = await signedR2Fetch({
    cfg,
    method: "GET",
    bucket,
    key: params.key,
  });

  if (!res.ok) {
    throw new Error(`Archivo vacío o no encontrado en Cloudflare R2 (${res.status}).`);
  }

  const bytes = await res.arrayBuffer();
  return {
    buffer: Buffer.from(bytes),
    contentType: res.headers.get("content-type"),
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
    await signedR2Fetch({
      cfg,
      method: "DELETE",
      bucket,
      key: params.key,
    });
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
