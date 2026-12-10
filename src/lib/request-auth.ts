import { headers } from 'next/headers';

const userIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getVerifiedRequestUserId(): Promise<string | null | undefined> {
  const requestHeaders = await headers();
  if (requestHeaders.get('x-rvce-auth-verified') !== 'true') return undefined;

  const userId = requestHeaders.get('x-rvce-auth-user-id');
  if (!userId) return null;
  return userIdPattern.test(userId) ? userId : undefined;
}
