// Decides how a release tag ships and hands the answer to the ship workflow (.github/workflows/ship.yml).
// Usage: node --experimental-strip-types scripts/release/ship.ts v1.2.3
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { listProductionUpdates } from './eas.ts';
import { fingerprintHash } from './fingerprint.ts';
import { isCritical, isNewestRelease, planShip } from './ship-logic.ts';

function git(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

/** Commit messages in this release: since the previous v* tag, or the whole history for the first one. */
function releaseCommitBodies(tag: string): string[] {
  let range = tag;
  try {
    range = `${git(['describe', '--tags', '--abbrev=0', '--match', 'v*', `${tag}^`])}..${tag}`;
  } catch {
    // no earlier release tag
  }
  return git(['log', '--format=%B%x00', range]).split('\0').map((s) => s.trim()).filter(Boolean);
}

function output(values: Record<string, string>) {
  const lines = Object.entries(values).map(([k, v]) => `${k}=${v}`);
  console.log(lines.join('\n'));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, lines.join('\n') + '\n');
}

const tag = process.argv[2];
if (!tag || !/^v\d+\.\d+\.\d+$/.test(tag)) {
  console.error('usage: ship.ts vX.Y.Z');
  process.exit(2);
}
const allTags = git(['tag', '--list', 'v*']).split('\n').filter(Boolean);
if (!isNewestRelease(tag, allTags)) {
  console.error(`${tag} is not the newest release, so it can't ship (it would replace newer code). Ship the newest v* tag instead; it includes ${tag}'s commits.`);
  process.exit(1);
}
const version = tag.slice(1);
const critical = isCritical(releaseCommitBodies(tag));
const hash = fingerprintHash({ REACH_APP_VERSION: version });
const hasNativeTag = git(['ls-remote', '--tags', 'origin', `refs/tags/native/${hash}`]) !== '';
const plan = planShip({ hash, hasNativeTag, critical, updates: hasNativeTag ? listProductionUpdates() : [] });

if (plan.path === 'blocked') {
  console.error(`${plan.reason} (${tag})`);
  process.exit(1);
}
output({
  path: plan.path,
  rollout: plan.path === 'ota' ? String(plan.rollout) : '',
  hash,
  critical: critical ? '1' : '0',
  version,
});
