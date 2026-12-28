import { AlumniProfileDetail } from '@/components/alumni-profile-detail';

export default async function AlumniProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AlumniProfileDetail alumniId={id} />;
}
