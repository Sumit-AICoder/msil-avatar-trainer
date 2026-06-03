// Loads training modules. We import each JSON file eagerly so Vite can bundle
// them at build time; adding a new module is a single import below.

import swift from '../modules/new-swift-2026.json';
import festive from '../modules/marketing-festive.json';
import waysOfWorking from '../modules/ways-of-working.json';

const REGISTRY = [waysOfWorking, swift, festive];

const REQUIRED = ['id', 'title', 'sections'];

function validate(mod) {
  for (const k of REQUIRED) {
    if (!(k in mod)) throw new Error(`Module "${mod?.id}" missing field: ${k}`);
  }
  if (!Array.isArray(mod.sections) || mod.sections.length === 0) {
    throw new Error(`Module "${mod.id}" must have at least one section`);
  }
  return mod;
}

export function listModules() {
  return REGISTRY.map(validate);
}

export function getModule(id) {
  const m = REGISTRY.find((m) => m.id === id);
  return m ? validate(m) : null;
}
