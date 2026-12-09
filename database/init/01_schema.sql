
-- ==========================================
-- NEXTPASS - ESQUEMA DE BASE DE DATOS
-- PostgreSQL 18
-- ==========================================

-- 1. USUARIOS
CREATE TABLE usuarios (
    id_usuario BIGSERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    correo VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    rol VARCHAR(20) NOT NULL DEFAULT 'participante',
    fecha_registro TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_usuario_rol CHECK (
        rol IN ('admin', 'organizador', 'participante')
    )
);

-- 2. CATEGORIAS
CREATE TABLE categorias (
    id_categoria BIGSERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE,
    descripcion TEXT
);

-- 3. EVENTOS
CREATE TABLE eventos (
    id_evento BIGSERIAL PRIMARY KEY,
    organizador_id BIGINT NOT NULL
        REFERENCES usuarios(id_usuario),
    categoria_id BIGINT NOT NULL
        REFERENCES categorias(id_categoria),
    titulo VARCHAR(150) NOT NULL,
    descripcion TEXT,
    imagen_url TEXT,
    fecha_inicio TIMESTAMPTZ NOT NULL,
    fecha_fin TIMESTAMPTZ,
    lugar VARCHAR(200) NOT NULL,
    capacidad_total INTEGER NOT NULL,
    cupos_disponibles INTEGER NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'publicado',

    CONSTRAINT chk_evento_capacidad CHECK (
        capacidad_total > 0
        AND cupos_disponibles >= 0
        AND cupos_disponibles <= capacidad_total
    ),

    CONSTRAINT chk_evento_fechas CHECK (
        fecha_fin IS NULL OR fecha_fin > fecha_inicio
    ),

    CONSTRAINT chk_evento_estado CHECK (
        estado IN ('publicado', 'cancelado', 'finalizado')
    )
);

-- 4. INSCRIPCIONES
CREATE TABLE inscripciones (
    id_inscripcion BIGSERIAL PRIMARY KEY,
    evento_id BIGINT NOT NULL
        REFERENCES eventos(id_evento),
    usuario_id BIGINT NOT NULL
        REFERENCES usuarios(id_usuario),
    fecha_inscripcion TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    estado VARCHAR(20) NOT NULL DEFAULT 'confirmada',

    CONSTRAINT uq_inscripcion_usuario_evento
        UNIQUE (evento_id, usuario_id),

    CONSTRAINT chk_inscripcion_estado CHECK (
        estado IN ('confirmada', 'cancelada')
    )
);

-- 5. ENTRADAS DIGITALES
CREATE TABLE entradas (
    id_entrada BIGSERIAL PRIMARY KEY,
    inscripcion_id BIGINT NOT NULL UNIQUE
        REFERENCES inscripciones(id_inscripcion),
    codigo_qr UUID NOT NULL DEFAULT gen_random_uuid()
        UNIQUE,
    fecha_emision TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    estado VARCHAR(20) NOT NULL DEFAULT 'activa',

    CONSTRAINT chk_entrada_estado CHECK (
        estado IN ('activa', 'usada', 'anulada')
    )
);

-- 6. HISTORIAL DE CHECK-IN
CREATE TABLE checkins (
    id_checkin BIGSERIAL PRIMARY KEY,
    entrada_id BIGINT NOT NULL
        REFERENCES entradas(id_entrada),
    fecha_checkin TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resultado VARCHAR(20) NOT NULL,
    validador_id BIGINT NOT NULL
        REFERENCES usuarios(id_usuario),

    CONSTRAINT chk_checkin_resultado CHECK (
        resultado IN ('exitoso', 'rechazado')
    )
);

-- Una entrada solo puede tener un check-in exitoso
CREATE UNIQUE INDEX uq_checkin_exitoso
ON checkins(entrada_id)
WHERE resultado = 'exitoso';

-- 7. AUDITORIA
CREATE TABLE auditoria (
    id_auditoria BIGSERIAL PRIMARY KEY,
    usuario_id BIGINT REFERENCES usuarios(id_usuario),
    accion VARCHAR(100) NOT NULL,
    detalle TEXT,
    ip_origen VARCHAR(45),
    fecha_accion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INDICES PARA CONSULTAS FRECUENTES
CREATE INDEX idx_eventos_organizador
ON eventos(organizador_id);

CREATE INDEX idx_eventos_categoria
ON eventos(categoria_id);

CREATE INDEX idx_eventos_fecha
ON eventos(fecha_inicio);

CREATE INDEX idx_inscripciones_usuario
ON inscripciones(usuario_id);

CREATE INDEX idx_inscripciones_evento
ON inscripciones(evento_id);

CREATE INDEX idx_checkins_entrada
ON checkins(entrada_id);

CREATE INDEX idx_auditoria_fecha
ON auditoria(fecha_accion);
