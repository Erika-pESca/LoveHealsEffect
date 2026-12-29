---
description: Reglas generales del proyecto Love Heals Effect para calendario, Google Calendar y agendamiento en todos los roles (actuales y futuros).
---

# Reglas del Proyecto — Love Heals Effect

Estas reglas aplican de forma obligatoria a **todos los roles actuales** (`paciente`, `cuidador`, `sanador`, `admin`) y a **cualquier rol o módulo nuevo** que se agregue en el futuro.

## 1. Calendario propio siempre habilitado y Google Calendar como segunda opción voluntaria
- **Nunca** se debe bloquear, sombrear en gris (`grayscale`) ni deshabilitar (`pointer-events-none` / `cursor-not-allowed`) el calendario de ningún rol (`paciente`, `cuidador`, `sanador`, `admin` o futuros).
- El usuario siempre debe poder usar el calendario propio de la aplicación sin ningún problema aunque **no** conecte Google Calendar.
- Google Calendar debe ofrecerse únicamente como una **segunda opción voluntaria y descartable** (mediante `GoogleCalendarGate` sin bloqueo y `GoogleCalendarProfileCard`) para quienes deseen sincronizar citas externas (EPS, consultorios, oficinas) y recibir notificaciones en Google sin perder trazabilidad.
- En la sección de Perfil de cada rol debe mantenerse `GoogleCalendarProfileCard` con protección contra múltiples clics al desconectar (`disabled={syncing}`), estado de verificación inicial y limpieza automática de mensajes temporales.

## 2. Prohibido agendar o reprogramar reuniones en fechas anteriores a hoy
- **Nunca** se debe permitir agendar ni reprogramar reuniones, citas médicas o sesiones con una fecha anterior al día de hoy (`fecha < hoy` en formato `YYYY-MM-DD`).
- **Frontend:** todo `<input type="date">` destinado a crear, reservar o reprogramar citas, reuniones o sesiones debe llevar `min={todayKey()}` (o `new Date().toLocaleDateString("en-CA")`).
- **Backend:** todo endpoint o acción de servidor que cree o reprograme citas, reuniones o sesiones debe validar `fecha >= today` y responder `400` con un mensaje claro si la fecha es anterior a hoy.
- **Historial permitido:** esta restricción aplica únicamente a **agendar o reprogramar**. Los usuarios **sí** deben poder ver en el calendario y en sus listados todo el historial de citas, sesiones y registros de bitácora anteriores a hoy.

## 3. Diseño estándar de selector de fecha (`DatePickerField`)
- En todos los formularios, modales y calendarios que se creen o modifiquen a partir de ahora en cualquier rol, **no** se debe usar `<input type="date">` nativo del navegador.
- Siempre se debe utilizar el componente `DatePickerField` (`src/components/compartido/DatePickerField.tsx`) con el diseño pastel de la aplicación (`accent="teal"` para cuidador/sanador o `"rose"` para paciente), `minDate={todayKey()}` para agendamiento/reprogramación y `isDateDisabled` cuando aplique disponibilidad del sanador.

