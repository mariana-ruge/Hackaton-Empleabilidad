-- Práctica Confianza · esquema mínimo (sección 7 del plan)
-- Datos mínimos (Ley 1581): sin nombres reales y sin conversaciones; solo puntajes.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE entidad (
  id      SERIAL PRIMARY KEY,
  nombre  TEXT NOT NULL,
  tipo    TEXT NOT NULL
);

CREATE TABLE cuidador (
  id                    SERIAL PRIMARY KEY,
  entidad_id            INT  NOT NULL REFERENCES entidad(id),
  alias                 TEXT NOT NULL,               -- seudónimo; el nombre real vive en Entra ID
  cargo                 TEXT NOT NULL,
  canal                 TEXT NOT NULL CHECK (canal IN ('telefonico', 'presencial', 'chat')),
  rol                   TEXT NOT NULL DEFAULT 'cuidador'
                          CHECK (rol IN ('cuidador', 'lider_entidad', 'direccion_calidad')),
  consentimiento        BOOLEAN NOT NULL DEFAULT FALSE,
  consentimiento_fecha  TIMESTAMPTZ,
  fecha_alta            DATE NOT NULL DEFAULT CURRENT_DATE,
  usuario_demo          TEXT UNIQUE                  -- ingreso simulado (x-demo-user); NULL en producción
);
CREATE INDEX idx_cuidador_entidad ON cuidador (entidad_id);

CREATE TABLE curso (
  id      SERIAL PRIMARY KEY,
  nombre  TEXT NOT NULL,
  eje     TEXT NOT NULL CHECK (eje IN ('hacer', 'contener', 'solucionar', 'reaccionar'))
);

-- Línea de tiempo: todo lo que le pasa a un cuidador es un evento.
-- tipos: sesion_programa, prueba, practica, pulso, recordacion, nivel, certificacion, acceso, consulta
CREATE TABLE evento (
  id           BIGSERIAL PRIMARY KEY,
  cuidador_id  INT  NOT NULL REFERENCES cuidador(id),
  tipo         TEXT NOT NULL,
  fecha        TIMESTAMPTZ NOT NULL DEFAULT now(),
  datos        JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX idx_evento_cuidador_fecha ON evento (cuidador_id, fecha DESC);
CREATE INDEX idx_evento_tipo_fecha ON evento (tipo, fecha);

-- Fichas de casos: las escribe el equipo de contenido, no la IA
CREATE TABLE caso (
  id              TEXT PRIMARY KEY,
  ficha           JSONB NOT NULL,
  prueba          JSONB,                               -- transcripciones buena / mala
  estado          TEXT NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'aprobado')),
  entidad_id      INT REFERENCES entidad(id),          -- NULL = caso común a todas
  actualizado_el  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Contenido editorial (retos, cápsulas, cursos, diagnóstico, recordación, plantillas de voz y directorio
-- de instituciones). Se siembra desde content/ al arrancar; un ítem solo se reemplaza si cambió en el
-- archivo (hash_archivo), así lo editado en la base se conserva.
CREATE TABLE contenido_item (
  tipo            TEXT NOT NULL,
  id              TEXT NOT NULL,
  orden           INT  NOT NULL DEFAULT 0,
  datos           JSONB NOT NULL,
  hash_archivo    TEXT,
  actualizado_el  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tipo, id)
);

