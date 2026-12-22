CREATE TABLE cuentas (
  id TEXT PRIMARY KEY,               -- SHA-256 del identificador de Google; ni correo ni nombre
  mapa TEXT NOT NULL REFERENCES mapas(id) ON DELETE CASCADE,
  creado INTEGER NOT NULL
);
CREATE INDEX cuentas_mapa ON cuentas(mapa);

-- Otras claves que abren un mapa: cada dispositivo que lo abre tiene la suya.
CREATE TABLE accesos (
  id TEXT PRIMARY KEY,               -- SHA-256 de la clave
  mapa TEXT NOT NULL REFERENCES mapas(id) ON DELETE CASCADE,
  cuenta TEXT REFERENCES cuentas(id) ON DELETE CASCADE,  -- si se entró con Google; vacía si se abrió con el enlace
  creado INTEGER NOT NULL
);
CREATE INDEX accesos_mapa ON accesos(mapa);
CREATE INDEX accesos_cuenta ON accesos(cuenta);
