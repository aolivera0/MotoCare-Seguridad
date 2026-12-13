/**
 * RNF-07 · Escapa un texto para insertarlo en HTML (contenido o atributo entre comillas).
 * Los nombres y descripciones los escriben los usuarios: sin escaparlos, un nombre como
 * `<a href="https://sitio-falso">` se convertiría en un enlace dentro de un correo oficial.
 */
export const escapeHtml = (valor: unknown): string =>
  String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
