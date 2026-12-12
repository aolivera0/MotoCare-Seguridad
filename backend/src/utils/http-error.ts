/**
 * Error con código HTTP. Los servicios lanzan HttpError cuando el fallo es
 * esperado (credenciales, token vencido, código erróneo...) y el controlador
 * responde con ese código y mensaje. Cualquier otro error se trata como 500.
 */
export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}
