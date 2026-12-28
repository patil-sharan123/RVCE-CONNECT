import { requireRole } from '@/lib/auth';
import { AlumniProfileDetail } from '@/components/alumni-profile-detail';

export default async function StudentAlumniDetails({ params }: { params: Promise<{ id: string }> }) {
  await requireRole('student');
  const { id } = await params;
  return <AlumniProfileDetail alumniId={id} />;
}
