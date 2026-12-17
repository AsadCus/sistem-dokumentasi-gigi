import photoUploadRoutes from '@/routes/photo-uploads';
import imageCompression from 'browser-image-compression';
// The compression worker loads this script; serve it from our own build instead of the library's default CDN.
import compressionLibUrl from 'browser-image-compression/dist/browser-image-compression.js?url';

/** Shrinks a phone photo before upload (shared hosting has small upload limits). */
export async function compressPhoto(file: File): Promise<File> {
    try {
        const compressed = await imageCompression(file, {
            maxSizeMB: 1.5,
            maxWidthOrHeight: 2560,
            fileType: 'image/jpeg',
            initialQuality: 0.85,
            useWebWorker: true,
            libURL: new URL(compressionLibUrl, window.location.href).href,
        });

        return new File([compressed], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch {
        // The browser could not decode it (e.g. HEIC on some browsers); let the server decide.
        return file;
    }
}

function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);

    return match ? decodeURIComponent(match[1]) : '';
}

/** Uploads one photo to temporary storage and resolves with its token. */
export function uploadPhoto(file: File, onProgress: (percent: number) => void): Promise<string> {
    return new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        const body = new FormData();
        body.append('photo', file);

        request.open('POST', photoUploadRoutes.store.url());
        request.setRequestHeader('Accept', 'application/json');
        request.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
        request.setRequestHeader('X-XSRF-TOKEN', xsrfToken());

        request.upload.onprogress = (event) => {
            if (event.lengthComputable) {
                onProgress(Math.round((event.loaded / event.total) * 100));
            }
        };

        request.onload = () => {
            let response: { token?: string; message?: string; errors?: Record<string, string[]> } = {};
            try {
                response = JSON.parse(request.responseText);
            } catch {
                // Non-JSON error page.
            }

            if (request.status === 201 && response.token) {
                resolve(response.token);
            } else if (request.status === 413) {
                reject(new Error('Foto terlalu besar untuk diunggah.'));
            } else if (request.status === 419) {
                reject(new Error('Sesi habis. Muat ulang halaman lalu coba lagi.'));
            } else {
                reject(new Error(response.errors?.photo?.[0] ?? response.message ?? 'Gagal mengunggah foto.'));
            }
        };

        request.onerror = () => reject(new Error('Koneksi terputus. Coba unggah ulang.'));

        request.send(body);
    });
}
