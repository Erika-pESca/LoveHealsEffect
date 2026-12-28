"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Headphones,
  Heart,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { TYPE_META } from "@/components/paciente/types";

export interface ResourceProgressEntry {
  seconds?: number;
  duration?: number;
  completed?: boolean;
  updatedAt?: string;
}

export interface ResourcesUserState {
  favorites: string[];
  progress: Record<string, ResourceProgressEntry>;
}

export function resolveEmbedVideoUrl(rawUrl: string, autoplay = true): string | null {
  const url = String(rawUrl || "").trim();
  if (!url) return null;

  if (url.includes("iframe.mediadelivery.net/embed/") || url.includes("iframe.mediadelivery.net/play/")) {
    const normalized = url.replace("iframe.mediadelivery.net/play/", "iframe.mediadelivery.net/embed/");
    const sep = normalized.includes("?") ? "&" : "?";
    return `${normalized}${sep}autoplay=${autoplay ? "true" : "false"}&loop=false&muted=false&preload=true&responsive=true`;
  }

  const ytMatch =
    url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/i);
  if (ytMatch?.[1]) {
    return `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=${autoplay ? "1" : "0"}&rel=0`;
  }

  return null;
}

export function detectMediaKind(item: any): "video" | "audio" | "pdf" | "guided" {
  const url = String(item?.media_url || "").trim().toLowerCase();
  const tipo = String(item?.tipo_contenido || "");

  if (url) {
    if (
      url.includes("iframe.mediadelivery.net/embed/") ||
      url.includes("iframe.mediadelivery.net/play/") ||
      url.includes("youtube.com/") ||
      url.includes("youtu.be/") ||
      (url.includes(".b-cdn.net/") && url.includes(".m3u8")) ||
      /\.(mp4|webm|mov|m4v|m3u8)(\?|$)/.test(url) ||
      url.includes("/video/upload/")
    ) {
      // Cloudinary stores audio files under /video/upload/ too; distinguish by extension
      if (/\.(mp3|m4a|wav|ogg|aac|flac)(\?|$)/.test(url)) return "audio";
      return "video";
    }
    if (/\.(mp3|m4a|wav|ogg|aac|flac)(\?|$)/.test(url)) return "audio";
    if (/\.pdf(\?|$)/.test(url) || (url.includes("/raw/upload/") && tipo === "guia_pdf")) {
      return "pdf";
    }
  }

  if (tipo === "guia_pdf" || tipo === "libro") return "pdf";
  return "guided";
}

export function getResourcePhotoUrl(item: any): string {
  const rawImg = String(item?.imagen_url || "").trim();
  if (rawImg && !rawImg.startsWith("color:")) return rawImg;
  switch (item?.tipo_contenido) {
    case "video_bam":
      return "/img/bam-movement.jpg";
    case "tapping_eft":
      return "/img/tapping-eft.jpg";
    case "guia_autocuidado":
      return "/img/healthy-cooking.jpg";
    case "musicoterapia":
      return "/img/sound-healing.jpg";
    case "academia_lhe":
      return "/img/academy-lesson.jpg";
    case "love_circle":
      return "/img/love-circle.jpg";
    default:
      return "/img/meditation-calm.jpg";
  }
}

