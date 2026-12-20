import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { ALLOWED_FILE_TYPES, FILE_FIELD, UPLOAD_FOLDERS } from '../constants/index.js';
import { InvalidFileTypeError } from '../errors/index.js';
import { config } from './env.config.js';
import { logger } from './logger.js';

// configuracion unica de multer: los routers solo usan uploadSingleFile

export const UPLOAD_ROOT = path.resolve(config.uploadDir);
const TMP_DIR = path.join(UPLOAD_ROOT, UPLOAD_FOLDERS.TMP);

// el archivo entra primero a uploads/tmp; el service lo mueve a su carpeta final
// cuando ya valido la entidad y el tipo de documento (que llega en el mismo form)
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdir(TMP_DIR, { recursive: true }, (err) => cb(err, TMP_DIR));
  },
  // nombre generado: fecha + aleatorio + extension original; nunca se usa el nombre que manda el cliente
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

// acepta solo los mimetype permitidos y con una extension que coincida
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const validExts = ALLOWED_FILE_TYPES[file.mimetype];
  if (!validExts || !validExts.includes(ext)) {
    logger.warning(`Intento de subir un tipo no permitido: ${file.originalname} (${file.mimetype}) en ${req.method} ${req.originalUrl}`);
    return cb(new InvalidFileTypeError(file.mimetype, Object.keys(ALLOWED_FILE_TYPES)));
  }
  return cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: config.uploadMaxMb * 1024 * 1024,
    files: 1,
    fields: 5,
  },
});

// un solo archivo en el campo "file"; los errores de multer los traduce el middleware global
export const uploadSingleFile = upload.single(FILE_FIELD);
