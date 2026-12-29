-- ============================================================================
-- LOVE HEALS EFFECT APP (LHEAPP V1.0) — Esquema PostgreSQL (Google Cloud SQL)
-- Especializado en: Cáncer de Mama (Célula Familiar Paciente-Cuidador)
-- IA Interna: PONO (Resumen y trazabilidad hacia los Sanadores)
-- ============================================================================

-- 1. TABLA: usuarios (Credenciales y Roles)
-- Roles: 'paciente' | 'cuidador' | 'sanador' (Omar & Kelsey en V1) | 'admin'
CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(255) NOT NULL,
    correo VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    telefono VARCHAR(60) DEFAULT '',
    rol VARCHAR(30) NOT NULL CHECK (rol IN ('paciente', 'cuidador', 'sanador', 'admin')),
    nivel_suscripcion VARCHAR(20) NOT NULL DEFAULT 'gratuita' CHECK (nivel_suscripcion IN ('gratuita', 'pagada')),
    idioma_preferido VARCHAR(5) NOT NULL DEFAULT 'en' CHECK (idioma_preferido IN ('es', 'en')),
    estado VARCHAR(30) NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'pendiente_activacion', 'inactivo')),
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. TABLA: ficha_paciente (Eje Central — Célula Familiar 1 a 1)
-- Todo gira alrededor de la paciente. 'nombre_familia' asocia la célula Paciente-Cuidador.
CREATE TABLE IF NOT EXISTS ficha_paciente (
    id SERIAL PRIMARY KEY,
    nombre_familia VARCHAR(150) NOT NULL DEFAULT 'Familia Love Heals',
    paciente_usuario_id INT UNIQUE REFERENCES usuarios(id) ON DELETE SET NULL,
    cuidador_usuario_id INT UNIQUE REFERENCES usuarios(id) ON DELETE SET NULL,
    nombre_paciente VARCHAR(255) NOT NULL,
    correo_invitacion_paciente VARCHAR(255) DEFAULT '',
    correo_invitacion_cuidador VARCHAR(255) DEFAULT '',
    etapa_actual VARCHAR(50) NOT NULL DEFAULT 'diagnostico'
        CHECK (etapa_actual IN ('diagnostico', 'tratamiento_activo', 'cirugia_recuperacion', 'post_tratamiento')),
    historia_medica TEXT DEFAULT '',
    alergias TEXT DEFAULT '',
    datos_nutricionales TEXT DEFAULT '',
    suplementos JSONB DEFAULT '[]'::jsonb,
    resultados_laboratorio JSONB DEFAULT '[]'::jsonb,
    medicamentos_y_horarios JSONB DEFAULT '[]'::jsonb, -- Dosis, indicaciones, contraindicaciones y horarios
    citas_medicas JSONB DEFAULT '[]'::jsonb,           -- Planificador de citas, controles y chequeos
    documentos_oncologo JSONB DEFAULT '[]'::jsonb,     -- Recetas, notas y estudios digitalizados
    contactos_personales JSONB DEFAULT '[]'::jsonb,    -- Directorio básico de contactos personales
    bienestar_diario JSONB DEFAULT '{}'::jsonb,        -- Check-in diario: ánimo, hábitos y agua por fecha
    bitacora_clinica JSONB DEFAULT '[]'::jsonb,        -- Línea de tiempo del proceso: síntomas, citas, procedimientos, medicinas...
    resumen_ia_pono TEXT DEFAULT '',                   -- Resumen interno generado por PONO para sanadores
    resumen_ia_actualizado_en TIMESTAMP WITH TIME ZONE,
    traducciones JSONB NOT NULL DEFAULT '{}'::jsonb,   -- Traducciones por idioma { "en": {...}, "es": {...} }
    registrado_por VARCHAR(30) DEFAULT 'paciente' CHECK (registrado_por IN ('paciente', 'cuidador')),
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. TABLA: ficha_cuidador (Perfil propio del Cuidador)
CREATE TABLE IF NOT EXISTS ficha_cuidador (
    id SERIAL PRIMARY KEY,
    cuidador_usuario_id INT UNIQUE NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    ficha_paciente_id INT NOT NULL REFERENCES ficha_paciente(id) ON DELETE CASCADE,
    relacion_familiar VARCHAR(100) NOT NULL DEFAULT '',
    nivel_experiencia VARCHAR(80) DEFAULT 'Inicial',
    habitos_autocuidado TEXT DEFAULT '',
    horarios_disponibles TEXT DEFAULT '',
    areas_de_interes TEXT DEFAULT '',
    bienestar_diario JSONB DEFAULT '{}'::jsonb,        -- Check-in diario del cuidador: ánimo y autocuidado
    traducciones JSONB NOT NULL DEFAULT '{}'::jsonb,   -- Traducciones por idioma { "en": {...}, "es": {...} }
    estado_vinculo VARCHAR(30) DEFAULT 'vinculado' CHECK (estado_vinculo IN ('pendiente', 'vinculado')),
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. TABLA: sanadores_y_contenidos (Fase 1: Omar y Kelsey)
-- Guarda el perfil del sanador (short bio, tarifario, disponibilidad) y sus contenidos gratuitos
-- (guías, audios de meditación, musicoterapia, videos BAM, podcasts, libros, workshops).
CREATE TABLE IF NOT EXISTS sanadores_y_contenidos (
    id SERIAL PRIMARY KEY,
    sanador_usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo_registro VARCHAR(30) NOT NULL CHECK (tipo_registro IN ('perfil_sanador', 'contenido', 'workshop')),
    -- Campos de perfil del sanador
    especialidad VARCHAR(150) DEFAULT '',
    short_bio_es TEXT DEFAULT '',
    short_bio_en TEXT DEFAULT '',
    tarifa_hora_usd NUMERIC(10, 2) DEFAULT 0.00,
    modalidades VARCHAR(30) DEFAULT 'ambas' CHECK (modalidades IN ('online', 'presencial', 'ambas')),
    disponibilidad_horaria JSONB DEFAULT '{}'::jsonb,
    es_sanador_interno BOOLEAN DEFAULT TRUE,         -- TRUE para Omar y Kelsey en V1
    -- Campos de contenido o workshop
    tipo_contenido VARCHAR(40) DEFAULT 'video_bam'
        CHECK (tipo_contenido IN (
            'guia_autocuidado', 'meditacion_audio', 'musicoterapia',
            'video_bam', 'podcast', 'libro', 'libro_pdf', 'guia_pdf',
            'spotify', 'tapping_eft', 'academia_lhe', 'workshop', 'love_circle'
        )),
    titulo_es VARCHAR(255) DEFAULT '',
    titulo_en VARCHAR(255) DEFAULT '',
    descripcion_es TEXT DEFAULT '',
    descripcion_en TEXT DEFAULT '',
    media_url TEXT DEFAULT '',                         -- YouTube (no listado), Vimeo, Spotify o PDF
    imagen_url TEXT DEFAULT '',
    duracion VARCHAR(60) DEFAULT '',
    nivel VARCHAR(80) DEFAULT '',
    etiquetas_emocionales JSONB NOT NULL DEFAULT '[]'::jsonb, -- Estados emocionales de la paciente para PONO IA
    fecha_evento TIMESTAMP WITH TIME ZONE,             -- Para Workshops / Love Circles sin cruce de horarios
    publico_objetivo VARCHAR(30) DEFAULT 'ambos' CHECK (publico_objetivo IN ('paciente', 'cuidador', 'ambos')),
    es_gratuito BOOLEAN DEFAULT TRUE,
    costo_usd NUMERIC(10, 2) DEFAULT 0.00,
    estado VARCHAR(20) DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. TABLA: citas_y_bitacora_sanador (Booking, Sesiones y Trazabilidad Post-Sesión)
CREATE TABLE IF NOT EXISTS citas_y_bitacora_sanador (
    id SERIAL PRIMARY KEY,
    ficha_paciente_id INT NOT NULL REFERENCES ficha_paciente(id) ON DELETE CASCADE,
    sanador_usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    reservado_por_usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    asistente_rol VARCHAR(30) DEFAULT 'paciente' CHECK (asistente_rol IN ('paciente', 'cuidador', 'ambos')),
    modalidad VARCHAR(30) NOT NULL CHECK (modalidad IN ('online', 'presencial')),
    fecha_sesion TIMESTAMP WITH TIME ZONE NOT NULL,
    es_sesion_gratuita_mensual BOOLEAN DEFAULT FALSE,  -- 1 sesión mensual gratuita de coaching
    enlace_o_lugar TEXT DEFAULT '',
    estado_cita VARCHAR(30) DEFAULT 'programada' CHECK (estado_cita IN ('programada', 'reprogramada', 'completada', 'cancelada')),
    -- Bitácora Post-Sesión y Audio a Texto / Transcripción
    estado_observado_paciente TEXT DEFAULT '',
    patrones_detectados TEXT DEFAULT '',
    recomendaciones_dadas TEXT DEFAULT '',
    archivo_adjunto_url TEXT DEFAULT '',               -- Archivo Word, PDF o Audio subido
    transcripcion_o_notas TEXT DEFAULT '',             -- Texto transcrito que alimenta a PONO IA
    traducciones JSONB NOT NULL DEFAULT '{}'::jsonb,   -- Traducciones por idioma { "en": {...}, "es": {...} }
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. TABLA: pagos_y_suscripciones ($10 USD/mes por familia + sesiones individuales)
CREATE TABLE IF NOT EXISTS pagos_y_suscripciones (
    id SERIAL PRIMARY KEY,
    ficha_paciente_id INT REFERENCES ficha_paciente(id) ON DELETE SET NULL,
    usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo_pago VARCHAR(40) NOT NULL CHECK (tipo_pago IN ('suscripcion_familiar', 'sesion_sanador', 'workshop_presencial')),
    monto_usd NUMERIC(10, 2) NOT NULL,
    fee_plataforma_usd NUMERIC(10, 2) DEFAULT 0.00,
    referencia_pasarela VARCHAR(255) DEFAULT '',
    estado_pago VARCHAR(30) NOT NULL DEFAULT 'pendiente' CHECK (estado_pago IN ('pendiente', 'completado', 'fallido', 'reembolsado')),
    periodo_fin TIMESTAMP WITH TIME ZONE,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. TABLA: tickets_feedback (Sistema de Tickets / Reporte de Bugs y Mejoras)
CREATE TABLE IF NOT EXISTS tickets_feedback (
    id SERIAL PRIMARY KEY,
    usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    rol_usuario VARCHAR(30) DEFAULT 'paciente',
    tipo VARCHAR(30) NOT NULL DEFAULT 'feedback' CHECK (tipo IN ('bug', 'mejora', 'soporte', 'feedback')),
    asunto VARCHAR(255) NOT NULL,
    descripcion TEXT NOT NULL,
    estado VARCHAR(30) NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto', 'en_revision', 'resuelto')),
    respuesta_admin TEXT DEFAULT '',
    traducciones JSONB NOT NULL DEFAULT '{}'::jsonb,   -- Traducciones por idioma { "en": {...}, "es": {...} }
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. TABLA: web_cms (Configuración de idiomas y bloques editables de la Landing Page / Sitio Web)
-- Una sola tabla extensible sin ALTER TABLE para futuros idiomas:
--   * Fila clave = '__config__': define idioma_defecto ('en') e idiomas_activos en datos_compartidos.
--   * Filas de bloques ('hero', 'marquee', 'story', 'team', 'library', 'bitacora', 'navbar', 'footer', 'seo', 'login', 'register', 'recover'):
--       - datos_compartidos: JSONB con imágenes, videos, visibilidad, enlaces, íconos.
--       - traducciones: JSONB indexado por idioma { "en": { ... }, "es": { ... } }.
CREATE TABLE IF NOT EXISTS web_cms (
    id SERIAL PRIMARY KEY,
    clave VARCHAR(60) UNIQUE NOT NULL,
    idioma_defecto VARCHAR(10) NOT NULL DEFAULT 'en',
    datos_compartidos JSONB NOT NULL DEFAULT '{}'::jsonb,
    traducciones JSONB NOT NULL DEFAULT '{}'::jsonb,
    idioma_ultima_edicion VARCHAR(10) DEFAULT 'en',
    actualizado_por VARCHAR(150) DEFAULT '',
    actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Configuración inicial del idioma nativo ('en') e idiomas habilitados ('en', 'es')
INSERT INTO web_cms (clave, idioma_defecto, datos_compartidos, traducciones, idioma_ultima_edicion, actualizado_por)
VALUES (
    '__config__',
    'en',
    '{"idiomas_activos": ["en", "es"]}'::jsonb,
    '{"en": {"nombre": "English"}, "es": {"nombre": "Español"}}'::jsonb,
    'en',
    'system'
)
ON CONFLICT (clave) DO NOTHING;

-- Índices para consultas rápidas
CREATE INDEX IF NOT EXISTS idx_ficha_paciente_usuario ON ficha_paciente(paciente_usuario_id);
CREATE INDEX IF NOT EXISTS idx_ficha_paciente_cuidador ON ficha_paciente(cuidador_usuario_id);
CREATE INDEX IF NOT EXISTS idx_sanadores_usuario ON sanadores_y_contenidos(sanador_usuario_id, tipo_registro);
CREATE INDEX IF NOT EXISTS idx_bitacora_paciente ON citas_y_bitacora_sanador(ficha_paciente_id, fecha_sesion DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_estado ON tickets_feedback(estado, creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_web_cms_clave ON web_cms(clave);
ALTER TABLE web_cms ENABLE ROW LEVEL SECURITY;


-- Migración para bases ya creadas (ejecutar una vez en el SQL Editor de Supabase):
ALTER TABLE usuarios ALTER COLUMN idioma_preferido SET DEFAULT 'en';
ALTER TABLE ficha_paciente ADD COLUMN IF NOT EXISTS bienestar_diario JSONB DEFAULT '{}'::jsonb;
ALTER TABLE ficha_cuidador ADD COLUMN IF NOT EXISTS bienestar_diario JSONB DEFAULT '{}'::jsonb;
ALTER TABLE ficha_paciente ADD COLUMN IF NOT EXISTS bitacora_clinica JSONB DEFAULT '[]'::jsonb;
ALTER TABLE ficha_paciente ADD COLUMN IF NOT EXISTS traducciones JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE ficha_cuidador ADD COLUMN IF NOT EXISTS traducciones JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE citas_y_bitacora_sanador ADD COLUMN IF NOT EXISTS traducciones JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE tickets_feedback ADD COLUMN IF NOT EXISTS traducciones JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE sanadores_y_contenidos ADD COLUMN IF NOT EXISTS etiquetas_emocionales JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_contenidos_etiquetas_emocionales ON sanadores_y_contenidos USING GIN (etiquetas_emocionales);

-- 9. TABLA: mensajes_chat_hilos (Conversaciones 1 a 1 y sala comunitaria del Messenger interno)
CREATE TABLE IF NOT EXISTS mensajes_chat_hilos (
    id SERIAL PRIMARY KEY,
    thread_key VARCHAR(140) UNIQUE NOT NULL,
    participants JSONB NOT NULL DEFAULT '[]'::jsonb,
    messages JSONB NOT NULL DEFAULT '[]'::jsonb,
    last_read_by JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_mensajes_chat_thread_key ON mensajes_chat_hilos(thread_key);
ALTER TABLE mensajes_chat_hilos ENABLE ROW LEVEL SECURITY;

-- 10. TABLA: mensajes_chat (1 fila por cada mensaje, escalable e indexado por hilo y fecha)
CREATE TABLE IF NOT EXISTS mensajes_chat (
    id BIGSERIAL PRIMARY KEY,
    message_uid VARCHAR(64) UNIQUE NOT NULL,
    thread_key VARCHAR(140) NOT NULL REFERENCES mensajes_chat_hilos(thread_key) ON DELETE CASCADE,
    sender_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    sender_name VARCHAR(160) NOT NULL,
    sender_role VARCHAR(30) NOT NULL,
    texto TEXT NOT NULL,
    idioma_origen VARCHAR(5) DEFAULT 'es',
    traducciones JSONB NOT NULL DEFAULT '{}'::jsonb,
    link TEXT DEFAULT '',
    booking_card JSONB,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_mensajes_chat_thread_fecha ON mensajes_chat(thread_key, creado_en ASC);
ALTER TABLE mensajes_chat ENABLE ROW LEVEL SECURITY;

-- 11. TABLA UNIFICADA: rutinas_bienestar_paciente (Medicamentos, Suplementos y Body Movements)
-- Diseño escalable para miles de usuarios: 1 sola tabla indexada por ficha y categoría.
CREATE TABLE IF NOT EXISTS rutinas_bienestar_paciente (
    id BIGSERIAL PRIMARY KEY,
    ficha_paciente_id INT NOT NULL REFERENCES ficha_paciente(id) ON DELETE CASCADE,
    paciente_usuario_id INT REFERENCES usuarios(id) ON DELETE CASCADE,
    categoria VARCHAR(30) NOT NULL CHECK (categoria IN ('medicamento', 'suplemento', 'movimiento')),
    nombre VARCHAR(255) NOT NULL,
    dosis_o_meta VARCHAR(150) DEFAULT '',
    indicaciones TEXT DEFAULT '',
    frecuencia VARCHAR(60) DEFAULT '1_vez',
    horarios JSONB NOT NULL DEFAULT '["08:00 AM"]'::jsonb,
    repeticion VARCHAR(30) DEFAULT 'todos' CHECK (repeticion IN ('todos', 'dias_semana', 'por_dias')),
    dias_semana JSONB NOT NULL DEFAULT '[]'::jsonb,
    fecha_inicio DATE,
    duracion_dias INT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rutinas_bienestar_ficha_cat
    ON rutinas_bienestar_paciente(ficha_paciente_id, categoria, activo);
CREATE INDEX IF NOT EXISTS idx_rutinas_bienestar_usuario
    ON rutinas_bienestar_paciente(paciente_usuario_id, categoria);
ALTER TABLE rutinas_bienestar_paciente ENABLE ROW LEVEL SECURITY;

-- 12. TABLA: bienestar_diario_registros (Historial ilimitado de ánimo, hidratación, sueño y checks)
CREATE TABLE IF NOT EXISTS bienestar_diario_registros (
    id BIGSERIAL PRIMARY KEY,
    ficha_paciente_id INT NOT NULL REFERENCES ficha_paciente(id) ON DELETE CASCADE,
    paciente_usuario_id INT REFERENCES usuarios(id) ON DELETE CASCADE,
    fecha DATE NOT NULL,
    mood VARCHAR(50) DEFAULT '',
    water INT NOT NULL DEFAULT 0,
    litros NUMERIC(4, 2) NOT NULL DEFAULT 0,
    sleep_hours NUMERIC(4, 1) DEFAULT NULL,
    sleep_goal NUMERIC(4, 1) NOT NULL DEFAULT 8.0,
    habits_checks JSONB NOT NULL DEFAULT '{}'::jsonb,
    practicas JSONB NOT NULL DEFAULT '[]'::jsonb,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (ficha_paciente_id, fecha)
);

CREATE INDEX IF NOT EXISTS idx_bienestar_diario_ficha_fecha
    ON bienestar_diario_registros(ficha_paciente_id, fecha DESC);
ALTER TABLE bienestar_diario_registros ENABLE ROW LEVEL SECURITY;

-- 13. TABLA: notas_bienestar_paciente (Wellness Journal: notas, emociones y momentos memorables para Pono)
CREATE TABLE IF NOT EXISTS notas_bienestar_paciente (
    id BIGSERIAL PRIMARY KEY,
    ficha_paciente_id INT NOT NULL REFERENCES ficha_paciente(id) ON DELETE CASCADE,
    usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    autor_rol VARCHAR(30) NOT NULL DEFAULT 'paciente' CHECK (autor_rol IN ('paciente', 'cuidador')),
    autor_nombre VARCHAR(160) DEFAULT '',
    estado_animo VARCHAR(40) DEFAULT '',
    estado_animo_etiqueta VARCHAR(80) DEFAULT '',
    contenido TEXT NOT NULL,
    etiquetas JSONB NOT NULL DEFAULT '[]'::jsonb,
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    es_momento_positivo BOOLEAN NOT NULL DEFAULT TRUE,
    traducciones JSONB NOT NULL DEFAULT '{}'::jsonb,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notas_bienestar_ficha_fecha
    ON notas_bienestar_paciente(ficha_paciente_id, fecha DESC, creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_notas_bienestar_ficha_animo
    ON notas_bienestar_paciente(ficha_paciente_id, estado_animo, es_momento_positivo);
ALTER TABLE notas_bienestar_paciente ENABLE ROW LEVEL SECURITY;
