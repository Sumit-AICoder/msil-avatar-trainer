import { Routes, Route, Navigate } from 'react-router-dom';
import ModuleSelect from './pages/ModuleSelect.jsx';
import PreCheck from './pages/PreCheck.jsx';
import Session from './pages/Session.jsx';
import Report from './pages/Report.jsx';

export default function App() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark">MSIL</span>
          <span className="brand-name">Salesman Training</span>
        </div>
        <div className="brand-sub">AI Avatar Instructor · Proctored E-Learning</div>
      </header>
      <main className="app-main">
        <Routes>
          <Route path="/" element={<ModuleSelect />} />
          <Route path="/precheck/:moduleId" element={<PreCheck />} />
          <Route path="/session/:moduleId" element={<Session />} />
          <Route path="/report/:moduleId" element={<Report />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
