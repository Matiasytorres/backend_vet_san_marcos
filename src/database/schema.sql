-- ===== Categorías =====
CREATE TABLE IF NOT EXISTS categorias (
  id          SERIAL PRIMARY KEY,
  nombre      VARCHAR(30) NOT NULL UNIQUE,
  descripcion VARCHAR(200) NOT NULL DEFAULT '',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE servicios ADD COLUMN IF NOT EXISTS categoria_id INTEGER REFERENCES categorias(id) ON DELETE RESTRICT;

-- Migra las categorías de texto a la tabla (solo corre si la columna vieja todavía existe)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'servicios' AND column_name = 'categoria') THEN
    INSERT INTO categorias (nombre) SELECT DISTINCT categoria FROM servicios ON CONFLICT (nombre) DO NOTHING;
    UPDATE servicios s SET categoria_id = c.id FROM categorias c WHERE c.nombre = s.categoria AND s.categoria_id IS NULL;
    ALTER TABLE servicios ALTER COLUMN categoria_id SET NOT NULL;
    ALTER TABLE servicios DROP COLUMN categoria;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_servicios_categoria ON servicios (categoria_id);

-- ===== Citas: propuesta de otro horario =====
ALTER TABLE citas ADD COLUMN IF NOT EXISTS propuesta_fecha DATE;
ALTER TABLE citas ADD COLUMN IF NOT EXISTS propuesta_hora TIME;
ALTER TABLE citas ADD COLUMN IF NOT EXISTS propuesta_nota VARCHAR(300);

ALTER TABLE citas DROP CONSTRAINT IF EXISTS citas_estado_check;
ALTER TABLE citas ADD CONSTRAINT citas_estado_check
  CHECK (estado IN ('Pendiente', 'Confirmada', 'Propuesta', 'Completada', 'Cancelada'));

ALTER TABLE citas DROP CONSTRAINT IF EXISTS citas_propuesta_check;
ALTER TABLE citas ADD CONSTRAINT citas_propuesta_check
  CHECK ((propuesta_fecha IS NULL) = (propuesta_hora IS NULL));

-- ===== Mascotas: datos de la ficha y eliminación lógica =====
ALTER TABLE mascotas ADD COLUMN IF NOT EXISTS raza VARCHAR(60);
ALTER TABLE mascotas ADD COLUMN IF NOT EXISTS fecha_nacimiento DATE;
ALTER TABLE mascotas ADD COLUMN IF NOT EXISTS peso_kg NUMERIC(5,2) CHECK (peso_kg > 0);
ALTER TABLE mascotas ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE;

-- Un dueño no puede tener dos mascotas activas con el mismo nombre
CREATE UNIQUE INDEX IF NOT EXISTS ux_mascotas_dueno_nombre
  ON mascotas (usuario_id, nombre) WHERE activo;

-- ===== Atenciones clínicas (historial de la ficha) =====
CREATE TABLE IF NOT EXISTS atenciones (
  id              SERIAL PRIMARY KEY,
  mascota_id      INTEGER NOT NULL REFERENCES mascotas(id) ON DELETE RESTRICT,
  registrado_por  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  fecha           DATE NOT NULL,
  motivo          VARCHAR(300) NOT NULL,
  diagnostico     VARCHAR(1000) NOT NULL,
  medicamentos    VARCHAR(500) NOT NULL DEFAULT '',
  tratamiento     VARCHAR(1000) NOT NULL DEFAULT '',
  proximo_control DATE,
  "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (proximo_control IS NULL OR proximo_control >= fecha)
);
CREATE INDEX IF NOT EXISTS ix_atenciones_mascota ON atenciones (mascota_id, fecha DESC);

-- ===== Vacunas =====
CREATE TABLE IF NOT EXISTS vacunas (
  id               SERIAL PRIMARY KEY,
  mascota_id       INTEGER NOT NULL REFERENCES mascotas(id) ON DELETE RESTRICT,
  registrado_por   INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  nombre           VARCHAR(100) NOT NULL,
  fecha_aplicacion DATE NOT NULL,
  proxima_dosis    DATE,
  "createdAt"      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt"      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (proxima_dosis IS NULL OR proxima_dosis > fecha_aplicacion)
);
CREATE INDEX IF NOT EXISTS ix_vacunas_mascota ON vacunas (mascota_id, fecha_aplicacion DESC);

-- ===== Usuarios: teléfono de contacto =====
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS telefono VARCHAR(20);