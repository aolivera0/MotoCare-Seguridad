import multer from 'multer';

// Usamos almacenamiento en memoria (RAM)
// Esto evita guardar el archivo en el disco local antes de enviarlo a AWS S3
const storage = multer.memoryStorage();

// Filtro para aceptar solo imágenes
const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Formato de archivo no soportado. Solo se permiten imágenes.'));
  }
};

// Configuración de Multer
export const uploadMiddleware = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // Límite de tamaño: 5MB
  },
});