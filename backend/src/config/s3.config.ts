import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { config } from './env'; // RNF-01: configuración centralizada y validada

// Configuración del cliente de AWS S3
export const s3Client = new S3Client({
  region: config.AWS_REGION,
  credentials: {
    accessKeyId: config.AWS_ACCESS_KEY_ID ?? '',
    secretAccessKey: config.AWS_SECRET_ACCESS_KEY ?? '',
  },
});

/**
 * Función utilitaria para subir una imagen a S3 y retornar la URL pública
 */
export const uploadImageToS3 = async (fileBuffer: Buffer, originalName: string, mimeType: string): Promise<string> => {
  const bucketName = config.AWS_S3_BUCKET_NAME;
  
  if (!bucketName || !config.AWS_ACCESS_KEY_ID || !config.AWS_SECRET_ACCESS_KEY) {
    console.warn('⚠️ AWS S3 no está configurado completamente. Usando imagen placeholder.');
    return 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=500';
  }

  try {
    // Generamos un nombre único para evitar colisiones
    const extension = path.extname(originalName);
    const uniqueFilename = `productos/${uuidv4()}${extension}`;

    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: uniqueFilename,
      Body: fileBuffer,
      ContentType: mimeType,
      // Acl: 'public-read' // Opcional dependiendo de cómo esté configurado tu bucket
    });

    await s3Client.send(command);

    // Construimos la URL pública de la imagen
    const publicUrl = `https://${bucketName}.s3.${config.AWS_REGION}.amazonaws.com/${uniqueFilename}`;
    return publicUrl;
  } catch (error) {
    console.warn('⚠️ Error al subir a S3, usando imagen placeholder:', error);
    return 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=500';
  }
};
