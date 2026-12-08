'use client';
import { adminStudentsResponseSchema, type Zone } from '@skolar/shared';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { ZONE_WORDS, pct } from '@/lib/format';
import { useApiData } from '@/lib/session';
import { LoadState, PageHead } from '@/ui/Shell';

const loadStudents = async () => (await api('/admin/students', { schema: adminStudentsResponseSchema })).students;

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'below75', label: 'Below 75%' },
  { key: 'below65', label: 'Below 65%' },
] as const;
type Filter = (typeof FILTERS)[number]['key'];

const keep = (filter: Filter, zone: Zone | null) =>
  filter === 'all' || (filter === 'below75' ? zone === 'amber' || zone === 'red' : zone === 'red');

export default function StudentsPage() {
  return (
    <Suspense>
      <Students />
    </Suspense>
  );
}

function Students() {
  const router = useRouter();
  const params = useSearchParams();
  const filter: Filter = FILTERS.some((f) => f.key === params.get('zone')) ? (params.get('zone') as Filter) : 'all';
  const [query, setQuery] = useState('');
  const { data, error, reload } = useApiData(loadStudents);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter((s) => keep(filter, s.lowestZone) && (!q || s.name.toLowerCase().includes(q) || s.regNo.toLowerCase().includes(q)));
  }, [data, filter, query]);

  return (
    <>
      <PageHead title="Students" note="Zone is the student's lowest subject. Attendance is counted per subject." />
      {!data ? (
        <LoadState error={error} onRetry={() => void reload()} />
      ) : (
        <section className="panel">
          <div className="panel-head" style={{ alignItems: 'center' }}>
            <div className="chips" role="group" aria-label="Filter by attendance">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className="chip"
                  aria-pressed={filter === f.key}
                  onClick={() => router.replace(f.key === 'all' ? '/students' : `/students?zone=${f.key}`)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <input
              className="input"
              style={{ maxWidth: 280, height: 40 }}
              placeholder="Search name or reg no"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search students"
            />
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>Reg no</th>
                <th>Name</th>
                <th>Branch, semester</th>
                <th>Email on file</th>
                <th className="right">Overall</th>
                <th>Lowest subject</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.studentId}>
                  <td className="num">{s.regNo}</td>
                  <td>{s.name}</td>
                  <td>
                    {s.branch}, sem {s.semester}
                  </td>
                  <td className="muted">{s.emailHint}</td>
                  <td className="right num">{pct(s.overall)}</td>
                  <td>{s.lowestZone ? <span className={`pill ${s.lowestZone}`}>{ZONE_WORDS[s.lowestZone]}</span> : <span className="pill muted">No classes yet</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small" style={{ marginTop: 12 }}>
            {rows.length} of {data.length} students
          </p>
        </section>
      )}
    </>
  );
}
