import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export { THREE, RoomEnvironment };

export const THREE_SOURCE_REPO = 'https://github.com/mrdoob/three.js';
export const BUNDLED_THREE_REVISION = Number(THREE.REVISION) || 188;

export interface ThreeJsUpgradeStatus {
  installedVersion: string;
  installedRevision: number;
  latestVersion: string | null;
  latestTag: string | null;
  latestRevision: number | null;
  updateAvailable: boolean;
  upgraded?: boolean;
  sourceRepo: string;
  checkedRemote: boolean;
  message: string;
  checkedAt: string;
}

/**
 * Extracts the Three.js numeric revision from a GitHub tag ("r189") or semver ("0.189.0").
 */
export function parseThreeRevision(tagOrVersion: string | null | undefined): number | null {
  if (!tagOrVersion || typeof tagOrVersion !== 'string') return null;
  const trimmed = tagOrVersion.trim();
  const rMatch = /^r(\d{2,4})$/i.exec(trimmed);
  if (rMatch) return Number(rMatch[1]);
  const semverMatch = /^0\.(\d{2,4})\.\d+$/.exec(trimmed);
  if (semverMatch) return Number(semverMatch[1]);
  return null;
}

/**
 * Compares installed vs latest mrdoob/three.js versions (returns true when latest is strictly newer).
 */
export function isThreeUpgradeAvailable(
  installedVersion: string,
  latestTagOrVersion: string | null | undefined
): boolean {
  const currentRev = parseThreeRevision(installedVersion);
  const latestRev = parseThreeRevision(latestTagOrVersion);
  if (currentRev === null || latestRev === null) return false;
  return latestRev > currentRev;
}

/**
 * Converts a GitHub release tag ("r189") into its npm semver string ("0.189.0").
 */
export function revisionToSemver(revision: number): string {
  const safeRev = Math.max(100, Math.min(999, Math.floor(revision)));
  return `0.${safeRev}.0`;
}
