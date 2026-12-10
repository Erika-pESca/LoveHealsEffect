import { NextRequest, NextResponse } from "next/server";
import { looksEnglish, looksSpanish, traducirLista } from "@/lib/traductor";

export const dynamic = "force-dynamic";

const SERVER_TRANSLATION_CACHE = new Map<string, string>();
const MAX_CACHE_ENTRIES = 4000;

function rememberCache(key: string, value: string) {
  if (SERVER_TRANSLATION_CACHE.size >= MAX_CACHE_ENTRIES) {
    const firstKey = SERVER_TRANSLATION_CACHE.keys().next().value;
    if (firstKey) SERVER_TRANSLATION_CACHE.delete(firstKey);
  }
  SERVER_TRANSLATION_CACHE.set(key, value);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawTexts: unknown[] = Array.isArray(body.texts) ? body.texts : [];
    const targetLang: "en" | "es" = body.targetLang === "es" ? "es" : "en";
    const explicitSource: "en" | "es" | undefined =
      body.sourceLang === "es" || body.sourceLang === "en"
        ? body.sourceLang
        : undefined;

    if (rawTexts.length === 0) {
      return NextResponse.json({ ok: true, translations: [], unchangedIndices: [] });
    }

    const texts = rawTexts.slice(0, 120).map((t) => String(t ?? ""));
    const outputs: string[] = new Array(texts.length).fill("");
    const esToEnIdx: number[] = [];
    const enToEsIdx: number[] = [];

    texts.forEach((raw, idx) => {
      const clean = raw.trim();
      if (!clean) {
        outputs[idx] = raw;
        return;
      }

      const inferredSource: "es" | "en" =
        explicitSource ||
        (targetLang === "en"
          ? looksSpanish(clean) || !looksEnglish(clean)
            ? "es"
            : "en"
          : looksEnglish(clean) || !looksSpanish(clean)
            ? "en"
            : "es");

      if (inferredSource === targetLang) {
        outputs[idx] = raw;
        return;
      }

      const cacheKey = `${inferredSource}->${targetLang}::${clean}`;
      const hit = SERVER_TRANSLATION_CACHE.get(cacheKey);
      if (hit) {
        outputs[idx] = hit;
        return;
      }

      if (inferredSource === "es" && targetLang === "en") {
        esToEnIdx.push(idx);
      } else if (inferredSource === "en" && targetLang === "es") {
        enToEsIdx.push(idx);
      } else {
        outputs[idx] = raw;
      }
    });

    if (esToEnIdx.length > 0) {
      const solved = await traducirLista(
        esToEnIdx.map((i) => texts[i].trim()),
        "es",
        "en"
      );
      esToEnIdx.forEach((origIdx, j) => {
        const src = texts[origIdx].trim();
        const out = (solved[j] || src).trim();
        outputs[origIdx] = out;
        if (out.toLowerCase() !== src.toLowerCase()) {
          rememberCache(`es->en::${src}`, out);
        }
      });
    }

    if (enToEsIdx.length > 0) {
      const solved = await traducirLista(
        enToEsIdx.map((i) => texts[i].trim()),
        "en",
        "es"
      );
      enToEsIdx.forEach((origIdx, j) => {
        const src = texts[origIdx].trim();
        const out = (solved[j] || src).trim();
        outputs[origIdx] = out;
        if (out.toLowerCase() !== src.toLowerCase()) {
          rememberCache(`en->es::${src}`, out);
        }
      });
    }

    // Reportar cuáles índices quedaron idénticos al origen por si el navegador quiere intentar respaldo directo
    const unchangedIndices: number[] = [];
    texts.forEach((raw, idx) => {
      const clean = raw.trim();
      if (
        clean.length > 2 &&
        outputs[idx].trim().toLowerCase() === clean.toLowerCase()
      ) {
        if (
          (targetLang === "en" && (explicitSource === "es" || looksSpanish(clean))) ||
          (targetLang === "es" && (explicitSource === "en" || looksEnglish(clean)))
        ) {
          unchangedIndices.push(idx);
        }
      }
    });

    return NextResponse.json({
      ok: true,
      translations: outputs,
      unchangedIndices,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Translation error" },
      { status: 500 }
    );
  }
}
