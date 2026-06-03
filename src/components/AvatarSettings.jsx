// Instructor / avatar settings modal. Three practical options:
//   1. Illustrated 2D instructor (default — zero setup, works offline)
//   2. Upload a custom .glb file (any 3D avatar — VRoid, Mixamo, Avaturn,
//      Ready Player Me, etc.). Stored locally in IndexedDB and loaded as a
//      blob URL at runtime.
//   3. Paste a direct .glb URL (advanced — must support CORS).
//
// The previous Ready Player Me public-creator flow is gone (RPM moved to a
// developer-only embed model), so we no longer link there.

import { useEffect, useState } from 'react';

const URL_KEY = 'msil:avatarUrl';            // remote .glb URL
const RENDERER_KEY = 'msil:avatarRenderer';  // '2d' | '3d'
const IDB_DB = 'msil-avatar';
const IDB_STORE = 'glb';
const IDB_KEY = 'current';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putGlb(blob) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(blob, IDB_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadGlbBlobUrl() {
  // Returns a blob URL for the stored .glb, or null.
  try {
    const db = await openDb();
    const blob = await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (!blob) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

async function clearGlb() {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = resolve;
    });
  } catch {}
}

export function getSavedAvatarUrl() {
  try { return localStorage.getItem(URL_KEY) || ''; } catch { return ''; }
}

export function getSavedRenderer() {
  try {
    return localStorage.getItem(RENDERER_KEY) ||
      (import.meta.env.VITE_AVATAR_RENDERER || '2d').toLowerCase();
  } catch { return '2d'; }
}

export default function AvatarSettings({ open, onClose }) {
  const [renderer, setRenderer] = useState(getSavedRenderer());
  const [url, setUrl] = useState(getSavedAvatarUrl());
  const [hasLocalGlb, setHasLocalGlb] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    (async () => {
      const u = await loadGlbBlobUrl();
      setHasLocalGlb(!!u);
      if (u) URL.revokeObjectURL(u); // we only wanted to check existence
    })();
  }, [open]);

  if (!open) return null;

  async function applyAndReload(updates = {}) {
    try {
      if ('renderer' in updates) localStorage.setItem(RENDERER_KEY, updates.renderer);
      if ('url' in updates) {
        if (updates.url) localStorage.setItem(URL_KEY, updates.url);
        else localStorage.removeItem(URL_KEY);
      }
    } catch {}
    window.location.reload();
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.glb$/i.test(file.name)) {
      alert('Please upload a .glb file (binary glTF).');
      return;
    }
    setBusy(true);
    try {
      await putGlb(file);
      try {
        localStorage.removeItem(URL_KEY);
        localStorage.setItem(RENDERER_KEY, '3d');
      } catch {}
      window.location.reload();
    } catch (err) {
      console.error(err);
      alert('Could not save the avatar locally: ' + err.message);
      setBusy(false);
    }
  }

  async function removeLocalGlb() {
    setBusy(true);
    await clearGlb();
    window.location.reload();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        style={{ maxWidth: 580 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="muted small">Personalize the instructor</div>
        <h3 style={{ marginTop: 4 }}>Choose your AI Instructor</h3>

        <div className="settings-section">
          <h4 className="settings-h">1. Illustrated 2D instructor</h4>
          <p className="muted small" style={{ margin: '4px 0 10px' }}>
            Animated SVG instructor with lip-sync. Works offline, no setup.
            <strong> Recommended.</strong>
          </p>
          <button
            className={`btn ${renderer === '2d' ? 'primary' : ''}`}
            disabled={busy}
            onClick={() => applyAndReload({ renderer: '2d' })}
          >
            {renderer === '2d' ? 'Currently using · 2D' : 'Use illustrated 2D'}
          </button>
        </div>

        <div className="settings-section">
          <h4 className="settings-h">2. Upload your own 3D avatar (.glb)</h4>
          <p className="muted small" style={{ margin: '4px 0 10px' }}>
            Bring any .glb file — exported from{' '}
            <a href="https://vroid.com/en/studio" target="_blank" rel="noreferrer"
              style={{ color: 'var(--accent)' }}>VRoid Studio</a>,{' '}
            <a href="https://avaturn.me/" target="_blank" rel="noreferrer"
              style={{ color: 'var(--accent)' }}>Avaturn</a>, Blender, or any 3D source.
            For lip-sync the model must include <em>ARKit</em> + <em>Oculus visemes</em> blend shapes.
          </p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <label className="btn">
              📁 Upload .glb file
              <input
                type="file" accept=".glb,model/gltf-binary"
                onChange={handleFile} disabled={busy}
                style={{ display: 'none' }}
              />
            </label>
            {hasLocalGlb && (
              <button className="btn ghost" disabled={busy} onClick={removeLocalGlb}>
                Remove uploaded avatar
              </button>
            )}
          </div>
        </div>

        <div className="settings-section">
          <h4 className="settings-h">3. Custom .glb URL (advanced)</h4>
          <p className="muted small" style={{ margin: '4px 0 10px' }}>
            Direct URL to a publicly-hosted .glb. Must allow CORS from this origin.
          </p>
          <input
            type="text" value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://your-cdn.example.com/instructor.glb"
            style={{
              width: '100%', padding: '10px 12px',
              background: 'var(--bg-elev)', color: 'var(--text)',
              border: '1px solid var(--border)', borderRadius: 8, fontSize: 13,
            }}
          />
          <div className="row" style={{ marginTop: 8 }}>
            <button
              className="btn"
              disabled={busy || !url.trim()}
              onClick={() => applyAndReload({ url: url.trim(), renderer: '3d' })}
            >
              Use this URL
            </button>
          </div>
        </div>

        <div className="row" style={{ marginTop: 22 }}>
          <div className="spacer" />
          <button className="btn ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
