import { getValidAccessToken } from '@/lib/auth';

const ORIGIN = 'https://mcloud.co.ke';

/**
 * Uploads one product photo and returns its public URL. The server checks the product is the vendor's
 * and chooses the storage path; the app only sends the file.
 */
export async function uploadProductPhoto(params: { productId: string; localUri: string; mimeType?: string | null }): Promise<string> {
  const token = await getValidAccessToken();
  if (!token) throw new Error('Please sign in again.');

  const type = params.mimeType || 'image/jpeg';
  const form = new FormData();
  // React Native's FormData takes a { uri, name, type } descriptor for files.
  form.append('file', { uri: params.localUri, name: `photo.${type.split('/')[1] ?? 'jpg'}`, type } as unknown as Blob);

  const res = await fetch(`${ORIGIN}/api/mobile/reach/vendor/products/${encodeURIComponent(params.productId)}/photo`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` }, // no Content-Type: fetch sets the multipart boundary
    body: form,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `Upload failed (${res.status})`);
  if (!body?.url) throw new Error('Upload succeeded but no photo address came back.');
  return body.url as string;
}
