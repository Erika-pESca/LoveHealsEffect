"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Heart,
  Lock,
  Mail,
  Phone,
  User,
  Users,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { authDictionary } from "@/data/authDictionary";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { FondoMultimedia } from "@/components/compartido/FondoMultimedia";
import {
  validateName,
  validateEmail,
  validatePhone,
  validatePassword,
  sanitizeNameInput,
  sanitizePhoneInput,
} from "@/lib/validation";

type RegisterRole = "paciente" | "cuidador";

export function RegisterWizard() {
  const { locale, webCms } = useLanguage();
  const t = authDictionary[locale].register;
  const regCms = webCms.register;
  const loginCms = webCms.login;
  const isEs = locale === "es";
  const searchParams = useSearchParams();

  const [role, setRole] = useState<RegisterRole>("paciente");
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);

  const [familyName, setFamilyName] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [stage, setStage] = useState("diagnostico");
  const [inviteCaregiver, setInviteCaregiver] = useState(true);
  const [caregiverName, setCaregiverName] = useState("");
  const [caregiverEmail, setCaregiverEmail] = useState("");

  const [relationship, setRelationship] = useState("");
  const [isOtherRel, setIsOtherRel] = useState(false);
  const [customRelationship, setCustomRelationship] = useState("");
  const [availability, setAvailability] = useState("");
  const [patientName, setPatientName] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [step1Error, setStep1Error] = useState("");
  const [registerError, setRegisterError] = useState("");
  const [serverInviteUrl, setServerInviteUrl] = useState<string | null>(null);
  const [autoLinked, setAutoLinked] = useState(false);
  const [linkedPartnerName, setLinkedPartnerName] = useState<string | null>(null);
  const [linkedPartnerEmail, setLinkedPartnerEmail] = useState<string | null>(null);
  const [invitationInfo, setInvitationInfo] = useState<{
    inviterName: string;
    patientName: string;
    targetRole: string;
  } | null>(null);

  useEffect(() => {
    const rolParam = searchParams.get("rol");
    if (rolParam === "cuidador" || rolParam === "paciente") {
      setRole(rolParam);
      setStep(1);
    }

    const correoParam = searchParams.get("correo");
    const nombreParam = searchParams.get("nombre");
    if (correoParam) setEmail((prev) => prev || correoParam.trim());
    if (nombreParam) setFullName((prev) => prev || sanitizeNameInput(nombreParam));

    const tokenParam = searchParams.get("token");
    if (tokenParam) {
      fetch(`/api/auth/verify-invitation?token=${tokenParam}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.ok && data.invitation) {
            setRole(data.invitation.targetRole);
            setInvitationInfo(data.invitation);
            if (data.invitation.targetRole === "cuidador") {
              setPatientName(data.invitation.patientName);
            }
            setStep(1);
          }
        })
        .catch(() => {});
    }
  }, [searchParams]);

  const handleProceedToStep2 = () => {
    setStep1Error("");

    // 1. Validar nombre completo (sin números)
    const nameCheck = validateName(
      fullName,
      isEs ? "nombre completo" : "full name",
      isEs
    );
    if (!nameCheck.valid) {
      setStep1Error(
        nameCheck.error || (isEs ? "Nombre inválido." : "Invalid name.")
      );
      return;
    }

    // 2. Validar correo (debe tener @ y dominio)
    const emailCheck = validateEmail(email, isEs);
    if (!emailCheck.valid) {
      setStep1Error(
        emailCheck.error ||
          (isEs
            ? "El correo debe incluir @ y un formato válido."
            : "Please enter a valid email address.")
      );
      return;
    }

    // 3. Validar celular (sin letras)
    const phoneCheck = validatePhone(phone, isEs);
    if (!phoneCheck.valid) {
      setStep1Error(
        phoneCheck.error ||
          (isEs
            ? "El celular no debe contener letras."
            : "Phone number cannot contain letters.")
      );
      return;
    }

    // 4. Validar contraseña (al menos 1 mayúscula y 1 número)
    const passCheck = validatePassword(password, isEs);
    if (!passCheck.valid) {
      setStep1Error(
        passCheck.error ||
          (isEs
            ? "La contraseña debe incluir al menos una mayúscula y un número."
            : "Password must include at least one uppercase letter and one number.")
      );
      return;
    }

    setStep(2);
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterError("");

    // Validaciones de datos del Paso 2
    if (role === "cuidador" && !invitationInfo) {
      const patientCheck = validateName(
        patientName,
        isEs ? "nombre de la paciente" : "patient's name",
        isEs
      );
      if (!patientCheck.valid) {
        setRegisterError(
          patientCheck.error ||
            (isEs ? "Nombre de paciente inválido." : "Invalid patient name.")
        );
        return;
      }
      if (patientEmail) {
        const patientEmailCheck = validateEmail(patientEmail, isEs);
        if (!patientEmailCheck.valid) {
          setRegisterError(
            patientEmailCheck.error ||
              (isEs ? "Correo de paciente inválido." : "Invalid patient email.")
          );
          return;
        }
      }
    } else if (role === "paciente" && inviteCaregiver && !invitationInfo) {
      if (caregiverName) {
        const caregiverCheck = validateName(
          caregiverName,
          isEs ? "nombre del cuidador" : "caregiver's name",
          isEs
        );
        if (!caregiverCheck.valid) {
          setRegisterError(
            caregiverCheck.error ||
              (isEs
                ? "Nombre del cuidador inválido."
                : "Invalid caregiver name.")
          );
          return;
        }
      }
      if (caregiverEmail) {
        const caregiverEmailCheck = validateEmail(caregiverEmail, isEs);
        if (!caregiverEmailCheck.valid) {
          setRegisterError(
            caregiverEmailCheck.error ||
              (isEs
                ? "Correo del cuidador inválido."
                : "Invalid caregiver email.")
          );
          return;
        }
      }
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          fullName,
          email,
          phone,
          password,
          cancerStage: stage,
          inviteCaregiver,
          caregiverName,
          caregiverEmail,
          caregiverRelationship: isOtherRel ? customRelationship : relationship,
          patientName,
          patientEmail,
          caregiverSchedule: availability,
          invitationToken: searchParams.get("token") || undefined,
          lang: locale,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        setRegisterError(
          data.error ||
            (isEs
              ? "Error al completar el registro."
              : "Could not complete registration.")
        );
        setLoading(false);
        return;
      }

      if (data.autoLinked) {
        setAutoLinked(true);
        setLinkedPartnerName(data.linkedPartnerName || null);
        setLinkedPartnerEmail(data.linkedPartnerEmail || null);
      }

      if (data.inviteUrl) {
        setServerInviteUrl(data.inviteUrl);
      }

      setStep(3);
    } catch {
      setRegisterError(
        isEs
          ? "Error de conexión al servidor. Inténtalo de nuevo."
          : "Connection error. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const isPatient = role === "paciente";

  const quickRelationships =
    isEs
      ? ["Esposo/a", "Hijo/a", "Madre/Padre", "Hermano/a", "Amigo/a", "Otro"]
      : ["Spouse", "Son/Daughter", "Parent", "Sibling", "Close Friend", "Other"];

  const handleSelectRelationship = (rel: string) => {
    if (rel === "Otro" || rel === "Other") {
      setIsOtherRel(true);
      setRelationship(customRelationship || "");
    } else {
      setIsOtherRel(false);
      setRelationship(rel);
    }
  };

  const [copied, setCopied] = useState(false);
  const getInviteUrl = () => {
    if (serverInviteUrl) return serverInviteUrl;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/auth/registro?rol=${isPatient ? "cuidador" : "paciente"}&invitacion=acompanante`;
  };

  const getWhatsAppInviteHref = () => {
    const url = getInviteUrl();
    const targetName = isPatient
      ? caregiverName || (isEs ? "familiar" : "family")
      : patientName || (isEs ? "querida" : "dear");
    const text = isEs
      ? `Hola ${targetName} 🤍 Te invito a unirte a nuestro espacio familiar en Love Heals Effect para acompañarnos en este camino. Regístrate aquí: ${url}`
      : `Hi ${targetName} 🤍 I'm inviting you to join our family space on Love Heals Effect. Register here: ${url}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  const handleCopyInviteLink = () => {
    if (typeof window !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(getInviteUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const quickAvailability =
    isEs
      ? ["Mañanas", "Tardes", "Fines de semana", "Tiempo completo"]
      : ["Mornings", "Afternoons", "Weekends", "Full-time"];

  const lightInput =
    "w-full rounded-2xl border border-[#4c0eb3]/18 bg-white/90 py-3.5 pl-4 pr-11 text-sm text-espresso placeholder:text-espresso/45 transition focus:border-[#4c0eb3] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#4c0eb3]/12";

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

      {/* Bruma clara y suave (idéntica al Login) */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-[#F3EEFC]/40" />

      {/* Tarjeta Light Glassmorphism con ancho adaptable */}
      <div className="relative z-10 w-full max-w-[435px] rounded-[32px] border border-white/85 bg-white/88 p-6 text-espresso shadow-[0_24px_60px_rgba(76,14,179,0.18)] backdrop-blur-xl sm:p-8">
        <div className="mb-3.5 flex justify-center">
          <img
            src="/img/logo-vertical-purple.png"
            alt="Love Heals Effect"
            className="h-14 w-auto object-contain"
          />
        </div>

        {/* Cabecera de pasos y login toggle */}
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-[#FDECEF] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#ec3657]">
            {step === 0 && regCms.badge[locale]}
            {step === 1 && (isEs ? "Paso 2 · Tus Datos" : "Step 2 · Your Info")}
            {step === 2 && (isEs ? "Paso 3 · Acompañamiento" : "Step 3 · Support")}
            {step === 3 && (isEs ? "Completado" : "Completed")}
          </span>
          <div className="flex gap-1 rounded-full bg-white/90 p-1 text-[11px] font-bold shadow-sm ring-1 ring-[#4c0eb3]/10">
            <Link
              href="/auth/login"
              className="rounded-full px-3 py-1 text-espresso/70 transition hover:text-[#4c0eb3]"
            >
              Login
            </Link>
            <span className="rounded-full bg-[#ec3657] px-3 py-1 text-white font-bold">
              {isEs ? "Registro" : "Sign up"}
            </span>
          </div>
        </div>

        {/* PASO 0: PRIMERO LA OPCIÓN (Soy Paciente o Soy Cuidador) */}
        {step === 0 && (
          <div className="mt-5">
            <h1 className="text-2xl font-semibold tracking-[-0.025em] tracking-tight text-espresso sm:text-3xl">
              {regCms.title[locale]}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-espresso/70">
              {regCms.subtitle[locale]}
            </p>

            <div className="mt-6 space-y-3.5">
              {/* Opción 1: Soy la Paciente */}
              <button
                type="button"
                onClick={() => {
                  setRole("paciente");
                  setStep(1);
                }}
                className="group flex w-full items-start gap-4 rounded-2xl border-2 border-transparent bg-white/90 p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#ec3657] hover:bg-white hover:shadow-md active:scale-[0.99]"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FDECEF] text-[#ec3657] shadow-xs transition-transform group-hover:scale-110">
                  <Heart className="h-6 w-6" />
                </span>
                <div className="flex-1">
                  {regCms.patientTag?.[locale] && (
                    <span className="mb-1 inline-block rounded-full bg-[#FDECEF] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#ec3657]">
                      {regCms.patientTag[locale]}
                    </span>
                  )}
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-espresso group-hover:text-[#ec3657]">
                      {regCms.patientTitle[locale]}
                    </h3>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FAF9F6] text-[#1E192B] transition group-hover:bg-[#ec3657] group-hover:text-white">
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-espresso/70">
                    {regCms.patientDesc[locale]}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#ec3657]">
                    {regCms.chooseRoleTitle[locale]}
                  </span>
                </div>
              </button>

              {/* Opción 2: Soy Familiar o Cuidador */}
              <button
                type="button"
                onClick={() => {
                  setRole("cuidador");
                  setStep(1);
                }}
                className="group flex w-full items-start gap-4 rounded-2xl border-2 border-transparent bg-white/90 p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0e32f0] hover:bg-white hover:shadow-md active:scale-[0.99]"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#0e32f0] shadow-xs transition-transform group-hover:scale-110">
                  <Users className="h-6 w-6" />
                </span>
                <div className="flex-1">
                  {regCms.caregiverTag?.[locale] && (
                    <span className="mb-1 inline-block rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#0e32f0]">
                      {regCms.caregiverTag[locale]}
                    </span>
                  )}
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-espresso group-hover:text-[#0e32f0]">
                      {regCms.caregiverTitle[locale]}
                    </h3>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FAF9F6] text-[#1E192B] transition group-hover:bg-[#0e32f0] group-hover:text-white">
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-espresso/70">
                    {regCms.caregiverDesc[locale]}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#0e32f0]">
                    {regCms.chooseRoleTitle[locale]}
                  </span>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* PASO 1: AHORA SÍ LA INFORMACIÓN PARA EL LOGIN Y EL REGISTRO */}
        {step === 1 && (
          <div className="mt-5 space-y-4">
            {/* Indicador de rol seleccionado con botón para cambiar */}
            <div className="flex items-center justify-between rounded-2xl border border-espresso/10 bg-white/90 px-3.5 py-2.5 shadow-sm">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-xl text-white ${
                    isPatient ? "bg-[#ec3657]" : "bg-[#0e32f0]"
                  }`}
                >
                  {isPatient ? <Heart className="h-4 w-4" /> : <Users className="h-4 w-4" />}
                </span>
                <div>
                  <span className="text-[10px] font-semibold text-espresso/60 block leading-tight">
                    {isEs ? "Registrándome como:" : "Registering as:"}
                  </span>
                  <span
                    className={`text-xs font-bold leading-tight ${
                      isPatient ? "text-[#ec3657]" : "text-[#0e32f0]"
                    }`}
                  >
                    {isPatient
                      ? isEs
                        ? "Soy la Paciente"
                        : "I am the Patient"
                      : isEs
                        ? "Soy Familiar o Cuidador"
                        : "I am a Caregiver"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep(0)}
                className="rounded-full bg-espresso/5 px-2.5 py-1 text-[10px] font-bold text-espresso/70 transition hover:bg-espresso/10 hover:text-espresso"
              >
                {isEs ? "Cambiar rol" : "Change"}
              </button>
            </div>

            {invitationInfo && (
              <div className="rounded-2xl border border-[#0e32f0]/30 bg-[#EEF2FF] p-3 text-xs text-[#4c0eb3]">
                <p className="font-bold">
                  {isEs ? "✨ Invitación vinculada" : "✨ Linked invitation"}
                </p>
                <p className="mt-0.5 text-espresso/75 leading-relaxed">
                  {isEs
                    ? `Te estás registrando para acompañar a ${invitationInfo.patientName}. Al completar tu registro, sus cuentas quedarán sincronizadas.`
                    : `You are registering to support ${invitationInfo.patientName}. Your accounts will be synchronized.`}
                </p>
              </div>
            )}

            <div>
              <h1 className="text-2xl font-semibold tracking-[-0.025em] tracking-tight text-espresso sm:text-3xl">
                {isEs ? "Tus datos de cuenta" : "Your Account Details"}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-espresso/70">
                {isEs
                  ? "Ingresa tus credenciales personales para crear tu acceso:"
                  : "Enter your personal credentials to create your account:"}
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <div className="relative">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(sanitizeNameInput(e.target.value))}
                  placeholder={isEs ? "Nombre completo (sin números)" : "Full name (no numbers)"}
                  className={lightInput}
                />
                <User className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-cupid-pink" />
              </div>

              <div className="relative">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.fields.email}
                  className={lightInput}
                />
                <Mail className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-veranda-blue" />
              </div>

              <div className="relative">
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                  placeholder={isEs ? "Teléfono / Celular (solo dígitos)" : "Phone (digits only)"}
                  className={lightInput}
                />
                <Phone className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso/45" />
              </div>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.fields.password}
                  className="w-full rounded-2xl border border-sky-cloud/35 bg-white/80 py-3.5 pl-4 pr-12 text-sm text-espresso placeholder:text-espresso/45 transition focus:border-veranda-blue focus:bg-white focus:outline-none focus:ring-4 focus:ring-veranda-blue/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-cupid-pink transition hover:text-espresso p-1"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Ralla visual de fuerza y opciones que se deben cumplir */}
              <PasswordStrengthIndicator password={password} isEs={isEs} />
            </div>

            {step1Error && (
              <div className="rounded-2xl border border-[#ec3657]/30 bg-[#FDECEF] p-3 text-xs text-[#c42342]">
                {step1Error}
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setStep(0)}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/85 px-4 py-3.5 text-xs font-bold text-espresso shadow-sm transition hover:bg-lychee"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{t.buttons.back}</span>
              </button>
              <button
                type="button"
                onClick={handleProceedToStep2}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#ec3657] py-3.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(236, 54, 87,0.35)] transition hover:bg-[#c42342] active:scale-[0.99]"
              >
                <span>{t.buttons.next}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* PASO 2: ACOMPAÑANTE / PACIENTE */}
        {step === 2 && (
          <form onSubmit={handleFinish} className="mt-5 space-y-4">
            {isPatient ? (
              /* CASO PACIENTE */
              invitationInfo ? (
                <>
                  <div className="rounded-2xl border border-[#0e32f0]/25 bg-[#EEF2FF] p-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#4c0eb3]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isEs ? "Invitación aceptada" : "Invitation accepted"}
                    </span>
                    <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-espresso">
                      {isEs
                        ? `Ya estás conectada con ${invitationInfo.inviterName}`
                        : `You are linked with ${invitationInfo.inviterName}`}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-espresso/75">
                      {isEs
                        ? "Tu acompañante ya dejó lista tu ficha. Solo confirma en qué etapa te encuentras para entrar."
                        : "Your caregiver already prepared your chart. Just confirm your current stage to finish."}
                    </p>
                  </div>

                  {/* Etapa actual */}
                  <div className="pt-1">
                    <label className="mb-1.5 block text-xs font-bold text-espresso/80">
                      {t.fields.stageLabel}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {t.fields.stages.map((s) => (
                        <button
                          key={s.value}
                          type="button"
                          onClick={() => setStage(s.value)}
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                            stage === s.value
                              ? "bg-[#ec3657] text-white shadow-sm"
                              : "bg-white/80 text-espresso/75 hover:bg-lychee"
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
              /* CASO PACIENTE NORMAL: Preguntar si desea registrar a su familiar/acompañante (OPCIONAL) */
              <>
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDECEF] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#ec3657]">
                    <Heart className="h-3 w-3" />
                    {isEs ? "Acompañamiento Opcional" : "Optional Support"}
                  </span>
                  <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] tracking-tight text-espresso sm:text-2xl">
                    {isEs
                      ? "¿Deseas registrar a un familiar o persona que te acompañe?"
                      : "Would you like to register a family member or caregiver?"}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-espresso/70">
                    {isEs
                      ? "Puedes vincular ahora a tu cuidador principal para compartir la bitácora de citas y medicamentos, o continuar sola y agregarlo cuando quieras."
                      : "You can link your main caregiver now to share appointment and medication tracking, or continue on your own and add them anytime."}
                  </p>
                </div>

                {/* Selector Sí / Por ahora no */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/90 p-1.5 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setInviteCaregiver(true)}
                    className={`rounded-xl py-2.5 text-xs font-bold transition ${
                      inviteCaregiver
                        ? "bg-[#ec3657] text-white shadow-sm"
                        : "text-espresso/70 hover:text-espresso"
                    }`}
                  >
                    {isEs ? "✓ Sí, registrarlo ahora" : "✓ Yes, add caregiver"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInviteCaregiver(false)}
                    className={`rounded-xl py-2.5 text-xs font-bold transition ${
                      !inviteCaregiver
                        ? "bg-[#4c0eb3] text-white shadow-sm"
                        : "text-espresso/70 hover:text-espresso"
                    }`}
                  >
                    {isEs ? "Por ahora no" : "Not right now"}
                  </button>
                </div>

                {inviteCaregiver ? (
                  <div className="space-y-3 rounded-2xl border border-espresso/10 bg-white/70 p-3.5">
                    <p className="text-[11px] font-bold text-espresso/80">
                      {isEs ? "Datos de tu familiar o cuidador:" : "Caregiver details:"}
                    </p>
                    <input
                      type="text"
                      value={caregiverName}
                      onChange={(e) => setCaregiverName(sanitizeNameInput(e.target.value))}
                      placeholder={isEs ? "Nombre de quien te acompaña (sin números)" : "Caregiver's name (no numbers)"}
                      className={lightInput}
                    />
                    <input
                      type="email"
                      value={caregiverEmail}
                      onChange={(e) => setCaregiverEmail(e.target.value)}
                      placeholder={isEs ? "Correo electrónico del familiar" : "Caregiver's email"}
                      className={lightInput}
                    />

                    <div>
                      <label className="mb-1.5 block text-[11px] font-bold text-espresso/75">
                        {isEs ? "Parentesco o relación:" : "Relationship:"}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {quickRelationships.map((rel) => {
                          const isSelected =
                            rel === "Otro" || rel === "Other"
                              ? isOtherRel
                              : relationship === rel && !isOtherRel;
                          return (
                            <button
                              key={rel}
                              type="button"
                              onClick={() => handleSelectRelationship(rel)}
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                                isSelected
                                  ? "bg-[#ec3657] text-white shadow-xs"
                                  : "bg-white text-espresso/80 hover:bg-lychee"
                              }`}
                            >
                              {rel}
                            </button>
                          );
                        })}
                      </div>

                      {/* Si elige "Otro", escribe quién es ese otro */}
                      {isOtherRel && (
                        <div className="mt-2 space-y-1">
                          <label className="block text-[11px] font-bold text-espresso/70">
                            {isEs ? "¿Quién es ese otro parentesco?" : "Who is this? (Specify relationship):"}
                          </label>
                          <input
                            type="text"
                            required
                            autoFocus
                            value={customRelationship}
                            onChange={(e) => {
                              setCustomRelationship(e.target.value);
                              setRelationship(e.target.value);
                            }}
                            placeholder={isEs ? "Ej: Tía, Prima, Vecina, Terapeuta, Compañera..." : "e.g., Aunt, Cousin, Neighbor..."}
                            className={lightInput}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-espresso/10 bg-[#FAF9F6] p-3.5 text-xs text-espresso/75">
                    {isEs
                      ? "Entendido. Podrás invitar o agregar a tu cuidador en cualquier momento desde tu panel."
                      : "Understood. You can invite or add your caregiver anytime from your dashboard."}
                  </div>
                )}

                {/* Etapa actual */}
                <div className="pt-1">
                  <label className="mb-1.5 block text-xs font-bold text-espresso/80">
                    {t.fields.stageLabel}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {t.fields.stages.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => setStage(s.value)}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                          stage === s.value
                            ? "bg-[#ec3657] text-white shadow-sm"
                            : "bg-white/80 text-espresso/75 hover:bg-lychee"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
              )
            ) : invitationInfo ? (
              /* CASO CUIDADOR INVITADO POR LA PACIENTE: No vuelve a registrar paciente */
              <>
                <div className="rounded-2xl border border-[#0e32f0]/25 bg-[#EEF2FF] p-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#4c0eb3]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {isEs ? "Invitación aceptada" : "Invitation accepted"}
                  </span>
                  <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-espresso">
                    {isEs
                      ? `Vas a acompañar a ${invitationInfo.patientName}`
                      : `You will support ${invitationInfo.patientName}`}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-espresso/75">
                    {isEs
                      ? "Ella ya está registrada y te envió esta invitación. Solo cuéntanos tu parentesco y horarios para conectar sus cuentas."
                      : "She is already registered and invited you. Just share your relationship and availability to link your accounts."}
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-espresso/80">
                      {isEs ? `Parentesco con ${invitationInfo.patientName} *` : `Relationship with ${invitationInfo.patientName} *`}
                    </label>
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {quickRelationships.map((rel) => {
                        const isSelected =
                          rel === "Otro" || rel === "Other"
                            ? isOtherRel
                            : relationship === rel && !isOtherRel;
                        return (
                          <button
                            key={rel}
                            type="button"
                            onClick={() => handleSelectRelationship(rel)}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                              isSelected
                                ? "bg-[#ec3657] text-white shadow-xs"
                                : "bg-white text-espresso/80 hover:bg-lychee"
                            }`}
                          >
                            {rel}
                          </button>
                        );
                      })}
                    </div>

                    {isOtherRel && (
                      <div className="mt-2 space-y-1">
                        <label className="block text-[11px] font-bold text-espresso/70">
                          {isEs ? "¿Cuál es el parentesco? *" : "Specify relationship *"}
                        </label>
                        <input
                          type="text"
                          required
                          autoFocus
                          value={customRelationship}
                          onChange={(e) => {
                            setCustomRelationship(e.target.value);
                            setRelationship(e.target.value);
                          }}
                          placeholder={isEs ? "Ej: Tía, Prima, Vecina, Amiga..." : "e.g., Aunt, Cousin, Neighbor..."}
                          className={lightInput}
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-espresso/80">
                      {isEs ? "Horarios en que acompañas:" : "Available care hours:"}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {quickAvailability.map((avail) => (
                        <button
                          key={avail}
                          type="button"
                          onClick={() => setAvailability(avail)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                            availability === avail
                              ? "bg-[#4c0eb3] text-white"
                              : "bg-white text-espresso/80 hover:bg-lychee"
                          }`}
                        >
                          {avail}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              /* CASO CUIDADOR NORMAL: Registrar a la paciente es OBLIGATORIO */
              <>
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDECEF] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#ec3657]">
                    <Users className="h-3 w-3" />
                    {isEs ? "Paso Obligatorio" : "Mandatory Step"}
                  </span>
                  <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] tracking-tight text-espresso sm:text-2xl">
                    {isEs
                      ? "Registra a tu Paciente"
                      : "Register Your Patient"}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-espresso/70">
                    {isEs
                      ? "Como familiar o cuidador, es indispensable registrar los datos de la paciente para vincular sus cuentas y activar el seguimiento médico compartido."
                      : "As a caregiver or family member, patient details are required to link your accounts and activate shared health tracking."}
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-espresso/80">
                      {isEs ? "Nombre completo de la Paciente *" : "Patient's Full Name *"}
                    </label>
                    <input
                      type="text"
                      required
                      value={patientName}
                      onChange={(e) => setPatientName(sanitizeNameInput(e.target.value))}
                      placeholder={isEs ? "Nombre y apellido de tu paciente (sin números)" : "Patient's name (no numbers)"}
                      className={lightInput}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-espresso/80">
                      {isEs ? "Parentesco con la Paciente *" : "Relationship with Patient *"}
                    </label>
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {quickRelationships.map((rel) => {
                        const isSelected =
                          rel === "Otro" || rel === "Other"
                            ? isOtherRel
                            : relationship === rel && !isOtherRel;
                        return (
                          <button
                            key={rel}
                            type="button"
                            onClick={() => handleSelectRelationship(rel)}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                              isSelected
                                ? "bg-[#ec3657] text-white shadow-xs"
                                : "bg-white text-espresso/80 hover:bg-lychee"
                            }`}
                          >
                            {rel}
                          </button>
                        );
                      })}
                    </div>

                    {/* Si elige "Otro", escribe quién es ese otro parentesco */}
                    {isOtherRel ? (
                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-espresso/70">
                          {isEs ? "¿Quién es ese otro parentesco? *" : "Who is this? (Specify relationship) *"}
                        </label>
                        <input
                          type="text"
                          required
                          autoFocus
                          value={customRelationship}
                          onChange={(e) => {
                            setCustomRelationship(e.target.value);
                            setRelationship(e.target.value);
                          }}
                          placeholder={isEs ? "Ej: Tía, Prima, Vecina, Terapeuta, Compañera..." : "e.g., Aunt, Cousin, Neighbor..."}
                          className={lightInput}
                        />
                      </div>
                    ) : (
                      !relationship && (
                        <p className="text-[10px] text-espresso/50 italic">
                          {isEs
                            ? "Selecciona una opción o elige 'Otro' para escribirlo"
                            : "Select an option or choose 'Other' to type it"}
                        </p>
                      )
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-espresso/80">
                      {isEs ? "Correo de la Paciente (Opcional)" : "Patient's Email (Optional)"}
                    </label>
                    <input
                      type="email"
                      value={patientEmail}
                      onChange={(e) => setPatientEmail(e.target.value)}
                      placeholder={isEs ? "Para que ella pueda iniciar sesión después" : "So she can sign in later"}
                      className={lightInput}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-espresso/80">
                      {isEs ? "Horarios en que acompañas:" : "Available care hours:"}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {quickAvailability.map((avail) => (
                        <button
                          key={avail}
                          type="button"
                          onClick={() => setAvailability(avail)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                            availability === avail
                              ? "bg-[#4c0eb3] text-white"
                              : "bg-white text-espresso/80 hover:bg-lychee"
                          }`}
                        >
                          {avail}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {registerError && (
              <div className="rounded-2xl border border-[#ec3657]/30 bg-[#FDECEF] p-3 text-xs text-[#c42342]">
                {registerError}
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/85 px-4 py-3.5 text-xs font-bold text-espresso shadow-sm transition hover:bg-lychee disabled:opacity-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{t.buttons.back}</span>
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#ec3657] py-3.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(236, 54, 87,0.35)] transition hover:bg-[#c42342] active:scale-[0.99] disabled:opacity-60"
              >
                <span>
                  {loading
                    ? isEs
                      ? "Creando cuenta..."
                      : "Creating account..."
                    : isEs
                    ? "Finalizar Registro"
                    : "Complete Registration"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}

        {/* PASO 3: CONFIRMACIÓN Y ESTADO DE LA INVITACIÓN AL FAMILIAR / PACIENTE */}
        {step === 3 && (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl bg-white/95 p-5 text-center shadow-sm">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FDECEF] text-[#ec3657]">
                <CheckCircle2 className="h-7 w-7" />
              </span>
              <h2 className="mt-3 text-xl font-semibold tracking-[-0.025em] text-espresso sm:text-2xl">
                {isEs ? "¡Tu cuenta está lista!" : "Your account is ready!"}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-espresso/70">
                {isEs
                  ? "Tu registro se ha completado con éxito. Ya puedes iniciar sesión para acceder a tu espacio."
                  : "Your registration is complete. You can now sign in to access your space."}
              </p>

              {/* Tarjeta de estado: Célula vinculada de inmediato vs Invitación */}
              {autoLinked ? (
                <div className="mt-4 rounded-2xl border border-[#0e32f0]/40 bg-[#FAF9F6] p-4 text-left">
                  <div className="flex items-start gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0e32f0]/15 text-[#0e32f0]">
                      <Users className="h-4 w-4" />
                    </span>
                    <div className="flex-1 text-xs">
                      <p className="font-bold text-[#0e32f0]">
                        {isEs
                          ? "¡Cuentas vinculadas automáticamente!"
                          : "Accounts linked automatically!"}
                      </p>
                      <p className="mt-1 text-espresso/75 leading-relaxed">
                        {isEs ? (
                          <>
                            Detectamos que tu {isPatient ? "cuidador/a" : "paciente"}{" "}
                            <strong className="text-espresso font-semibold">
                              {linkedPartnerName || (isPatient ? caregiverName : patientName)}
                            </strong>{" "}
                            {linkedPartnerEmail || (isPatient ? caregiverEmail : patientEmail) ? (
                              <span className="text-espresso/60 text-[11px] font-medium">
                                ({linkedPartnerEmail || (isPatient ? caregiverEmail : patientEmail)})
                              </span>
                            ) : null}{" "}
                            ya tiene una cuenta activa en Love Heals Effect.
                            <br />
                            <br />
                            <strong className="text-[#0e32f0]">
                              ¡Sus perfiles quedaron enlazados de inmediato!
                            </strong>{" "}
                            Ambos compartirán el mismo calendario médico, bitácora de salud y seguimiento sin esperas. Además, le enviamos un correo confirmando la sincronización de sus perfiles.
                          </>
                        ) : (
                          <>
                            We detected that your {isPatient ? "caregiver" : "patient"}{" "}
                            <strong className="text-espresso font-semibold">
                              {linkedPartnerName || (isPatient ? caregiverName : patientName)}
                            </strong>{" "}
                            already has an active account on Love Heals Effect.
                            <br />
                            <br />
                            <strong className="text-[#0e32f0]">
                              Your profiles were linked immediately!
                            </strong>{" "}
                            You are now synchronized to the same care log and appointments.
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              ) : isPatient ? (
                inviteCaregiver && caregiverEmail ? (
                  <div className="mt-4 rounded-2xl border border-[#DF9B80]/40 bg-[#FAF9F6] p-4 text-left">
                    <div className="flex items-start gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#ec3657]/15 text-[#ec3657]">
                        <Mail className="h-4 w-4" />
                      </span>
                      <div className="flex-1 text-xs">
                        <p className="font-bold text-espresso">
                          {isEs ? "Invitación enviada a tu familiar / cuidador" : "Invitation sent to your caregiver"}
                        </p>
                        <p className="mt-1 text-espresso/75 leading-relaxed">
                          {isEs ? (
                            <>
                              Enviamos una invitación al correo <strong className="text-espresso font-semibold">{caregiverEmail}</strong> para que <strong className="text-[#ec3657]">{caregiverName || "tu familiar"}</strong> pueda entrar, crear su propia contraseña y registrarse como Cuidador.
                            </>
                          ) : (
                            <>
                              We sent an invite to <strong className="text-espresso font-semibold">{caregiverEmail}</strong> so <strong className="text-[#ec3657]">{caregiverName || "your caregiver"}</strong> can set up their password and register.
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Botón para compartir enlace directo por WhatsApp */}
                    <div className="mt-3.5 border-t border-espresso/10 pt-3 flex flex-col gap-2">
                      <span className="text-[11px] font-semibold text-espresso/70">
                        {isEs ? "¿Deseas enviarle el enlace por WhatsApp?" : "Share link directly:"}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={getWhatsAppInviteHref()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#25D366] px-3 py-2 text-[11px] font-bold text-white shadow-xs transition hover:brightness-95 active:scale-95"
                        >
                          <span>{isEs ? "Enviar por WhatsApp" : "Send via WhatsApp"}</span>
                        </a>
                        <button
                          type="button"
                          onClick={handleCopyInviteLink}
                          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2 text-[11px] font-bold text-espresso shadow-xs border border-espresso/15 transition hover:bg-espresso/5 active:scale-95"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#0e32f0]" />
                              <span className="text-[#0e32f0]">{isEs ? "¡Enlace copiado!" : "Copied!"}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-[#ec3657]" />
                              <span>{isEs ? "Copiar enlace" : "Copy link"}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-espresso/10 bg-[#FAF9F6] p-3.5 text-left text-xs">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ec3657]/15 text-[#ec3657]">
                        <Users className="h-3.5 w-3.5" />
                      </span>
                      <div className="flex-1">
                        <p className="font-bold text-espresso">
                          {isEs ? "Tu espacio de Paciente está activo" : "Your Patient Space is active"}
                        </p>
                        <p className="mt-0.5 text-espresso/75 leading-relaxed">
                          {isEs
                            ? "Cuando desees vincular a tu acompañante, podrás enviarle una invitación directa por correo desde tu panel para que active su propio usuario."
                            : "Whenever you wish to link your caregiver, you can invite them from your dashboard to activate their access."}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              ) : (
                /* Caso Cuidador que registró a su Paciente */
                <div className="mt-4 rounded-2xl border border-[#DF9B80]/40 bg-[#FAF9F6] p-4 text-left">
                  <div className="flex items-start gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0e32f0]/15 text-[#0e32f0]">
                      <Mail className="h-4 w-4" />
                    </span>
                    <div className="flex-1 text-xs">
                      <p className="font-bold text-espresso">
                        {patientEmail
                          ? isEs
                            ? "Invitación enviada a tu Paciente"
                            : "Invitation sent to your Patient"
                          : isEs
                            ? "Ficha de Paciente vinculada con éxito"
                            : "Patient profile linked successfully"}
                      </p>
                      <p className="mt-1 text-espresso/75 leading-relaxed">
                        {patientEmail ? (
                          isEs ? (
                            <>
                              Enviamos una invitación a <strong className="text-espresso font-semibold">{patientEmail}</strong> para que <strong className="text-[#0e32f0]">{patientName}</strong> pueda entrar y crear su contraseña cuando se sienta descansada.
                            </>
                          ) : (
                            <>
                              We sent an invite to <strong className="text-espresso font-semibold">{patientEmail}</strong> so <strong className="text-[#0e32f0]">{patientName}</strong> can set up her password when feeling rested.
                            </>
                          )
                        ) : isEs ? (
                          <>
                            La ficha de <strong className="text-espresso font-semibold">{patientName}</strong> quedó vinculada a tu cuenta. Podrás enviarle su invitación para que active su login en cualquier momento.
                          </>
                        ) : (
                          <>
                            The profile for <strong className="text-espresso font-semibold">{patientName}</strong> is linked to your account. You can invite her to activate her login anytime.
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {patientEmail && (
                    <div className="mt-3.5 border-t border-espresso/10 pt-3 flex flex-col gap-2">
                      <span className="text-[11px] font-semibold text-espresso/70">
                        {isEs ? "Compartir enlace por WhatsApp:" : "Share link directly:"}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={getWhatsAppInviteHref()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#25D366] px-3 py-2 text-[11px] font-bold text-white shadow-xs transition hover:brightness-95 active:scale-95"
                        >
                          <span>{isEs ? "Enviar por WhatsApp" : "Send via WhatsApp"}</span>
                        </a>
                        <button
                          type="button"
                          onClick={handleCopyInviteLink}
                          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2 text-[11px] font-bold text-espresso shadow-xs border border-espresso/15 transition hover:bg-espresso/5 active:scale-95"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#0e32f0]" />
                              <span className="text-[#0e32f0]">{isEs ? "¡Enlace copiado!" : "Copied!"}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-[#ec3657]" />
                              <span>{isEs ? "Copiar enlace" : "Copy link"}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Botón único de Iniciar Sesión */}
              <div className="mt-6 flex justify-center">
                <Link
                  href="/auth/login"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#ec3657] py-3.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(236, 54, 87,0.35)] transition hover:bg-[#c42342] active:scale-[0.99]"
                >
                  <span>{isEs ? "Iniciar Sesión" : "Sign In"}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        )}

        {step !== 3 && (
          <p className="mt-4 text-center text-xs text-espresso/75">
            {t.hasAccount}{" "}
            <Link
              href="/auth/login"
              className="font-bold text-cupid-pink hover:underline"
            >
              {t.loginLink}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
