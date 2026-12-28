"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound, Mail } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { validateEmail, validatePassword } from "@/lib/validation";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { FondoMultimedia } from "@/components/compartido/FondoMultimedia";

function RecuperarPasswordContent() {
  const { locale, webCms } = useLanguage();
  const recCms = webCms.recover;
  const loginCms = webCms.login;
  const isEs = locale === "es";
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  // Estados para solicitar correo
  const [email, setEmail] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [loading, setLoading] = useState(false);

  // Estados para definir nueva contraseña (con token)
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetError, setResetError] = useState("");

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestError("");

    const emailCheck = validateEmail(email, isEs);
    if (!emailCheck.valid) {
      setRequestError(
        emailCheck.error ||
          (isEs
            ? "El correo debe incluir @ y un formato válido."
            : "Please enter a valid email address.")
      );
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, lang: locale }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setRequestError(
          data.error ||
            (isEs
              ? "Ocurrió un error al enviar el correo."
              : "Could not send recovery email.")
        );
      } else {
        setEmailSent(true);
      }
    } catch {
      setRequestError(
        isEs
          ? "Error de conexión al servidor."
          : "Connection error. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");

    const passCheck = validatePassword(newPassword, isEs);
    if (!passCheck.valid) {
      setResetError(
        passCheck.error ||
          (isEs
            ? "La contraseña debe incluir al menos una mayúscula y un número."
            : "Password must include at least one uppercase letter and one number.")
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError(
        isEs ? "Las contraseñas no coinciden." : "Passwords do not match."
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword, lang: locale }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setResetError(
          data.error ||
            (isEs
              ? "No se pudo actualizar la contraseña."
              : "Could not update password.")
        );
      } else {
        setResetSuccess(true);
      }
    } catch {
      setResetError(
        isEs
          ? "Error de conexión al servidor."
          : "Connection error. Please try again."
      );
    } finally {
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

      {/* Bruma suave */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/20 via-transparent to-[#F3EEFC]/35" />

      {/* Tarjeta de recuperación */}
      <div className="relative z-10 w-full max-w-[420px] rounded-[32px] border border-white/85 bg-white/88 p-6 text-espresso shadow-[0_24px_60px_rgba(76,14,179,0.18)] backdrop-blur-xl sm:p-8">
        <div className="mb-3 flex justify-center">
          <img
            src="/img/logo-vertical-purple.png"
            alt="Love Heals Effect"
            className="h-14 w-auto object-contain"
          />
        </div>
        {!token ? (
          /* CASO 1: SOLICITAR ENLACE POR CORREO */
          <div>
            <div className="text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F3EEFC] text-[#4c0eb3]">
                <KeyRound className="h-5 w-5" />
              </span>
              <h1 className="mt-3 font-serif text-2xl font-semibold tracking-[-0.02em] text-espresso">
                {recCms.title[locale]}
              </h1>
              <p className="mt-1 text-xs text-espresso/70 leading-[1.55]">
                {recCms.subtitle[locale]}
              </p>
            </div>

            {requestError && (
              <div className="mt-4 rounded-2xl bg-[#FDECEF] p-3 text-xs text-[#c42342] border border-[#ec3657]/30">
                {requestError}
              </div>
            )}

            {emailSent ? (
              <div className="mt-5 space-y-4 text-center">
                <div className="rounded-2xl border border-[#0e32f0]/25 bg-[#EEF2FF] p-4 text-xs text-[#0e32f0]">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-[#0e32f0] mb-2" />
                  <p className="font-bold">
                    {isEs ? "¡Correo enviado con éxito!" : "Email sent successfully!"}
                  </p>
                  <p className="mt-1 text-espresso/75 leading-[1.55]">
                    {isEs
                      ? `Revisa la bandeja de entrada de ${email}. Si no lo ves, revisa tu carpeta de spam o correo no deseado.`
                      : `Check your inbox at ${email}. Be sure to look into spam if needed.`}
                  </p>
                </div>

                <Link
                  href="/auth/login"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#4c0eb3] py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#0e32f0]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>{isEs ? "Volver a Iniciar Sesión" : "Back to Sign In"}</span>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleRequestReset} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-espresso/80">
                    {isEs ? "Correo electrónico" : "Email address"}
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={isEs ? "tu@correo.com" : "you@email.com"}
                      className="w-full rounded-2xl border border-[#4c0eb3]/18 bg-white/95 py-3 pl-10 pr-4 text-xs text-espresso shadow-xs transition placeholder:text-espresso/40 focus:border-[#4c0eb3] focus:outline-none focus:ring-2 focus:ring-[#4c0eb3]/15"
                    />
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4c0eb3]" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#ec3657] py-3.5 text-sm font-bold text-white shadow-[0_8px_22px_rgba(236,54,87,0.34)] transition hover:bg-[#4c0eb3] active:scale-[0.99] disabled:opacity-60"
                >
                  <span>
                    {loading
                      ? isEs
                        ? "Enviando..."
                        : "Sending..."
                      : recCms.submitBtn[locale]}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <div className="text-center pt-2">
                  <Link
                    href="/auth/login"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso/70 hover:text-[#4c0eb3]"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    <span>{isEs ? "Regresar al Login" : "Return to Login"}</span>
                  </Link>
                </div>
              </form>
            )}
          </div>
        ) : (
          /* CASO 2: DEFINIR NUEVA CONTRASEÑA CON TOKEN */
          <div>
            <div className="text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F3EEFC] text-[#4c0eb3]">
                <KeyRound className="h-5 w-5" />
              </span>
              <h1 className="mt-3 font-serif text-2xl font-semibold tracking-[-0.02em] text-espresso">
                {isEs ? "Nueva Contraseña" : "New Password"}
              </h1>
              <p className="mt-1 text-xs text-espresso/70">
                {isEs
                  ? "Define tu nueva contraseña segura para acceder a tu cuenta."
                  : "Set a new secure password to access your account."}
              </p>
            </div>

            {resetError && (
              <div className="mt-4 rounded-2xl bg-[#FDECEF] p-3 text-xs text-[#c42342] border border-[#ec3657]/30">
                {resetError}
              </div>
            )}

            {resetSuccess ? (
              <div className="mt-5 space-y-4 text-center">
                <div className="rounded-2xl border border-[#0e32f0]/25 bg-[#EEF2FF] p-4 text-xs text-[#0e32f0]">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-[#0e32f0] mb-2" />
                  <p className="font-bold text-sm">
                    {isEs ? "¡Contraseña actualizada!" : "Password updated!"}
                  </p>
                  <p className="mt-1 text-espresso/75 leading-[1.55]">
                    {isEs
                      ? "Tu contraseña ha sido cambiada con éxito. Ya puedes iniciar sesión."
                      : "Your password was updated successfully. You can now sign in."}
                  </p>
                </div>

                <Link
                  href="/auth/login"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#ec3657] py-3.5 text-sm font-bold text-white shadow-[0_8px_22px_rgba(236,54,87,0.34)] transition hover:bg-[#4c0eb3]"
                >
                  <span>{isEs ? "Iniciar Sesión Ahora" : "Sign In Now"}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="mt-5 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-espresso/80">
                    {isEs ? "Nueva contraseña" : "New password"}
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-[#4c0eb3]/18 bg-white/95 py-3 px-4 text-xs text-espresso shadow-xs transition placeholder:text-espresso/40 focus:border-[#4c0eb3] focus:outline-none focus:ring-2 focus:ring-[#4c0eb3]/15"
                  />

                  <PasswordStrengthIndicator password={newPassword} isEs={isEs} />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-espresso/80">
                    {isEs ? "Confirmar nueva contraseña" : "Confirm new password"}
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-[#4c0eb3]/18 bg-white/95 py-3 px-4 text-xs text-espresso shadow-xs transition placeholder:text-espresso/40 focus:border-[#4c0eb3] focus:outline-none focus:ring-2 focus:ring-[#4c0eb3]/15"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#ec3657] py-3.5 text-sm font-bold text-white shadow-[0_8px_22px_rgba(236,54,87,0.34)] transition hover:bg-[#4c0eb3] active:scale-[0.99] disabled:opacity-60"
                >
                  <span>
                    {loading
                      ? isEs
                        ? "Actualizando..."
                        : "Updating..."
                      : isEs
                      ? "Guardar Nueva Contraseña"
                      : "Save New Password"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function RecuperarPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-espresso/70">
          Loading...
        </div>
      }
    >
      <RecuperarPasswordContent />
    </Suspense>
  );
}
