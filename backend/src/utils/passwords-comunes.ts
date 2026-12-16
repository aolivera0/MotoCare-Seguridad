/**
 * RNF-02 · Contraseñas comunes.
 *
 * La política de composición (mayúscula, minúscula, número y símbolo) deja pasar las
 * contraseñas que más se prueban en un ataque de diccionario: Password123!, P@ssw0rd2024,
 * Contraseña1*, Admin2026#... Todas son una palabra conocida con adornos alrededor.
 *
 * Por eso se compara la palabra «base», no la contraseña literal: se quitan los números y
 * símbolos del principio y del final, se deshacen las sustituciones típicas (@→a, 0→o, 3→e,
 * $→s…) y se quitan tildes. Si lo que queda es una palabra de la lista, se rechaza.
 */

/** Palabras base de las listas de contraseñas más filtradas, más las propias de este sitio. */
const BASES_COMUNES = new Set([
  // Listas públicas de contraseñas filtradas (en inglés)
  'password', 'passw', 'pass', 'passwd', 'qwerty', 'qwertyuiop', 'qwertyui', 'asdf', 'asdfgh', 'asdfghjkl',
  'zxcvbn', 'zxcvbnm', 'qazwsx', 'abc', 'abcd', 'abcde', 'abcdef', 'abcdefg', 'abcdefgh', 'admin',
  'administrator', 'root', 'user', 'test', 'welcome', 'letmein', 'iloveyou', 'monkey', 'dragon',
  'master', 'login', 'hello', 'secret', 'sunshine', 'princess', 'football', 'baseball', 'superman',
  'batman', 'starwars', 'trustno', 'changeme', 'default', 'shadow', 'michael', 'pokemon', 'freedom',
  'whatever', 'computer', 'internet', 'summer', 'winter', 'spring', 'autumn',
  // Equivalentes en español
  'contrasena', 'clave', 'miclave', 'micontrasena', 'administrador', 'usuario', 'prueba', 'bienvenido',
  'bienvenida', 'hola', 'holamundo', 'secreto', 'teamo', 'amor', 'futbol', 'cambiame', 'colombia',
  'bogota', 'medellin', 'cali',
  // Propias del sitio: lo primero que prueba quien ataca MotoCare
  'motocare', 'moto', 'motos', 'motocicleta', 'repuestos', 'unal',
]);

/** Sustituciones típicas de letras por números y símbolos (leet). */
const LEET: Record<string, string> = { '@': 'a', '4': 'a', '0': 'o', '3': 'e', '1': 'i', '!': 'i', '$': 's', '5': 's', '7': 't' };

/** Reduce una contraseña a su palabra base: «P@ssw0rd2024!» → «password». */
export function palabraBase(password: string): string {
  return password
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // contraseña → contrasena
    .replace(/^[^a-z]+|[^a-z]+$/g, '')                // adornos del principio y del final
    .replace(/[@4031!$57]/g, (c) => LEET[c])            // sustituciones dentro de la palabra
    .replace(/[^a-z]/g, '');
}

export function esPasswordComun(password: string): boolean {
  return BASES_COMUNES.has(palabraBase(password));
}

export const MENSAJE_PASSWORD_COMUN = 'Es una contraseña muy común: los ataques de diccionario la prueban primero.';
