-- Mascotas: datos de la ficha y eliminación lógica
ALTER TABLE mascotas ADD COLUMN IF NOT EXISTS raza VARCHAR(60);
ALTER TABLE mascotas ADD COLUMN IF NOT EXISTS fecha_nacimiento DATE;
ALTER TABLE mascotas ADD COLUMN IF NOT EXISTS peso_kg NUMERIC(5,2) CHECK (peso_kg > 0);
ALTER TABLE mascotas ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE;

-- Un dueño no puede tener dos mascotas activas con el mismo nombre
CREATE UNIQUE INDEX IF NOT EXISTS ux_mascotas_dueno_nombre
  ON mascotas (usuario_id, nombre) WHERE activo;

-- Atenciones clínicas (historial de la ficha)
CREATE TABLE IF NOT EXISTS atenciones (
  id              SERIAL PRIMARY KEY,
  mascota_id      INTEGER NOT NULL REFERENCES mascotas(id) ON DELETE RESTRICT,
  registrado_por  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  fecha           DATE NOT NULL,
  motivo          VARCHAR(300) NOT NULL,
  diagnostico     VARCHAR(1000) NOT NULL,
  medicamentos    VARCHAR(500) NOT NULL DEFAULT '',
  proximo_control DATE,
  "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (proximo_control IS NULL OR proximo_control >= fecha)
);
CREATE INDEX IF NOT EXISTS ix_atenciones_mascota ON atenciones (mascota_id, fecha DESC);

-- Vacunas 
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