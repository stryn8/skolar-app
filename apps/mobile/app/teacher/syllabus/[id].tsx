import { useLocalSearchParams } from 'expo-router';
import { SyllabusView } from '@/ui';

export default function TeacherSyllabus() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SyllabusView subjectId={id} />;
}
