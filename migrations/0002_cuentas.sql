-- Otras claves que abren un mapa: una por cada dispositivo que entra con Google.
CREATE TABLE accesos (
  id TEXT PRIMARY KEY,               -- SHA-256 de la clave
  mapa TEXT NOT NULL REFERENCES mapas(id) ON DELETE CASCADE,
  creado INTEGER NOT NULL
);
CREATE INDEX accesos_mapa ON accesos(mapa);

CREATE TABLE cuentas (
  id TEXT PRIMARY KEY,               -- SHA-256 del identificador de Google; ni correo ni nombre
  mapa TEXT NOT NULL REFERENCES mapas(id) ON DELETE CASCADE,
  creado INTEGER NOT NULL
);
CREATE INDEX cuentas_mapa ON cuentas(mapa);