function fmtSec(total: number): string {
  const safe = Math.max(0, Math.floor(total || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface ReproductorPropioProps {
  item: any;
  isEs: boolean;
  compact?: boolean;
  healers?: any[];
  isFavorite?: boolean;
  savedProgress?: ResourceProgressEntry;
  nextItem?: any;
  onToggleFavorite?: (itemId: string) => void;
  onSaveProgress?: (itemId: string, entry: ResourceProgressEntry) => void;
  onPlayNext?: (next: any) => void;
  onMinimizeAudio?: (item: any, currentSec: number) => void;
  onViewHealer?: (name: string) => void;
  onBookHealer?: (healerId?: number) => void;
}

export function ReproductorPropio({
  item,
  isEs,
  compact = false,
  healers = [],
  isFavorite = false,
  savedProgress,
  nextItem,
  onToggleFavorite,
  onSaveProgress,
  onPlayNext,
  onMinimizeAudio,
  onViewHealer,
  onBookHealer,
}: ReproductorPropioProps) {
  const itemId = String(item.id || item.titulo_es);
  const mediaKind = detectMediaKind(item);
  const meta = TYPE_META[item.tipo_contenido] || TYPE_META.meditacion_audio;
  const title = isEs ? item.titulo_es : item.titulo_en || item.titulo_es;
  const desc = isEs ? item.descripcion_es : item.descripcion_en || item.descripcion_es;
  const photoUrl = getResourcePhotoUrl(item);
  const mediaUrl = typeof item.media_url === "string" && item.media_url.startsWith("http") ? item.media_url : "";

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode[]>([]);
  const lastSavedSecRef = useRef<number>(0);

  const parsedDurationSecs = useMemo(() => {
    const raw = String(item.duracion || "15 min");
    const m = parseInt(raw.match(/\d+/)?.[0] || "15", 10);
    return m * 60;
  }, [item.duracion]);

  const [playing, setPlaying] = useState(mediaKind === "video" || mediaKind === "audio");
  const [secs, setSecs] = useState(savedProgress?.seconds || 0);
  const [duration, setDuration] = useState(savedProgress?.duration || parsedDurationSecs);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25 | 1.5>(1);
  const [ambientOn, setAmbientOn] = useState(false);
  const [completed, setCompleted] = useState(Boolean(savedProgress?.completed));

  useEffect(() => {
    setCompleted(Boolean(savedProgress?.completed));
  }, [savedProgress?.completed, itemId]);

  // Restaurar minuto guardado al cargar video/audio real
  const restoreSeek = (el: HTMLMediaElement | null) => {
    if (!el) return;
    if (savedProgress?.seconds && savedProgress.seconds > 5 && !savedProgress.completed) {
      el.currentTime = savedProgress.seconds;
    }
    el.playbackRate = playbackRate;
  };

  // Timer para modo guiado (cuando el recurso aún no tiene MP4/MP3 subido)
  useEffect(() => {
    if (mediaKind !== "guided" || !playing) return;
    const id = setInterval(() => {
      setSecs((prev) => {
        const next = prev >= duration ? duration : prev + 1;
        if (next - lastSavedSecRef.current >= 15) {
          lastSavedSecRef.current = next;
          onSaveProgress?.(itemId, {
            seconds: next,
            duration,
            completed: next >= duration * 0.9,
          });
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [mediaKind, playing, duration, itemId, onSaveProgress]);

  // Generador armónico suave 432Hz/528Hz para sesiones guiadas sin MP3 externo
  useEffect(() => {
    if (!ambientOn) {
      oscRef.current.forEach((o) => {
        try {
          o.stop();
        } catch {
          /* ignore */
        }
      });
      oscRef.current = [];
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = audioCtxRef.current || new Ctx();
      audioCtxRef.current = ctx;
      const master = ctx.createGain();
      master.gain.value = 0.035;
      master.connect(ctx.destination);

      const freqs = [216, 432, 528];
      const oscs = freqs.map((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.5 : idx === 1 ? 0.35 : 0.15;
        osc.type = "sine";
        osc.frequency.value = f;
        osc.connect(g);
        g.connect(master);
        osc.start();
        return osc;
      });
      oscRef.current = oscs;
    } catch {
      /* ignore browser audio policy errors */
    }
    return () => {
      oscRef.current.forEach((o) => {
        try {
          o.stop();
        } catch {
          /* ignore */
        }
      });
      oscRef.current = [];
    };
  }, [ambientOn]);

  useEffect(() => {
    return () => {
      oscRef.current.forEach((o) => {
        try {
          o.stop();
        } catch {
          /* ignore */
        }
      });
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => undefined);
      }
    };
  }, []);

  const handleTimeUpdate = (el: HTMLMediaElement) => {
    const cur = Math.floor(el.currentTime || 0);
    const dur = Math.floor(el.duration || parsedDurationSecs);
    setSecs(cur);
    if (dur > 0) setDuration(dur);
    if (cur - lastSavedSecRef.current >= 10) {
      lastSavedSecRef.current = cur;
      const isDone = dur > 0 && cur >= dur * 0.9;
      if (isDone) setCompleted(true);
      onSaveProgress?.(itemId, {
        seconds: cur,
        duration: dur,
        completed: completed || isDone,
      });
    }
  };

  const togglePlayMedia = () => {
    const el = mediaKind === "video" ? videoRef.current : audioRef.current;
    if (el) {
      if (el.paused) {
        el.play().catch(() => undefined);
        setPlaying(true);
      } else {
        el.pause();
        setPlaying(false);
      }
    } else {
      setPlaying((p) => !p);
    }
  };

  const skipMedia = (delta: number) => {
    const el = mediaKind === "video" ? videoRef.current : audioRef.current;
    if (el) {
      el.currentTime = Math.max(0, Math.min(el.duration || duration, el.currentTime + delta));
      setSecs(Math.floor(el.currentTime));
    } else {
      setSecs((s) => Math.max(0, Math.min(duration, s + delta)));
    }
  };

  const cycleRate = () => {
    const next: 1 | 1.25 | 1.5 = playbackRate === 1 ? 1.25 : playbackRate === 1.25 ? 1.5 : 1;
    setPlaybackRate(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const toggleComplete = () => {
    const next = !completed;
    setCompleted(next);
    onSaveProgress?.(itemId, {
      seconds: secs,
      duration,
      completed: next,
    });
  };

  const progressPct = duration > 0 ? Math.min(100, Math.round((secs / duration) * 100)) : 0;
  const inhale = Math.floor(secs / 4) % 2 === 0;

  // Datos del sanador
  const rawInstructor = String(item.instructor || "Love Heals Effect");
  const primaryHealerName = /kelsie/i.test(rawInstructor)
    ? "Kelsie Reynolds"
    : /omar/i.test(rawInstructor)
      ? "Omar Melero"
      : rawInstructor.split(/&|,/)[0].trim();

  const matchedHealer = healers.find((h: any) =>
    String(h.especialidad || "").toLowerCase().includes(primaryHealerName.split(" ")[0].toLowerCase())
  );
  const healerPortrait = /kelsie/i.test(primaryHealerName)
    ? "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80"
    : /omar/i.test(primaryHealerName)
      ? "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80"
      : /maya/i.test(primaryHealerName)
        ? "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=400&q=80"
        : "";

  const isLandscapeVideo = !compact && mediaKind === "video" && Boolean(mediaUrl);

  return (
    <div className={isLandscapeVideo ? "grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center" : "space-y-4"}>
      {/* ==================== REPRODUCTOR DE VIDEO ESTILO NETFLIX ==================== */}
      {mediaKind === "video" && mediaUrl ? (
        (() => {
          const embedSrc = resolveEmbedVideoUrl(mediaUrl, !compact);
          return (
            <div className={isLandscapeVideo ? "overflow-hidden rounded-[26px] bg-[#161210] shadow-lg lg:col-span-7" : "overflow-hidden rounded-[26px] bg-[#161210] shadow-lg"}>
              <div className="relative aspect-video w-full bg-black">
                {embedSrc ? (
                  <iframe
                    src={embedSrc}
                    title={title}
                    loading="lazy"
                    allow="accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;"
                    allowFullScreen
                    onLoad={() => {
                      if (!savedProgress?.seconds && !savedProgress?.completed) {
                        onSaveProgress?.(itemId, {
                          seconds: 1,
                          duration: parsedDurationSecs,
                          completed: false,
                        });
                      }
                    }}
                    className="h-full w-full border-0"
                  />
                ) : (
                  <video
                    ref={videoRef}
                    src={mediaUrl}
                    poster={photoUrl}
                    controls
                    autoPlay
                    playsInline
                    controlsList="nodownload"
                    onLoadedMetadata={(e) => restoreSeek(e.currentTarget)}
                    onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget)}
                    onPlay={() => setPlaying(true)}
                    onPause={() => setPlaying(false)}
                    onEnded={() => {
                      setCompleted(true);
                      onSaveProgress?.(itemId, { seconds: duration, duration, completed: true });
                    }}
                    className="h-full w-full object-contain"
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#201A16] px-4 py-3 text-white">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#FF6B86]">
                    {isEs ? meta.es : meta.en} · {item.duracion || fmtSec(duration)}
                  </p>
                  <h4 className="truncate text-sm font-bold sm:text-base">{title}</h4>
                </div>
                {!embedSrc && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cycleRate}
                      className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90 transition hover:bg-white/20"
                    >
                      {playbackRate}x
                    </button>
                    <button
                      type="button"
                      onClick={() => skipMedia(-15)}
                      className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90 transition hover:bg-white/20"
                    >
                      -15s
                    </button>
                    <button
                      type="button"
                      onClick={() => skipMedia(15)}
                      className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90 transition hover:bg-white/20"
                    >
                      +15s
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })()
      ) : item.tipo_contenido === "libro" ? (
        /* ==================== FICHA Y LECTOR DE LIBRO 3D ==================== */
        (() => {
          const rawImg = String(item.imagen_url || "").trim();
          const bColor =
            item.color ||
            (rawImg.startsWith("color:") ? rawImg.slice(6) : "#ec3657");
          const realImg = rawImg && !rawImg.startsWith("color:") ? rawImg : "";
          const bAuthor = item.autor || item.nivel || "";
          const isPdfBook = Boolean(mediaUrl && /\.pdf(\?|$)/i.test(mediaUrl));
          const pdfViewerUrl = isPdfBook
            ? mediaUrl.includes("res.cloudinary.com")
              ? `/api/media/pdf?url=${encodeURIComponent(mediaUrl)}#toolbar=0&navpanes=0&view=FitH`
              : `${mediaUrl}#toolbar=0&navpanes=0&view=FitH`
            : "";
          return (
            <div className="space-y-3.5">
              <div
                className={`flex flex-col items-center gap-4 rounded-[22px] bg-[#FAF8F5] sm:flex-row sm:items-center ${
                  isPdfBook ? "p-3.5" : "p-5"
                }`}
              >
                <div className={isPdfBook ? "w-16 shrink-0" : "w-28 shrink-0 sm:w-32"}>
                  <div
                    className={`relative flex aspect-[2/3] w-full flex-col justify-between overflow-hidden rounded-r-xl rounded-l-sm shadow-[4px_8px_18px_rgba(38,35,34,0.22)] ${
                      isPdfBook ? "p-2" : "p-3"
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${bColor}, ${bColor}CC 60%, #1E192B)`,
                    }}
                  >
                    {realImg && (
                      <>
                        <img
                          src={realImg}
                          alt={title}
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                        <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25" />
                      </>
                    )}
                    <span className="absolute inset-y-0 left-0 z-10 w-1.5 bg-black/25" />
                    <span
                      className={`relative z-10 pl-1 font-bold uppercase tracking-widest text-white/85 ${
                        isPdfBook ? "text-[6px]" : "text-[9px]"
                      }`}
                    >
                      Love Heals
                    </span>
                    <span className="relative z-10 pl-1">
                      <span
                        className={`block font-serif font-bold leading-tight text-white ${
                          isPdfBook ? "line-clamp-2 text-[9px]" : "line-clamp-3 text-sm"
                        }`}
                      >
                        {title}
                      </span>
                      {!isPdfBook && (
                        <span className="mt-1 block truncate text-[10px] text-white/85">
                          {bAuthor}
                        </span>
                      )}
                    </span>
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#B98A00]">
                      <BookOpen className="h-3 w-3" />
                      {isEs ? "Libro" : "Book"}
                      {item.duracion ? ` · ${item.duracion}` : ""}
                    </span>
                    {isPdfBook && pdfViewerUrl && (
                      <a
                        href={pdfViewerUrl.split("#")[0]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-bold text-[#0e32f0] hover:underline"
                      >
                        {isEs ? "Abrir en pestaña ↗" : "Open in new tab ↗"}
                      </a>
                    )}
                  </div>
                  <h4 className={`font-bold text-espresso ${isPdfBook ? "text-base" : "text-lg sm:text-xl"}`}>
                    {title}
                  </h4>
                  {bAuthor && (
                    <p className="text-xs font-semibold text-espresso/60">{bAuthor}</p>
                  )}
                  {desc && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-espresso/70">
                      {desc}
                    </p>
                  )}
                  {mediaUrl && !isPdfBook && (
                    <a
                      href={mediaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#4c0eb3] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0e32f0]"
                    >
                      {isEs ? "Ver referencia del libro →" : "View book reference →"}
                    </a>
                  )}
                </div>
              </div>

              {isPdfBook && pdfViewerUrl && (
                <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
                  <iframe
                    src={pdfViewerUrl}
                    title={title}
                    className={`w-full bg-white ${compact ? "h-[300px]" : "h-[460px]"}`}
                  />
                </div>
              )}
            </div>
          );
        })()
      ) : mediaKind === "pdf" && mediaUrl && /\.pdf(\?|$)/i.test(mediaUrl) ? (
        /* ==================== LECTOR PROPIO DE PDF / GUÍA ==================== */
        <div className="overflow-hidden rounded-[26px] border border-espresso/10 bg-[#FAF8F5]">
          <div className="flex items-center justify-between border-b border-espresso/10 bg-white px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDECEF] text-[#c42342]">
                <FileText className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#0e32f0]">
                  {isEs ? "Lector de guía Love Heals" : "Love Heals Guide Reader"}
                </p>
                <h4 className="truncate text-sm font-bold text-espresso">{title}</h4>
              </div>
            </div>
          </div>
          <iframe
            src={
              mediaUrl.includes("res.cloudinary.com")
                ? `/api/media/pdf?url=${encodeURIComponent(mediaUrl)}#toolbar=0&navpanes=0&view=FitH`
                : `${mediaUrl}#toolbar=0&navpanes=0&view=FitH`
            }
            title={title}
            className={`w-full bg-white ${compact ? "h-[300px]" : "h-[460px]"}`}
          />
        </div>
      ) : compact && !mediaUrl ? (
        <div className="rounded-[22px] bg-[#FAF8F5] px-4 py-8 text-center">
          <p className="text-xs font-bold text-espresso">
            {isEs
              ? "Aún no has subido el archivo multimedia"
              : "No media file uploaded yet"}
          </p>
          <p className="mt-1 text-[11px] text-espresso/60">
            {isEs
              ? "Sube tu video, audio o PDF en el paso 3 para probar el reproductor aquí."
              : "Upload your video, audio, or PDF in step 3 to test the player here."}
          </p>
        </div>
      ) : (
        /* ==================== REPRODUCTOR DE AUDIO / PRÁCTICA GUIADA ==================== */
        <div className={`grid grid-cols-1 gap-4 ${compact ? "" : "lg:grid-cols-12 lg:items-center"}`}>
          <div className={compact ? "" : "lg:col-span-6"}>
            <div className="relative overflow-hidden rounded-[26px] bg-[#FAF8F5] shadow-sm">
              <div className="relative h-52 w-full sm:h-56">
                <img src={photoUrl} alt={title} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-espresso/80 via-espresso/20 to-transparent" />
                <div className="absolute left-3 right-3 top-3 flex items-center justify-between">
                  <span className="rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-espresso shadow-sm">
                    {isEs ? meta.es : meta.en}
                  </span>
                  <span className="rounded-full bg-[#ec3657] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                    {item.duracion || "15 min"}
                  </span>
                </div>
                <div className="absolute bottom-3.5 left-4 right-4">
                  <h4 className="line-clamp-2 text-lg font-bold leading-snug text-white drop-shadow-sm">
                    {title}
                  </h4>
                  <p className="mt-0.5 truncate text-xs font-medium text-white/85">
                    {item.autor || item.instructor || "Love Heals Effect"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className={`space-y-3 ${compact ? "" : "lg:col-span-6"}`}>
            {mediaKind === "audio" && mediaUrl && (
              <audio
                ref={audioRef}
                src={mediaUrl}
                autoPlay
                muted={muted}
                onLoadedMetadata={(e) => restoreSeek(e.currentTarget)}
                onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => {
                  setCompleted(true);
                  onSaveProgress?.(itemId, { seconds: duration, duration, completed: true });
                }}
              />
            )}

            {mediaKind !== "pdf" ? (
              <div className="rounded-[24px] bg-[#FAF8F5] p-4">
                <div className="flex items-center justify-between text-[11px] font-bold text-espresso/60">
                  <span>{fmtSec(secs)}</span>
                  <span className="inline-flex items-center gap-1.5 text-[#c42342]">
                    <Headphones className="h-3.5 w-3.5" />
                    {mediaKind === "audio"
                      ? isEs ? "Audio propio" : "Built-in audio"
                      : playing
                        ? inhale ? (isEs ? "Inhala suave…" : "Inhale gently…") : isEs ? "Exhala lento…" : "Exhale slowly…"
                        : isEs ? "En pausa" : "Paused"}
                  </span>
                  <span>{fmtSec(duration)}</span>
                </div>

                <div
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    const target = Math.round(pct * duration);
                    if (audioRef.current) audioRef.current.currentTime = target;
                    setSecs(target);
                  }}
                  className="mt-2 h-2 w-full cursor-pointer overflow-hidden rounded-full bg-espresso/10"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FF6B86] to-[#0e32f0] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  {mediaKind === "audio" ? (
                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-espresso/70 shadow-sm transition hover:text-[#0e32f0]"
                      aria-label={muted ? "Activar sonido" : "Silenciar"}
                    >
                      {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAmbientOn((a) => !a)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                        ambientOn
                          ? "bg-[#0e32f0] text-white shadow-sm"
                          : "bg-white text-espresso/70 shadow-sm hover:bg-[#EEF2FF]"
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      {ambientOn ? "432 Hz ON" : isEs ? "Sonido 432Hz" : "432Hz tone"}
                    </button>
                  )}

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => skipMedia(-15)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-espresso/75 shadow-sm transition active:scale-90"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={togglePlayMedia}
                      className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-r from-[#ec3657] to-[#ec3657] text-white shadow-md transition hover:scale-105 active:scale-95"
                    >
                      {playing ? <Pause className="h-5 w-5 fill-white" /> : <Play className="ml-0.5 h-5 w-5 fill-white" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => skipMedia(15)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-espresso/75 shadow-sm transition active:scale-90"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {mediaKind === "audio" && mediaUrl && onMinimizeAudio ? (
                    <button
                      type="button"
                      onClick={() => onMinimizeAudio(item, secs)}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-[#0e32f0] shadow-sm transition hover:bg-[#EEF2FF]"
                      title={isEs ? "Seguir escuchando mientras navegas" : "Keep listening while browsing"}
                    >
                      <Minimize2 className="h-3.5 w-3.5" />
                      {isEs ? "Minimizar" : "Mini"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={cycleRate}
                      className="rounded-full bg-white px-2.5 py-1.5 text-[11px] font-bold text-espresso/70 shadow-sm"
                    >
                      {playbackRate}x
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-[24px] bg-[#FAF8F5] p-4">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0e32f0]">
                  <BookOpen className="h-4 w-4" />
                  {isEs ? "Guía práctica de lectura" : "Practical reading guide"}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-espresso/80">{desc}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== COLUMNA DERECHA (INFO Y ACCIONES) ==================== */}
      <div className={isLandscapeVideo ? "space-y-3.5 text-center lg:col-span-5 lg:px-2" : "space-y-4"}>
      {/* ==================== BARRA DE ACCIONES PROPIAS (FAVORITO, COMPLETADO, SIGUIENTE) ==================== */}
      <div className={`flex flex-wrap items-center gap-2 rounded-[20px] bg-[#FAF8F5] px-4 py-3 ${isLandscapeVideo ? "justify-center" : "justify-between"}`}>
        <div className={`flex flex-wrap items-center gap-2 ${isLandscapeVideo ? "justify-center" : ""}`}>
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(itemId)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
                isFavorite
                  ? "bg-[#FDECEF] text-[#c42342] ring-1 ring-[#ec3657]/40"
                  : "bg-white text-espresso/75 shadow-2xs hover:bg-[#FDECEF]"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${isFavorite ? "fill-[#c42342]" : ""}`} />
              {isFavorite ? (isEs ? "En favoritos" : "Favorited") : isEs ? "Guardar favorito" : "Save favorite"}
            </button>
          )}

          {onSaveProgress && (
            <button
              type="button"
              onClick={toggleComplete}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
                completed
                  ? "bg-[#EEF2FF] text-[#0e32f0] ring-1 ring-[#0e32f0]/35"
                  : "bg-white text-espresso/75 shadow-2xs hover:bg-[#EEF2FF]"
              }`}
            >
              {completed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
              {completed ? (isEs ? "Completado" : "Completed") : isEs ? "Marcar completado" : "Mark complete"}
            </button>
          )}
        </div>

        {nextItem && onPlayNext && (
          <button
            type="button"
            onClick={() => onPlayNext(nextItem)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#4c0eb3] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0e32f0] active:scale-95"
          >
            {isEs ? "Siguiente" : "Next"}:{" "}
            <span className="max-w-[140px] truncate opacity-85">
              {isEs ? nextItem.titulo_es : nextItem.titulo_en || nextItem.titulo_es}
            </span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* ==================== DESCRIPCIÓN LIMPIA Y ESPECIALISTA ==================== */}
      {desc && (
        <p className={`px-1 text-sm leading-relaxed text-espresso/80 ${isLandscapeVideo ? "text-center" : ""}`}>{desc}</p>
      )}

      {primaryHealerName && primaryHealerName !== "Love Heals Effect" && (
        <div className={`flex flex-wrap items-center gap-3 rounded-2xl border border-espresso/10 bg-white p-4 shadow-2xs ${isLandscapeVideo ? "flex-col justify-center text-center" : "justify-between"}`}>
          <div className={`flex items-center gap-3 min-w-0 ${isLandscapeVideo ? "flex-col text-center" : ""}`}>
            {healerPortrait ? (
              <img
                src={healerPortrait}
                alt={primaryHealerName}
                className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-[#FDECEF]"
              />
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ec3657] to-[#c42342] text-sm font-bold text-white">
                {primaryHealerName.charAt(0)}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#0e32f0]">
                {isEs ? "Guía especialista" : "Specialist guide"}
              </p>
              <p className="truncate text-sm font-bold text-espresso">{primaryHealerName}</p>
            </div>
          </div>
          {(onViewHealer || onBookHealer) && (
            <div className={`flex flex-wrap gap-2 ${isLandscapeVideo ? "justify-center" : ""}`}>
              {onViewHealer && (
                <button
                  type="button"
                  onClick={() => onViewHealer(primaryHealerName)}
                  className="rounded-full bg-[#FAF8F5] px-3 py-1.5 text-xs font-bold text-espresso transition hover:bg-espresso/10"
                >
                  {isEs ? "Más del especialista" : "More from guide"}
                </button>
              )}
              {onBookHealer && (
                <button
                  type="button"
                  onClick={() => onBookHealer(matchedHealer?.id)}
                  className="rounded-full bg-[#ec3657] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#d86c88]"
                >
                  {isEs ? "Reservar sesión" : "Book session"}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Mini-Reproductor de Audio persistente estilo Spotify               */
/* ------------------------------------------------------------------ */

interface MiniReproductorAudioProps {
  item: any;
  initialSeconds?: number;
  isEs: boolean;
  onExpand: () => void;
  onClose: () => void;
  onSaveProgress?: (itemId: string, entry: ResourceProgressEntry) => void;
}

export function MiniReproductorAudio({
  item,
  initialSeconds = 0,
  isEs,
  onExpand,
  onClose,
  onSaveProgress,
}: MiniReproductorAudioProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [secs, setSecs] = useState(initialSeconds);
  const [duration, setDuration] = useState(0);
  const [sleepMins, setSleepMins] = useState<number | null>(null);
  const itemId = String(item.id || item.titulo_es);
  const title = isEs ? item.titulo_es : item.titulo_en || item.titulo_es;
  const photo = getResourcePhotoUrl(item);

  useEffect(() => {
    if (!sleepMins) return;
    const t = setTimeout(() => {
      audioRef.current?.pause();
      setPlaying(false);
      setSleepMins(null);
    }, sleepMins * 60 * 1000);
    return () => clearTimeout(t);
  }, [sleepMins]);

  const pct = duration > 0 ? Math.min(100, Math.round((secs / duration) * 100)) : 0;

  return (
    <div className="fixed bottom-20 left-3 right-3 z-40 mx-auto max-w-xl rounded-[22px] bg-gradient-to-r from-[#2D086B] to-[#4c0eb3] p-3 text-white shadow-[0_18px_45px_rgba(76,14,179,0.35)] ring-1 ring-white/15 lg:bottom-5">
      <audio
        ref={audioRef}
        src={item.media_url}
        autoPlay
        onLoadedMetadata={(e) => {
          if (initialSeconds > 3) e.currentTarget.currentTime = initialSeconds;
          setDuration(Math.floor(e.currentTarget.duration || 0));
        }}
        onTimeUpdate={(e) => {
          const cur = Math.floor(e.currentTarget.currentTime || 0);
          const dur = Math.floor(e.currentTarget.duration || 0);
          setSecs(cur);
          if (dur > 0) setDuration(dur);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          onSaveProgress?.(itemId, { seconds: duration, duration, completed: true });
        }}
      />

      <div className="flex items-center gap-3">
        <img src={photo} alt={title} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold">{title}</p>
          <p className="text-[10px] text-white/60">
            {fmtSec(secs)} {duration > 0 ? `/ ${fmtSec(duration)}` : ""} · {isEs ? "Reproduciendo en la app" : "Playing in app"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSleepMins((prev) => (prev === null ? 15 : prev === 15 ? 30 : null))}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
            sleepMins ? "bg-[#0e32f0] text-white" : "bg-white/10 text-white/75 hover:bg-white/20"
          }`}
          title={isEs ? "Temporizador de sueño" : "Sleep timer"}
        >
          <Clock className="h-3 w-3" />
          {sleepMins ? `${sleepMins}m` : "Timer"}
        </button>

        <button
          type="button"
          onClick={() => {
            const el = audioRef.current;
            if (!el) return;
            if (el.paused) el.play().catch(() => undefined);
            else el.pause();
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ec3657] text-white transition hover:scale-105"
          aria-label={playing ? "Pausar" : "Reproducir"}
        >
          {playing ? <Pause className="h-4 w-4 fill-white" /> : <Play className="ml-0.5 h-4 w-4 fill-white" />}
        </button>

        <button
          type="button"
          onClick={onExpand}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
          title={isEs ? "Expandir reproductor" : "Expand player"}
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
          aria-label={isEs ? "Cerrar" : "Close"}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/15">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#ec3657] to-[#0e32f0] transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
