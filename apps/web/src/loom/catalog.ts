/**
 * Lens catalog: built-in manifests + any saga-defined ones. The catalog
 * lives in the registry; this module exposes a `bootLensCatalog()`
 * helper called once at app start.
 *
 * Saga-defined Lenses are loaded by reading
 * `<saga>/.loreweave/lenses/*.yaml` via the dev-server middleware. In
 * Phase 4 contributed renderers register themselves via the same Loom
 * APIs.
 */
import { BUILTIN_LENSES } from './builtin-lenses.js';
import type { LensManifest } from './manifest.js';
import {
  clearLensManifests,
  listLensManifests,
  registerLensManifest,
} from './registry.js';

let booted = false;

/**
 * Register the built-in Lens manifests. Idempotent — safe to call from
 * `main.tsx` once and from individual tests via `_resetLoom`.
 */
export function bootLensCatalog(): void {
  if (booted) return;
  for (const m of BUILTIN_LENSES) {
    registerLensManifest(m);
  }
  booted = true;
}

/**
 * Reset the active manifest set to built-ins and apply a Saga's custom
 * lenses/overrides cleanly so lenses from a previously loaded Saga never leak.
 */
export function applySagaLenses(
  manifests: Array<Partial<LensManifest> & Pick<LensManifest, 'id'>>,
): void {
  clearLensManifests();
  for (const m of BUILTIN_LENSES) {
    registerLensManifest(m);
  }
  booted = true;
  for (const m of manifests) {
    registerLensManifest({
      ...m,
      builtin: false,
    });
  }
}

/** Test-only flag reset paired with `registry._resetLoom`. */
export function _resetCatalogBoot(): void {
  booted = false;
}

/**
 * Resolve the active lens list as currently registered. Returns
 * built-ins + any sage-defined manifests that were registered later.
 */
export function activeLenses(): LensManifest[] {
  return listLensManifests();
}
