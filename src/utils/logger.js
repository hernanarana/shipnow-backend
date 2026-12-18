import fs from 'node:fs';
import path from 'node:path';
import winston from 'winston';
import { env } from '../config/env.js';

const { combine, timestamp, errors, json, colorize, printf, splat } = winston.format;

export const LOG_LEVELS = Object.freeze({
  fatal: 0,
  error: 1,
  warning: 2,
  info: 3,
  http: 4,
  debug: 5,
});

winston.addColors({
  fatal: 'bold red',
  error: 'red',
  warning: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'cyan',
});

const fileFormat = combine(timestamp(), errors({ stack: true }), splat(), json());

const consoleFormat = combine(
  timestamp({ format: 'HH:mm:ss' }),
  errors({ stack: true }),
  splat(),
  colorize(),
  printf(({ timestamp: ts, level, message, stack, ...meta }) => {
    const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `${ts} [${level}] ${message}${extra}${stack ? `\n${stack}` : ''}`;
  }),
);

const transports = [];

// en test no escribo archivos
if (!env.isTest) {
  const logDir = path.resolve(env.LOG_DIR);
  fs.mkdirSync(logDir, { recursive: true });

  transports.push(
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      format: fileFormat,
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: path.join(logDir, 'combined.log'),
      level: env.LOG_LEVEL,
      format: fileFormat,
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
  );
}

// consola solo en dev
if (env.isDev) {
  transports.push(new winston.transports.Console({ level: env.LOG_LEVEL, format: consoleFormat }));
}

// winston pide al menos un transport
if (transports.length === 0) {
  transports.push(new winston.transports.Console({ silent: true }));
}

export const logger = winston.createLogger({
  levels: LOG_LEVELS,
  level: env.LOG_LEVEL,
  defaultMeta: { service: 'shipnow-api' },
  transports,
  exitOnError: false,
});
