'use client';
import { adminTeachersResponseSchema } from '@skolar/shared';
import { api } from '@/lib/api';
import { useApiData } from '@/lib/session';
import { LoadState, PageHead } from '@/ui/Shell';

const loadTeachers = async () => (await api('/admin/teachers', { schema: adminTeachersResponseSchema })).teachers;

export default function TeachersPage() {
  const { data, error, reload } = useApiData(loadTeachers);
  return (
    <>
      <PageHead title="Teachers" note="Only emails on this list can sign in as a teacher." />
      {!data ? (
        <LoadState error={error} onRetry={() => void reload()} />
      ) : (
        <section className="panel">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Department</th>
                <th>Email on file</th>
                <th>Subjects</th>
                <th className="right">Classes a week</th>
              </tr>
            </thead>
            <tbody>
              {data.map((t) => (
                <tr key={t.teacherId}>
                  <td>{t.name}</td>
                  <td>{t.department}</td>
                  <td className="muted">{t.emailHint}</td>
                  <td>{t.subjects.join(', ') || <span className="muted">None</span>}</td>
                  <td className="right num">{t.weeklyClasses}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
