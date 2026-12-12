-- DDL PostgreSQL 16 — Práctica Confianza (Cuidadores de la Confianza 2.0)
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TABLE IF NOT EXISTS entidad (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL,
  umbral_certificacion NUMERIC(4,2) NOT NULL DEFAULT 0.10,
  satisfaccion_ciudadana_oficial NUMERIC(5,2)
);

CREATE TABLE IF NOT EXISTS cuidador (
  id TEXT PRIMARY KEY,
  correo TEXT UNIQUE NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('cuidador', 'lider_entidad', 'direccion_calidad')),
  entidad_id TEXT NOT NULL REFERENCES entidad(id),
  cargo TEXT NOT NULL,
  canal TEXT NOT NULL CHECK (canal IN ('telefonico', 'presencial', 'chat')),
  vinculacion TEXT NOT NULL CHECK (vinculacion IN ('planta', 'contrato')),
  consentimiento BOOLEAN NOT NULL DEFAULT FALSE,
  sesiones_programa INT NOT NULL DEFAULT 0,
  certificaciones_previas INT NOT NULL DEFAULT 0,
  certificado_este_anio BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_alta TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS caso (
  id TEXT PRIMARY KEY,
  ficha JSONB NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('borrador', 'aprobado')) DEFAULT 'aprobado',
  entidad_id TEXT REFERENCES entidad(id)
);

-- Tabla efímera para mantener la API stateless y cumplir Ley 1581:
-- se elimina inmediatamente al cerrar la práctica o al vencer expira_el.
CREATE TABLE IF NOT EXISTS sesion_activa (
  id TEXT PRIMARY KEY,
  cuidador_id TEXT NOT NULL REFERENCES cuidador(id),
  caso_id TEXT NOT NULL REFERENCES caso(id),
  turnos JSONB NOT NULL,
  emocion_actual INT NOT NULL CHECK (emocion_actual BETWEEN 0 AND 10),
  iniciada_el TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expira_el TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS practica (
  id TEXT PRIMARY KEY,
  cuidador_id TEXT NOT NULL REFERENCES cuidador(id),
  caso_id TEXT NOT NULL REFERENCES caso(id),
  puntaje_hacer INT NOT NULL CHECK (puntaje_hacer BETWEEN 0 AND 4),
  puntaje_contener INT NOT NULL CHECK (puntaje_contener BETWEEN 0 AND 4),
  puntaje_solucionar INT NOT NULL CHECK (puntaje_solucionar BETWEEN 0 AND 4),
  puntaje_reaccionar INT NOT NULL CHECK (puntaje_reaccionar BETWEEN 0 AND 4),
  emocion_inicial INT NOT NULL,
  emocion_final INT NOT NULL,
  tope_lenguaje_claro BOOLEAN NOT NULL DEFAULT FALSE,
  rubrica_version TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  fecha TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pulso (
  id TEXT PRIMARY KEY,
  cuidador_id TEXT NOT NULL REFERENCES cuidador(id),
  valor INT NOT NULL CHECK (valor BETWEEN 1 AND 5),
  momento TEXT NOT NULL CHECK (momento IN ('antes', 'despues')),
  fecha TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recordacion_90d (
  id TEXT PRIMARY KEY,
  cuidador_id TEXT NOT NULL REFERENCES cuidador(id),
  pregunta TEXT NOT NULL,
  opcion_correcta TEXT NOT NULL,
  programada_para TIMESTAMPTZ NOT NULL,
  respondida_el TIMESTAMPTZ,
  acerto BOOLEAN
);

CREATE TABLE IF NOT EXISTS evento (
  id TEXT PRIMARY KEY,
  cuidador_id TEXT NOT NULL REFERENCES cuidador(id),
  tipo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  fecha TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  datos JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS wiki_doc (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  contenido TEXT NOT NULL,
  fuente TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('borrador', 'aprobado')) DEFAULT 'aprobado',
  revisado_el TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  busqueda_tsv TSVECTOR GENERATED ALWAYS AS (
    to_tsvector('spanish', coalesce(titulo, '') || ' ' || coalesce(contenido, ''))
  ) STORED
);

CREATE INDEX IF NOT EXISTS idx_wiki_busqueda_tsv ON wiki_doc USING GIN (busqueda_tsv);
CREATE INDEX IF NOT EXISTS idx_evento_cuidador_fecha ON evento (cuidador_id, fecha DESC);
