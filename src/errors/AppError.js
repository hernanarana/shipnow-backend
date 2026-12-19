import { ERRORS } from './errorDictionary.js';

// error base: toma el status y el mensaje del diccionario a partir del codigo
export class AppError extends Error {
  constructor(code = 'INTERNAL_ERROR', message, details) {
    const entry = ERRORS[code] ?? ERRORS.INTERNAL_ERROR;
    super(message ?? entry.message);
    this.name = this.constructor.name;
    this.code = ERRORS[code] ? code : 'INTERNAL_ERROR';
    this.statusCode = entry.status;
    this.details = details;
  }
}
