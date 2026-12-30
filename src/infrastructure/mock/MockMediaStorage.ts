import type { TenantId } from '@/domain/shared/types';
import type { MediaStorageProvider } from '@/domain/tenants/ports';

/**
 * Optimiza imágenes en el navegador (resize + compresión WebP/JPEG) y devuelve Data URL
 * para persistir en localStorage en modo mock. En producción se reemplaza por Supabase Storage.
 */
export class MockMediaStorage implements MediaStorageProvider {
  async uploadImage(
    _tenantId: TenantId,
    _folder: string,
    file: File | Blob,
    _filename?: string,
  ): Promise<string> {
    if (typeof window === 'undefined') {
      return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      reader.readAsDataURL(file);
    });

    // Comprimir con canvas si es posible para no exceder cuota de localStorage
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = dataUrl;
      });
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/webp', 0.78);
      }
    } catch {
      // Fallback al dataUrl original
    }

    return dataUrl;
  }

  async deleteImage(_tenantId: TenantId, _url: string): Promise<void> {
    // En modo mock las imágenes viven inline como Data URL
  }
}