-- Casos del simulador por voz (otro formato de ficha). Se cargan de content/casos/casos.json al arrancar
-- sin pisar los existentes; los creados desde la pantalla de voz tienen id custom-*.
CREATE TABLE caso_voz (
  id      TEXT PRIMARY KEY,
  ficha   JSONB NOT NULL,
  estado  TEXT NOT NULL DEFAULT 'aprobado' CHECK (estado IN ('borrador', 'aprobado')),
  orden   INT  NOT NULL DEFAULT 0,
  creado  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Resultado de una práctica: solo puntajes, nunca la conversación
CREATE TABLE practica (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cuidador_id     INT  NOT NULL REFERENCES cuidador(id),
  caso_id         TEXT NOT NULL,
  hacer           SMALLINT NOT NULL CHECK (hacer BETWEEN 0 AND 4),
  contener        SMALLINT NOT NULL CHECK (contener BETWEEN 0 AND 4),
  solucionar      SMALLINT NOT NULL CHECK (solucionar BETWEEN 0 AND 4),
  reaccionar      SMALLINT NOT NULL CHECK (reaccionar BETWEEN 0 AND 4),
  xp              INT NOT NULL DEFAULT 0,
  xp_ejes         JSONB NOT NULL DEFAULT '{}'::jsonb,
  rubrica_version TEXT NOT NULL DEFAULT 'rubrica-v1.0',
  proveedor_ia    TEXT NOT NULL DEFAULT 'demo',
  detalle         JSONB NOT NULL DEFAULT '{}'::jsonb,   -- simulador por voz: emoción final, tope de lenguaje claro
  fecha           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_practica_cuidador_fecha ON practica (cuidador_id, fecha DESC);

-- Pulso: pregunta de experiencia de la sesión (no es un test de salud mental, SST)
CREATE TABLE pulso (
  id           BIGSERIAL PRIMARY KEY,
  cuidador_id  INT NOT NULL REFERENCES cuidador(id),
  valor        SMALLINT NOT NULL CHECK (valor BETWEEN 1 AND 5),
  momento      TEXT NOT NULL CHECK (momento IN ('antes', 'despues')),
  fecha        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_pulso_fecha ON pulso (fecha);

CREATE TABLE certificacion (
  id           BIGSERIAL PRIMARY KEY,
  cuidador_id  INT NOT NULL REFERENCES cuidador(id),
  anio         INT NOT NULL,
  fecha        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cuidador_id, anio)
);

-- Pregunta de recordación a los 90 días
CREATE TABLE recordacion_respuesta (
  id           BIGSERIAL PRIMARY KEY,
  cuidador_id  INT  NOT NULL REFERENCES cuidador(id),
  pregunta_id  TEXT NOT NULL,
  correcta     BOOLEAN NOT NULL,
  fecha        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cuidador_id, pregunta_id)
);

-- Retos asignados por el líder de entidad (CUIDA Gestión). El estado se calcula:
-- un caso se cumple con una práctica posterior; una cápsula, con su evento 'capsula'.
CREATE TABLE asignacion (
  id            BIGSERIAL PRIMARY KEY,
  cuidador_id   INT  NOT NULL REFERENCES cuidador(id),
  asignado_por  INT  NOT NULL REFERENCES cuidador(id),
  tipo          TEXT NOT NULL CHECK (tipo IN ('caso', 'capsula')),
  ref_id        TEXT NOT NULL,
  titulo        TEXT NOT NULL,
  fecha         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_asignacion_cuidador ON asignacion (cuidador_id, fecha DESC);

-- Registro de cada CSV subido (asistencia o pruebas). El archivo no se guarda: solo quién lo
-- subió, cuándo y el resultado. Cada evento importado lleva datos.carga_id para rastrearlo.
CREATE TABLE carga (
  id            BIGSERIAL PRIMARY KEY,
  tipo          TEXT NOT NULL CHECK (tipo IN ('asistencia', 'pruebas')),
  archivo       TEXT NOT NULL,
  usuario_id    INT  REFERENCES cuidador(id),
  fecha         TIMESTAMPTZ NOT NULL DEFAULT now(),
  filas         INT  NOT NULL DEFAULT 0,
  insertadas    INT  NOT NULL DEFAULT 0,
  duplicadas    INT  NOT NULL DEFAULT 0,               -- ya existían (mismo servidor, tipo, día y curso)
  rechazadas    INT  NOT NULL DEFAULT 0,               -- no pasaron la validación
  certificados  INT  NOT NULL DEFAULT 0,
  errores       JSONB NOT NULL DEFAULT '[]'::jsonb      -- primeros 100 errores por fila
);
CREATE INDEX idx_carga_fecha ON carga (fecha DESC);

-- Wiki: solo el contenido "aprobado" alimenta al asistente
CREATE TABLE wiki_doc (
  id           TEXT PRIMARY KEY,
  titulo       TEXT NOT NULL,
  contenido    TEXT NOT NULL,
  fuente       TEXT NOT NULL,
  etiquetas    TEXT[] NOT NULL DEFAULT '{}',
  estado       TEXT NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'aprobado')),
  entidad_id   INT REFERENCES entidad(id),
  revisado_el  DATE,
  tsv          TSVECTOR GENERATED ALWAYS AS (
                 to_tsvector('spanish', coalesce(titulo, '') || ' ' || coalesce(contenido, ''))
               ) STORED
);
CREATE INDEX idx_wiki_tsv ON wiki_doc USING GIN (tsv);
