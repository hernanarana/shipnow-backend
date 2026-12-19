import { AppError } from './AppError.js';

// errores del dominio. cada uno usa un codigo del diccionario

export class ValidationError extends AppError {
  constructor(message, details) {
    super('VALIDATION_ERROR', message, details);
  }
}

export class InvalidIdError extends AppError {
  constructor(param, value) {
    super('INVALID_ID', `"${param}" no es un id válido`, { param, value });
  }
}

export class InvalidPaginationError extends AppError {
  constructor(details) {
    super('INVALID_PAGINATION', undefined, details);
  }
}

export class RouteNotFoundError extends AppError {
  constructor(method, url) {
    super('ROUTE_NOT_FOUND', `La ruta ${method} ${url} no existe`);
  }
}

export class UserNotFoundError extends AppError {
  constructor(id) {
    super('USER_NOT_FOUND', `No existe un usuario con id ${id}`);
  }
}

export class ProductNotFoundError extends AppError {
  constructor(id) {
    super('PRODUCT_NOT_FOUND', `No existe un producto con id ${id}`);
  }
}

export class OrderNotFoundError extends AppError {
  constructor(id) {
    super('ORDER_NOT_FOUND', `No existe un pedido con id ${id}`);
  }
}

export class DuplicateEmailError extends AppError {
  constructor(email) {
    super('DUPLICATE_EMAIL', `Ya existe un usuario con el email ${email}`);
  }
}

export class DuplicateProductCodeError extends AppError {
  constructor(code) {
    super('DUPLICATE_PRODUCT_CODE', `Ya existe un producto con el código ${code}`);
  }
}

export class InvalidStateError extends AppError {
  constructor(message, details) {
    super('INVALID_STATE', message, details);
  }
}

export class InvalidMockQuantityError extends AppError {
  constructor(message, details) {
    super('INVALID_MOCK_QUANTITY', message, details);
  }
}

export class InvalidMockTypeError extends AppError {
  constructor(type, allowed) {
    super('INVALID_MOCK_TYPE', `El tipo "${type}" no existe`, { allowed });
  }
}

export class MockDependencyError extends AppError {
  constructor(message) {
    super('MOCK_MISSING_DEPENDENCIES', message);
  }
}

export class MockInsertError extends AppError {
  constructor(collection, cause) {
    super('MOCK_INSERT_FAILED', `Falló la carga de ${collection} en MongoDB`, { collection, cause });
  }
}
