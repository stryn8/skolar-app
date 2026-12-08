'use client';
import { adminSubjectsResponseSchema } from '@skolar/shared';
import { api } from '@/lib/api';
import { TYPE_WORDS } from '@/lib/format';
import { useApiData } from '@/lib/session';
import { LoadState, PageHead } from '@/ui/Shell';

const loadSubjects = async () => (await api('/admin/subjects', { schema: adminSubjectsResponseSchema })).subjects;

export default function SubjectsPage() {
  const { data, error, reload } = useApiData(loadSubjects);
  return (
    <>
      <PageHead title="Subjects" note="This semester's subjects, who teaches them and how many students take each." />
      {!data ? (
        <LoadState error={error} onRetry={() => void reload()} />
      ) : (
        <section className="panel">
          <table className="table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Subject</th>
                <th>Type</th>
                <th className="right">Credits</th>
                <th>Class or batch</th>
                <th>Teacher</th>
                <th className="right">Students</th>
                <th className="right">Syllabus items</th>
              </tr>
            </thead>
            <tbody>
              {data.map((s) => (
                <tr key={s.subjectId}>
                  <td className="num">{s.code}</td>
                  <td>{s.name}</td>
                  <td>{TYPE_WORDS[s.type]}</td>
                  <td className="right num">{s.credits}</td>
                  <td>{s.sections.join(', ')}</td>
                  <td>{s.teachers.join(', ')}</td>
                  <td className="right num">{s.students}</td>
                  <td className="right num">{s.syllabusItems}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
