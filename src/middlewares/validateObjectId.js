import { assertObjectId } from '../utils/validators.js';

// valida el id antes de que llegue a multer
export const validateObjectIdParam = (req, _res, next, value, name) => {
  assertObjectId(value, name);
  next();
};
