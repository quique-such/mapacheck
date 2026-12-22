CREATE TABLE mapas (
  id TEXT PRIMARY KEY,               -- SHA-256 de la clave privada; la clave no se guarda
  publico TEXT UNIQUE,               -- código del enlace de solo lectura, si está activado
  marcas TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  creado INTEGER NOT NULL,
  cambiado INTEGER NOT NULL
);
