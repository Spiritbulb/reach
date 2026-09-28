import * as FileSystem from 'expo-file-system/legacy';

export async function uploadProductImage(params: {
  vendorId: string;
  productId: string;
  localUri: string;
  fileName: string;
  mimeType?: string | null;
}): Promise<string> {
  const { vendorId, productId, localUri, fileName, mimeType } = params;

  const key = `product-images/${vendorId}/${productId}/${fileName}`;

  const uploadRes = await FileSystem.uploadAsync(
    `https://mcloud.co.ke/api/upload?key=${encodeURIComponent(key)}`,
    localUri,
    {
      httpMethod: 'PUT',
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: {
        'Content-Type': mimeType || 'image/jpeg',
      },
    }
  );

  if (uploadRes.status < 200 || uploadRes.status >= 300) {
    throw new Error(uploadRes.body || `Upload failed (${uploadRes.status})`);
  }

  const body = JSON.parse(uploadRes.body);
  if (!body?.url) throw new Error('Upload succeeded but no public URL was returned');
  return body.url as string;
}