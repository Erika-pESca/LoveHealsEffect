/**
 * Validation utilities for Authentication and Registration forms.
 * Defaults to US English (`isEs = false`) and returns Spanish when `isEs = true`.
 */

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const HAS_UPPERCASE_REGEX = /[A-ZÁÉÍÓÚÑ]/;
export const HAS_NUMBER_REGEX = /[0-9]/;
export const HAS_NUMBER_IN_TEXT_REGEX = /[0-9]/;
export const HAS_LETTER_IN_PHONE_REGEX = /[a-zA-Z]/;

export function validateName(
  name: string,
  fieldName?: string,
  isEs = false
): { valid: boolean; error?: string } {
  const trimmed = (name || "").trim();
  const label = fieldName || (isEs ? "nombre" : "name");
  if (!trimmed) {
    return {
      valid: false,
      error: isEs
        ? `El ${label} es obligatorio.`
        : `Please enter the ${label}.`,
    };
  }
  if (HAS_NUMBER_IN_TEXT_REGEX.test(trimmed)) {
    return {
      valid: false,
      error: isEs
        ? `El ${label} no puede contener números, solo letras.`
        : `The ${label} cannot contain numbers — letters only.`,
    };
  }
  if (trimmed.length < 2) {
    return {
      valid: false,
      error: isEs
        ? `El ${label} debe tener al menos 2 caracteres.`
        : `The ${label} must be at least 2 characters long.`,
    };
  }
  return { valid: true };
}

export function validateEmail(
  email: string,
  isEs = false
): { valid: boolean; error?: string } {
  const trimmed = (email || "").trim();
  if (!trimmed) {
    return {
      valid: false,
      error: isEs
        ? "El correo electrónico es obligatorio."
        : "Email address is required.",
    };
  }
  if (!trimmed.includes("@")) {
    return {
      valid: false,
      error: isEs
        ? "El correo debe incluir el símbolo '@' (ejemplo: nombre@gmail.com)."
        : "Email must include '@' (e.g., name@gmail.com).",
    };
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return {
      valid: false,
      error: isEs
        ? "Ingresa un correo electrónico válido con dominio (ejemplo: usuario@gmail.com)."
        : "Please enter a valid email address with a domain (e.g., user@gmail.com).",
    };
  }
  return { valid: true };
}

export function validatePhone(
  phone: string,
  isEs = false
): { valid: boolean; error?: string } {
  const trimmed = (phone || "").trim();
  if (!trimmed) {
    return { valid: true };
  }
  if (HAS_LETTER_IN_PHONE_REGEX.test(trimmed)) {
    return {
      valid: false,
      error: isEs
        ? "El número de celular no puede contener letras, solo dígitos."
        : "Phone number cannot contain letters — digits only.",
    };
  }
  const digitsOnly = trimmed.replace(/[^0-9]/g, "");
  if (digitsOnly.length < 7) {
    return {
      valid: false,
      error: isEs
        ? "El número de celular debe tener al menos 7 dígitos."
        : "Phone number must contain at least 7 digits.",
    };
  }
  return { valid: true };
}

export function validatePassword(
  password: string,
  isEs = false
): {
  valid: boolean;
  error?: string;
} {
  if (!password) {
    return {
      valid: false,
      error: isEs ? "La contraseña es obligatoria." : "Password is required.",
    };
  }
  if (password.length < 6) {
    return {
      valid: false,
      error: isEs
        ? "La contraseña debe tener al menos 6 caracteres."
        : "Password must be at least 6 characters long.",
    };
  }
  if (!HAS_UPPERCASE_REGEX.test(password)) {
    return {
      valid: false,
      error: isEs
        ? "La contraseña debe tener al menos una letra mayúscula (ej: A, B, C...)."
        : "Password must include at least one uppercase letter (A–Z).",
    };
  }
  if (!HAS_NUMBER_REGEX.test(password)) {
    return {
      valid: false,
      error: isEs
        ? "La contraseña debe tener al menos un número (ej: 1, 2, 3...)."
        : "Password must include at least one number (0–9).",
    };
  }
  return { valid: true };
}

export function sanitizeNameInput(val: string): string {
  return val.replace(/[0-9]/g, "");
}

export function sanitizePhoneInput(val: string): string {
  return val.replace(/[a-zA-Z]/g, "");
}
