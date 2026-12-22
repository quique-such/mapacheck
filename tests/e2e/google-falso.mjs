// Hace de Google en las pruebas: cambia un código «persona|nonce» por la identidad de esa persona.
import { createServer } from 'node:http'

const base64url = (x) => Buffer.from(JSON.stringify(x)).toString('base64url')

createServer(async (peticion, respuesta) => {
  let cuerpo = ''
  for await (const trozo of peticion) cuerpo += trozo
  const datos = new URLSearchParams(cuerpo)
  const [sub, nonce] = (datos.get('code') ?? '').split('|')
  const identidad = { iss: 'https://accounts.google.com', aud: datos.get('client_id'), sub, nonce, exp: Date.now() / 1000 + 3600 }
  respuesta.setHeader('Content-Type', 'application/json')
  respuesta.end(JSON.stringify({ id_token: `${base64url({})}.${base64url(identidad)}.firma` }))
}).listen(5300)
