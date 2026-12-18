import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { ALLOWED_FILE_TYPES, FILE_CATEGORIES, UPLOAD_SUBDIRS } from '../constants/index.js';
import { InvalidFileTypeError } from '../utils/errors.js';

const ALLOWED_MIME = Object.keys(ALLOWED_FILE_TYPES);

const storageFor = (category) =>
  multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.resolve(env.UPLOAD_DIR, UPLOAD_SUBDIRS[category]);
      fs.mkdir(dir, { recursive: true }, (err) => cb(err, dir));
    },
    // nombre random para no pisar archivos
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
    },
  });

// chequeo mimetype y que la extension coincida
const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedExts = ALLOWED_FILE_TYPES[file.mimetype];
  if (!allowedExts || !allowedExts.includes(ext)) {
    return cb(new InvalidFileTypeError(`${file.mimetype} (${ext || 'sin extensión'})`, ALLOWED_MIME));
  }
  return cb(null, true);
};

const uploaderFor = (category) =>
  multer({
    storage: storageFor(category),
    fileFilter,
    limits: {
      fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
      files: env.MAX_FILES_PER_UPLOAD,
      fields: 10,
    },
  });

export const uploadUserDocuments = uploaderFor(FILE_CATEGORIES.DOCUMENT).array('documents', env.MAX_FILES_PER_UPLOAD);

export const uploadShipmentReceipt = uploaderFor(FILE_CATEGORIES.RECEIPT).single('receipt');

export const uploadDeliveryProof = uploaderFor(FILE_CATEGORIES.PROOF).single('proof');
