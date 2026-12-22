const FORMATO = /^[\w-]{22}$/

/** 128 bits en base64url. Vale para la clave privada y para el código del enlace público. */
export const esClave = (x: unknown): x is string => typeof x === 'string' && FORMATO.test(x)
