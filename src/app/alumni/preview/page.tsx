import { AlumniProfileDetail } from '@/components/alumni-profile-detail';
import { requireRole } from '@/lib/auth';

export default async function AlumniPreview() {
  const { user } = await requireRole('alumni');
  return <AlumniProfileDetail alumniId={user.id} />;
}
