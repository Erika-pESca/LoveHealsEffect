"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Heart,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { authDictionary } from "@/data/authDictionary";
import { validateEmail, validatePassword } from "@/lib/validation";
import { FondoMultimedia } from "@/components/compartido/FondoMultimedia";

export function LoginForm() {
  const { locale, webCms } = useLanguage();
  const t = authDictionary[locale].login;
  const loginCms = webCms.login;
  const router = useRouter();
  const searchParams = useSearchParams();
  const tipo = searchParams.get("tipo");
  const rolParam = searchParams.get("rol");
  const isSanadorPortal = tipo === "sanador";
  const isAdminPortal = tipo === "admin";
  const isStaffPortal = isSanadorPortal || isAdminPortal;

  const [role, setRole] = useState<"paciente" | "cuidador">(
    rolParam === "cuidador" ? "cuidador" : "paciente"
  );

  useEffect(() => {
    if (rolParam === "cuidador" || rolParam === "paciente") {
      setRole(rolParam);
    }
  }, [rolParam]);
  const [email, setEmail] = useState(searchParams.get("correo") || "");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [pendingRedirect, setPendingRedirect] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const isEs = locale === "es";

    // Validaciones de entrada para login
    const emailCheck = validateEmail(email, isEs);
    if (!emailCheck.valid) {
      setErrorMsg(
        emailCheck.error ||
          (isEs
            ? "El correo debe incluir @ y un formato válido."
            : "Please enter a valid email address.")
      );
      return;
    }

    if (!password.trim()) {
      setErrorMsg(isEs ? "Ingresa tu contraseña." : "Please enter your password.");
      return;
    }

    setLoading(true);

    const effectiveRole = isSanadorPortal
      ? "sanador"
      : isAdminPortal
        ? "admin"
        : role;

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          role: effectiveRole,
          lang: locale,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        setErrorMsg(
          data.error ||
            (isEs ? "Error al iniciar sesión." : "Unable to sign in.")
        );
        setLoading(false);
        return;
      }

      if (data.mustChangePassword) {
        setPendingRedirect(data.redirectUrl || `/${effectiveRole}`);
        setLoading(false);
        setSuccessMsg(
          locale === "es"
            ? "Es tu primer ingreso. Por seguridad, crea tu nueva contraseña personal."
            : "First login detected. Please create your new personal password."
        );
        return;
      }

      setSuccessMsg(
        locale === "es"
          ? "¡Bienvenida/o! Ingresando a tu espacio..."
          : "Welcome! Entering your space..."
      );

      const destUrl = data.redirectUrl || `/${effectiveRole}`;
      if (typeof window !== "undefined") {
        window.location.assign(destUrl);
      } else {
        router.push(destUrl);
      }
    } catch {
      setErrorMsg(
        locale === "es"
          ? "Error de conexión al servidor. Inténtalo de nuevo."
          : "Connection error. Please try again."
      );
      setLoading(false);
    }
  };

  const handleFirstPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    const isEs = locale === "es";

    const passCheck = validatePassword(newPassword, isEs);
    if (!passCheck.valid) {
      setErrorMsg(
        passCheck.error ||
          (isEs
            ? "La contraseña debe tener al menos 6 caracteres, una mayúscula y un número."
            : "Password must be at least 6 characters with one uppercase letter and one number.")
      );
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setErrorMsg(isEs ? "Las contraseñas no coinciden." : "Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/first-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword, lang: locale }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(
          data.error ||
            (isEs
              ? "No se pudo actualizar la contraseña."
              : "Could not update password.")
        );
        setLoading(false);
        return;
      }

      setSuccessMsg(
        locale === "es"
          ? "¡Contraseña actualizada! Ingresando a tu panel..."
          : "Password updated! Entering your dashboard..."
      );
      const targetRole = isSanadorPortal ? "sanador" : isAdminPortal ? "admin" : role;
      const destUrl = data.redirectUrl || pendingRedirect || `/${targetRole}`;
      setTimeout(() => {
        if (typeof window !== "undefined") {
          window.location.assign(destUrl);
        } else {
          router.push(destUrl);
        }
      }, 400);
    } catch {
      setErrorMsg(locale === "es" ? "Error de conexión." : "Connection error.");
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 pt-24 pb-16 sm:pt-28">
      {/* Video o imagen de fondo configurable desde Admin */}
      <FondoMultimedia
        type={loginCms.bgMediaType === "image" ? "image" : "video"}
        src={
          loginCms.bgMediaUrl ||
          (loginCms.bgMediaType === "image"
            ? "/img/header.jpg"
            : "/img/Waves_rolling_onto_beach_de41b66b.mp4")
        }
        fallbackSrc="/img/Waves_rolling_onto_beach_de41b66b.mp4"
        alt="Love Heals Effect"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover brightness-105"
      />

      {/* Bruma clara y suave (sin oscurecer el video) */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-[#F3EEFC]/40" />

      {/* Tarjeta Light Glassmorphism */}
      <div className="relative z-10 w-full max-w-[405px] rounded-[30px] border border-white/85 bg-white/85 p-7 text-espresso shadow-[0_24px_60px_rgba(76,14,179,0.18)] backdrop-blur-xl sm:p-8">
        <div className="mb-4 flex justify-center">
          <img
            src="/img/logo-vertical-purple.png"
            alt="Love Heals Effect"
            className="h-14 w-auto object-contain"
          />
        </div>

        <div className="flex items-center justify-between">
          <span className="rounded-full bg-[#F3EEFC] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#4c0eb3]">
            {isSanadorPortal
              ? loginCms.healerBadge[locale]
              : isAdminPortal
                ? loginCms.adminBadge[locale]
                : loginCms.badge[locale]}
          </span>
          {!isStaffPortal ? (
            <div className="flex gap-1 rounded-full bg-white/90 p-1 text-[11px] font-bold shadow-sm ring-1 ring-[#4c0eb3]/10">
              <span className="rounded-full bg-[#4c0eb3] px-3 py-1 text-white">
                Login
              </span>
              <Link
                href="/auth/registro"
                className="rounded-full px-3 py-1 text-espresso/70 transition hover:text-[#4c0eb3]"
              >
                {locale === "es" ? "Registro" : "Sign up"}
              </Link>
            </div>
          ) : (
            <Link
              href="/auth/login"
              className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#0e32f0] shadow-sm ring-1 ring-[#0e32f0]/15 transition hover:bg-[#EEF2FF]"
            >
              {locale === "es" ? "Ir a familias" : "Family login"}
            </Link>
          )}
        </div>

        <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight tracking-[-0.02em] text-espresso">
          {isSanadorPortal
            ? loginCms.healerTitle[locale]
            : isAdminPortal
              ? loginCms.adminTitle[locale]
              : loginCms.title[locale]}
        </h1>
        <p className="mt-1.5 text-xs leading-[1.55] text-espresso/70">
          {isSanadorPortal
            ? loginCms.healerSubtitle[locale]
            : isAdminPortal
              ? loginCms.adminSubtitle[locale]
              : loginCms.subtitle[locale]}
        </p>

        {pendingRedirect ? (
          <form onSubmit={handleFirstPasswordSubmit} className="mt-6 space-y-3.5">
            <div className="rounded-2xl bg-[#FFFBEB] px-4 py-3 text-xs font-semibold text-[#7A5D00] ring-1 ring-[#ffd700]/60">
              {locale === "es"
                ? "Primer ingreso: cambia tu contraseña temporal por una personal (mín. 6 caracteres, 1 mayúscula y 1 número)."
                : "First login: replace your temporary password with a personal one (min. 6 chars, 1 uppercase, 1 number)."}
            </div>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={locale === "es" ? "Nueva contraseña" : "New password"}
              className="w-full rounded-2xl border border-[#4c0eb3]/18 bg-white/90 py-3.5 px-4 text-sm text-espresso placeholder:text-espresso/45 focus:border-[#4c0eb3] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#4c0eb3]/12"
            />
            <input
              type="password"
              required
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder={locale === "es" ? "Confirmar nueva contraseña" : "Confirm new password"}
              className="w-full rounded-2xl border border-[#4c0eb3]/18 bg-white/90 py-3.5 px-4 text-sm text-espresso placeholder:text-espresso/45 focus:border-[#4c0eb3] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#4c0eb3]/12"
            />
            {errorMsg && (
              <div className="rounded-2xl border border-[#ec3657]/30 bg-[#FDECEF] px-4 py-2.5 text-xs font-medium text-[#c42342]">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="rounded-2xl border border-[#0e32f0]/25 bg-[#EEF2FF] px-4 py-2.5 text-xs font-medium text-[#0e32f0]">
                {successMsg}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#4c0eb3] py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#0e32f0] disabled:opacity-60"
            >
              <span>
                {loading
                  ? locale === "es"
                    ? "Guardando..."
                    : "Saving..."
                  : locale === "es"
                    ? "Guardar contraseña y entrar"
                    : "Save password & enter"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
          {/* Selector de rol solo para familias (Paciente / Cuidador) */}
          {!isStaffPortal ? (
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#FAF8F5] p-1 shadow-xs ring-1 ring-[#4c0eb3]/10">
              <button
                type="button"
                onClick={() => {
                  setRole("paciente");
                  setErrorMsg("");
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                  role === "paciente"
                    ? "bg-[#ec3657] text-white shadow-sm"
                    : "text-espresso/70 hover:text-[#ec3657]"
                }`}
              >
                <Heart className="h-3.5 w-3.5" />
                <span>{loginCms.patientTab[locale]}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRole("cuidador");
                  setErrorMsg("");
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                  role === "cuidador"
                    ? "bg-[#4c0eb3] text-white shadow-sm"
                    : "text-espresso/70 hover:text-[#4c0eb3]"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>{loginCms.caregiverTab[locale]}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-2xl bg-[#EEF2FF] px-4 py-2.5 text-xs font-bold text-[#0e32f0]">
              {isSanadorPortal ? (
                <Sparkles className="h-4 w-4 shrink-0" />
              ) : (
                <ShieldCheck className="h-4 w-4 shrink-0" />
              )}
              <span>
                {isSanadorPortal
                  ? locale === "es"
                    ? "Solo inicio de sesión · Registro gestionado por Admin"
                    : "Sign-in only · Accounts created by Admin"
                  : locale === "es"
                    ? "Acceso exclusivo para Administrador"
                    : "Administrator access only"}
              </span>
            </div>
          )}

          <div className="relative">
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={loginCms.emailPlaceholder[locale] || t.emailPlaceholder}
              className="w-full rounded-2xl border border-[#4c0eb3]/18 bg-white/90 py-3.5 pl-4 pr-11 text-sm text-espresso placeholder:text-espresso/45 transition focus:border-[#4c0eb3] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#4c0eb3]/12"
            />
            <Mail className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4c0eb3]" />
          </div>

          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.passwordPlaceholder}
              className="w-full rounded-2xl border border-[#4c0eb3]/18 bg-white/90 py-3.5 pl-4 pr-11 text-sm text-espresso placeholder:text-espresso/45 transition focus:border-[#4c0eb3] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#4c0eb3]/12"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#ec3657] transition hover:text-[#4c0eb3]"
              aria-label="Toggle password visibility"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs pt-0.5">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-espresso/80">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-[#4c0eb3]/30 accent-[#4c0eb3]"
              />
              <span>{locale === "es" ? "Recordarme" : "Remember me"}</span>
            </label>

            <Link
              href="/auth/recuperar-password"
              className="text-xs font-bold text-[#0e32f0] hover:underline transition"
            >
              {locale === "es" ? "¿Olvidaste tu contraseña?" : "Forgot password?"}
            </Link>
          </div>

          {errorMsg && (
            <div className="rounded-2xl border border-[#ec3657]/30 bg-[#FDECEF] px-4 py-2.5 text-xs font-medium text-[#c42342]">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="rounded-2xl border border-[#0e32f0]/25 bg-[#EEF2FF] px-4 py-2.5 text-xs font-medium text-[#0e32f0]">
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#ec3657] py-3.5 text-sm font-bold text-white shadow-[0_8px_22px_rgba(236,54,87,0.34)] transition hover:bg-[#4c0eb3] active:scale-[0.99] disabled:opacity-60"
          >
            <span>
              {loading
                ? locale === "es"
                  ? "Iniciando sesión..."
                  : "Signing in..."
                : loginCms.submitBtn[locale]}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
        )}

        {!isStaffPortal && (
          <p className="mt-4 text-center text-xs text-espresso/75">
            {loginCms.noAccountText[locale]}{" "}
            <Link
              href="/auth/registro"
              className="font-bold text-[#4c0eb3] hover:underline"
            >
              {loginCms.createAccountText[locale]}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
