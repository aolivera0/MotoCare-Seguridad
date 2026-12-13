import multer from 'multer';
import { Request, Response, NextFunction } from 'express';
import { HttpError } from '../utils/http-error';

// Usamos almacenamiento en memoria (RAM)
// Esto evita guardar el archivo en el disco local antes de enviarlo a AWS S3
const storage = multer.memoryStorage();

// Primer filtro (barato): el tipo declarado debe ser de imagen.
// Ese tipo lo escribe el cliente, así que no basta: validarImagen revisa el contenido real.
const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new HttpError(400, 'Formato de archivo no soportado. Solo se permiten imágenes.'));
  }
};

// Configuración de Multer
export const uploadMiddleware = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // Límite de tamaño: 5MB
    files: 1,
  },
});

/** Firmas ("números mágicos") de los formatos aceptados. */
const FORMATOS = [
  { mime: 'image/jpeg', ext: '.jpg', esDeEsteTipo: (b: Buffer) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: 'image/png',
    ext: '.png',
    esDeEsteTipo: (b: Buffer) =>
      b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    mime: 'image/webp',
    ext: '.webp',
    esDeEsteTipo: (b: Buffer) =>
      b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
  },
];

/**
 * RNF-07 · Revisa los primeros bytes del archivo para confirmar que de verdad es una
 * imagen JPEG, PNG o WEBP, sin importar el Content-Type ni la extensión que diga el cliente.
 * El nombre y el tipo se reemplazan por los detectados, así un archivo .html o .svg
 * nunca se guarda en S3 con un tipo que el navegador pueda ejecutar.
 */
export const validarImagen = (req: Request, res: Response, next: NextFunction) => {
  if (!req.file) return next(); // la imagen es opcional al crear un producto

  const formato = FORMATOS.find((f) => f.esDeEsteTipo(req.file!.buffer));
  if (!formato) {
    return res.status(400).json({
      status: 'error',
      message: 'El archivo no es una imagen válida. Solo se permiten JPEG, PNG o WEBP.',
    });
  }

  req.file.mimetype = formato.mime;
  req.file.originalname = `imagen${formato.ext}`;
  next();
};
