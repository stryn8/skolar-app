'use client';
import { adminOverviewSchema, pendingMarksResponseSchema, type AdminOverview, type PendingMarks, type SessionStatus } from '@skolar/shared';
import Link from 'next/link';
import { api } from '@/lib/api';
import { CHANGE_WORDS, dayTime, longDay, pct, periodLabel, shortDay } from '@/lib/format';
import { useApiData } from '@/lib/session';
import { Ring } from '@/ui/Ring';
import { LoadState, PageHead } from '@/ui/Shell';

const loadOverview = async () => {
  const [overview, pending] = await Promise.all([
    api('/admin/overview', { schema: adminOverviewSchema }),
    api('/admin/marks/pending', { schema: pendingMarksResponseSchema }),
  ]);
  return { overview, pending: pending.subjects };
};

export default function OverviewPage() {
  const { data, error, reload } = useApiData(loadOverview);
  if (!data) return <LoadState error={error} onRetry={() => void reload()} />;
  const { overview: o, pending } = data;
  return (
    <>
      <PageHead title="Overview" note={longDay(o.today)} />
      <Facts o={o} />
      <div className="grid-2">
        <MarksQueue pending={pending} />
        <AtRisk o={o} />
      </div>
      <div style={{ height: 20 }} />
      <SubjectAttendance o={o} />
      <div style={{ height: 20 }} />
      <RecentChanges o={o} />
    </>
  );
}

const TODAY_ORDER: Array<[SessionStatus, string]> = [
  ['Held', 'held'],
  ['Extra', 'extra'],
  ['Scheduled', 'still to come'],
  ['Cancelled', 'cancelled'],
  ['Rescheduled', 'moved'],
];

function Facts({ o }: { o: AdminOverview }) {
  const classes = TODAY_ORDER.filter(([s]) => o.classesToday[s] > 0)
    .map(([s, word]) => `${o.classesToday[s]} ${word}`)
    .join(', ');
  return (
    <section className="facts" aria-label="College at a glance">
      <p className="fact">
        <b className="num">{o.counts.students}</b>
        <span>students</span>
      </p>
      <p className="fact">
        <b className="num">{o.counts.teachers}</b>
        <span>teachers</span>
      </p>
      <p className="fact">
        <b className="num">{o.counts.subjects}</b>
        <span>subjects</span>
      </p>
      <p className="fact">
        <b className="num">{o.counts.sections}</b>
        <span>{o.counts.sections === 1 ? 'class' : 'classes'}</span>
      </p>
      <p className="fact" style={{ marginLeft: 'auto' }}>
        <span>Today: </span>
        {classes || 'no classes'}
      </p>
    </section>
  );
}

function MarksQueue({ pending }: { pending: PendingMarks[] }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Marks waiting for release</h2>
        <Link href="/marks">Open list</Link>
      </div>
      {pending.length === 0 ? (
        <p className="muted">Nothing waiting. Teachers&apos; submitted marks show up here.</p>
      ) : (
        <ul className="queue">
          {pending.map((p) => (
            <li key={p.subjectId}>
              <div>
                <h3>{p.name}</h3>
                <p className="muted small">
                  {p.code}, {p.teachers.join(', ')}. Sent {dayTime(p.submittedAt)}
                </p>
              </div>
              <p className="num">
                {p.submitted}
                <span className="muted"> of {p.enrolled}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AtRisk({ o }: { o: AdminOverview }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Students below 75%</h2>
        <Link href="/students?zone=below75">See students</Link>
      </div>
      <div className="risk">
        <b className="num amber">{o.studentsAtRisk.amber}</b>
        <p>
          65% to below 75% in a subject
          <br />
          <span className="muted small">Can sit the exam only through the condonation committee.</span>
        </p>
        <b className="num red">{o.studentsAtRisk.red}</b>
        <p>
          below 65% in a subject
          <br />
          <span className="muted small">Cannot sit the end-sem exam in that subject.</span>
        </p>
      </div>
    </section>
  );
}

function SubjectAttendance({ o }: { o: AdminOverview }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Attendance by subject</h2>
        <p className="muted small">Present out of held and extra classes. Cancelled classes are left out.</p>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>Subject</th>
            <th>Class average</th>
            <th>Students by zone</th>
            <th className="right">Students</th>
          </tr>
        </thead>
        <tbody>
          {o.attendance.map((s) => {
            const green = s.counted - s.amber - s.red;
            const w = (n: number) => `${s.counted === 0 ? 0 : (n * 100) / s.counted}%`;
            return (
              <tr key={s.subjectId}>
                <td>
                  <div className="subject-cell">
                    <span>{s.name}</span>
                    <span className="muted small">{s.code}</span>
                  </div>
                </td>
                <td>
                  <div className="ring-cell">
                    <Ring percent={s.percent} size={36} stroke={4} />
                    <span className="num">{pct(s.percent)}</span>
                  </div>
                </td>
                <td>
                  <div className="split" aria-label={`${green} green, ${s.amber} amber, ${s.red} red`}>
                    <i className="g" style={{ width: w(green) }} />
                    <i className="a" style={{ width: w(s.amber) }} />
                    <i className="r" style={{ width: w(s.red) }} />
                  </div>
                  <div className="split-legend num">
                    <span>{green} at 75%+</span>
                    <span className={s.amber ? 'amber' : undefined}>{s.amber} below 75%</span>
                    <span className={s.red ? 'red' : undefined}>{s.red} below 65%</span>
                  </div>
                </td>
                <td className="right num">{s.students}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function RecentChanges({ o }: { o: AdminOverview }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Recent class changes</h2>
        <p className="muted small">Teachers change classes without approval; students are told at once.</p>
      </div>
      {o.recentChanges.length === 0 ? (
        <p className="muted">No changes yet.</p>
      ) : (
        <table className="table">
          <tbody>
            {o.recentChanges.map((c) => {
              const word = CHANGE_WORDS[c.status] ?? 'Room changed';
              const tone = c.status === 'Cancelled' ? 'red' : c.status === 'Extra' ? 'green' : 'amber';
              return (
                <tr key={c.sessionId}>
                  <td style={{ width: 150 }}>
                    <span className={`pill ${tone}`}>{word}</span>
                  </td>
                  <td>
                    {c.subject} <span className="muted">({c.section})</span>
                  </td>
                  <td>
                    {shortDay(c.date)}, {periodLabel(c.period, c.periods)}
                  </td>
                  <td>{c.room}</td>
                  <td className="muted right">{c.teacher}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
