import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';

const maximumSize = 3 * 1024 * 1024;
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

function matchesFileSignature(type: string, bytes: Uint8Array) {
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === 'image/png') {
    return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e &&
      bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  }
  return type === 'image/webp' && bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return apiError(400, 'INVALID_FORM', 'Choose a supported profile photo.', requestId);
  }
  const file = form.get('file');
  if (!(file instanceof File)) return apiError(400, 'PHOTO_REQUIRED', 'Choose a profile photo to upload.', requestId);
  if (!allowedTypes.has(file.type)) {
    return apiError(400, 'PHOTO_TYPE_NOT_ALLOWED', 'Use a JPEG, PNG, or WebP image.', requestId);
  }
  if (file.size === 0 || file.size > maximumSize) {
    return apiError(413, 'PHOTO_SIZE_INVALID', 'Profile photos must be smaller than 3 MB.', requestId);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesFileSignature(file.type, bytes)) {
    return apiError(400, 'PHOTO_CONTENT_INVALID', 'The selected file is not a valid image.', requestId);
  }

  const { member } = result;
  const path = `${member.user.id}/avatar`;
  const { error: uploadError } = await member.db.storage.from('profile-photos').upload(path, bytes, {
    contentType: file.type,
    cacheControl: '60',
    upsert: true,
  });
  if (uploadError) {
    logApiError(requestId, '/api/profile/photo', uploadError);
    return apiError(503, 'PHOTO_UPLOAD_FAILED', 'Unable to upload the profile photo.', requestId);
  }

  const { data: publicUrl } = member.db.storage.from('profile-photos').getPublicUrl(path);
  const photoUrl = `${publicUrl.publicUrl}?v=${Date.now()}`;
  const { error: profileError } = await member.db.from('profiles')
    .update({ profile_photo_url: photoUrl })
    .eq('id', member.user.id);
  if (profileError) {
    logApiError(requestId, '/api/profile/photo', profileError);
    return apiError(503, 'PROFILE_UPDATE_FAILED', 'The photo uploaded, but the profile could not be updated.', requestId);
  }

  return apiSuccess({ profile_photo_url: photoUrl }, requestId);
}
