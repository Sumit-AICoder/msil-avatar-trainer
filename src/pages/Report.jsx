import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getModule } from '../services/moduleLoader.js';
import { loadLastSessionForModule } from '../services/sessionLogger.js';

const VIOLATION_LABELS = {
  LOOK_AWAY: 'Look away',
  NO_FACE: 'No face',
  MULTI_FACE: 'Multiple faces',
  TAB_SWITCH: 'Tab/window switch',
  MOBILE_PHONE: 'Mobile phone visible',
  MOBILE_DEVICE: 'Mobile/tablet device',
};

export default function Report() {
  const { moduleId } = useParams();
  const navigate = useNavigate();
  const mod = getModule(moduleId);
  const data = useMemo(() => loadLastSessionForModule(moduleId), [moduleId]);

  if (!data) {
    return (
      <div className="card">
        No session report available.
        <div className="mt-12">
          <button className="btn" onClick={() => navigate('/')}>← Back</button>
        </div>
      </div>
    );
  }

  const violations = data.events.filter((e) => e.kind === 'violation');
  const counts = violations.reduce((acc, v) => {
    acc[v.type] = (acc[v.type] || 0) + 1;
    return acc;
  }, {});
  const answers = data.answers || [];
  const mcqs = answers.filter((a) => a.type === 'mcq');
  const correct = mcqs.filter((a) => a.correct).length;
  const total = mcqs.length;
  const score = total > 0 ? Math.round((correct / total) * 100) : 100;
  const totalMs = (data.endedAt || Date.now()) - data.startedAt;

  function download() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.sessionId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <button className="btn ghost" onClick={() => navigate('/')}>← Modules</button>
        <div className="spacer" />
        <button className="btn" onClick={download}>Download report (JSON)</button>
      </div>

      <h1 style={{ marginTop: 0 }}>{mod?.title || moduleId}</h1>
      <div className="muted">Session summary</div>

      <div className="report-grid mt-20">
        <div className="card report-stat">
          <div className="v">{data.attentivenessPct ?? '—'}%</div>
          <div className="l">Attentiveness</div>
        </div>
        <div className="card report-stat">
          <div className="v">{score}%</div>
          <div className="l">Quiz ({correct}/{total})</div>
        </div>
        <div className="card report-stat">
          <div className="v">{violations.length}</div>
          <div className="l">Violations</div>
        </div>
        <div className="card report-stat">
          <div className="v">{Math.round(totalMs / 1000)}s</div>
          <div className="l">Duration</div>
        </div>
      </div>

      <div className="card mt-20">
        <h3 style={{ marginTop: 0 }}>Timeline</h3>
        <div className="timeline">
          {violations.map((v, i) => {
            const dur = Math.max(v.tEnd - v.tStart, 1500);
            const left = (v.t / totalMs) * 100;
            const width = (dur / totalMs) * 100;
            return (
              <div
                key={i}
                className={`ev ${v.type}`}
                style={{ left: `${left}%`, width: `${Math.max(0.5, width)}%` }}
                title={`${v.type} @ ${Math.round(v.t / 1000)}s`}
              />
            );
          })}
        </div>
        <div className="row mt-12">
          {Object.entries(VIOLATION_LABELS).map(([k, label]) => (
            <span key={k} className="status-pill">
              <span className="dot" style={{ background: 'currentColor' }} />
              <span className={`ev ${k}`} style={{ width: 10, height: 10, display: 'inline-block', borderRadius: 2, marginRight: 6 }} />
              {label}: {counts[k] || 0}
            </span>
          ))}
        </div>
      </div>

      <div className="card mt-20">
        <h3 style={{ marginTop: 0 }}>Answers</h3>
        {answers.length === 0 ? (
          <div className="muted">No checkpoints reached.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr className="muted small">
                <th align="left">Section</th>
                <th align="left">Question</th>
                <th align="left">Picked</th>
                <th align="left">Correct?</th>
                <th align="left">Latency</th>
              </tr>
            </thead>
            <tbody>
              {answers.map((a, i) => (
                <tr key={i} style={{ borderTop: '1px solid var(--border)' }}>
                  <td>{a.section}</td>
                  <td>{a.q}</td>
                  <td>{String(a.picked)}</td>
                  <td>{a.type === 'mcq' ? (a.correct ? '✓' : '✗') : '—'}</td>
                  <td>{a.latencyMs}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
