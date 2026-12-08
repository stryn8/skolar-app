import { useLocalSearchParams } from 'expo-router';
import { SyllabusView } from '@/ui';

export default function StudentSyllabus() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SyllabusView subjectId={id} />;
}
