import { useNavigate } from 'react-router-dom';
import { listModules } from '../services/moduleLoader.js';

export default function ModuleSelect() {
  const navigate = useNavigate();
  const modules = listModules();

  return (
    <div>
      <div className="row">
        <div>
          <h1 style={{ margin: '0 0 4px' }}>Training Modules</h1>
          <div className="muted">Pick a module to begin. Webcam-based proctoring is enabled.</div>
        </div>
      </div>

      <div className="module-grid">
        {modules.map((m) => (
          <div
            key={m.id}
            className="card module-card"
            onClick={() => navigate(`/precheck/${m.id}`)}
            role="button"
            tabIndex={0}
          >
            <span className="tag">{m.category}</span>
            <h3>{m.title}</h3>
            <p>{m.summary}</p>
            <div className="meta">
              {m.sections.length} sections · ~{m.estimatedMinutes} min
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
