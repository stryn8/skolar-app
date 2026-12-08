'use client';
// Marks move Draft, Submitted, Released (rule 7). Teachers submit; the admin checks the spread
// here and releases. Students see a subject's marks only after this step.
import { GRADES, marksReleasedSchema, pendingMarksResponseSchema, type Grade, type PendingMarks } from '@skolar/shared';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { TYPE_WORDS, dayTime, plural } from '@/lib/format';
import { useApiData } from '@/lib/session';
import { LoadState, PageHead } from '@/ui/Shell';

const loadPending = async () => (await api('/admin/marks/pending', { schema: pendingMarksResponseSchema })).subjects;

export default function MarksPage() {
  const { data, error, reload } = useApiData(loadPending);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      <PageHead
        title="Marks to release"
        note="Teachers have sent these marks. Check the spread, then release: students see them and get a notification."
      />
      {!data ? (
        <LoadState error={error} onRetry={() => void reload()} />
      ) : data.length === 0 ? (
        <section className="panel">
          <p>Nothing is waiting. When a teacher sends marks for release, the subject shows up here.</p>
        </section>
      ) : (
        <div className="stack">
          {data.map((p) => (
            <ReleaseCard
              key={p.subjectId}
              p={p}
              onReleased={(n) => {
                setToast(`${p.name}: released ${plural(n, 'student')}' marks.`);
                void reload();
              }}
            />
          ))}
        </div>
      )}
      {toast ? (
        <p className="toast" role="status">
          {toast}
        </p>
      ) : null}
    </>
  );
}

function ReleaseCard({ p, onReleased }: { p: PendingMarks; onReleased: (n: number) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const most = Math.max(1, ...Object.values(p.grades));
  const failed = (p.grades.F ?? 0) + (p.grades.Ab ?? 0);

  async function release() {
    setBusy(true);
    setError(null);
    try {
      const { released } = await api(`/admin/marks/${p.subjectId}/release`, { schema: marksReleasedSchema, method: 'POST' });
      onReleased(released);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not release.');
      setBusy(false);
    }
  }

  return (
    <section className="panel release-card">
      <div>
        <h2>{p.name}</h2>
        <div className="meta">
          <span>
            {p.code}, {TYPE_WORDS[p.type]}
          </span>
          <span>{p.teachers.join(', ')}</span>
          <span>Sent {dayTime(p.submittedAt)}</span>
        </div>
        <div className="grade-bars" style={{ marginTop: 20 }} aria-label="Students per grade">
          {GRADES.map((g: Grade) => {
            const n = p.grades[g] ?? 0;
            const cls = n === 0 ? 'empty' : g === 'F' || g === 'Ab' ? 'fail' : '';
            return (
              <div key={g} className={`grade-bar ${cls}`} title={`${g}: ${n}`}>
                <span className="num muted">{n || ''}</span>
                <i style={{ height: `${(n / most) * 64}px` }} />
                <span>{g}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="release-side">
        <div>
          <p className="num" style={{ fontSize: 22, fontWeight: 500 }}>
            {p.submitted}
            <span className="muted" style={{ fontSize: 15, fontWeight: 300 }}>
              {' '}
              of {p.enrolled} sent
            </span>
          </p>
          <p className="muted small">
            Average {p.average === null ? '–' : `${p.average.toFixed(2)}/100`}
            {failed > 0 ? `, ${failed} F or absent` : ''}
          </p>
          {p.draft > 0 ? <p className="amber small">{plural(p.draft, 'student')} still in draft (not sent yet)</p> : null}
        </div>
        {confirming ? (
          <div className="confirm">
            <p className="small">
              Release {plural(p.submitted, 'student')}&apos; marks? They see them right away and get a notification. This cannot be undone here.
            </p>
            {error ? <p className="form-error">{error}</p> : null}
            <div className="confirm-actions">
              <button type="button" className="button ghost small" onClick={() => setConfirming(false)} disabled={busy}>
                Cancel
              </button>
              <button type="button" className="button small" onClick={() => void release()} disabled={busy}>
                {busy ? 'Releasing…' : 'Release marks'}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="button" onClick={() => setConfirming(true)}>
            Release marks
          </button>
        )}
      </div>
    </section>
  );
}
