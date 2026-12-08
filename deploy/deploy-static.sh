#!/usr/bin/env bash
# Keep the live bind-mounted directory and old browser chunks available.
set -euo pipefail
umask 022
frontend_lsp_enabled=${VITE_LSP_ENABLED:-false}
if [[ $# -gt 0 ]]; then
  if [[ $# -ne 2 || "$1" != --frontend-lsp-enabled ]]; then
    echo 'Usage: deploy-static.sh [--frontend-lsp-enabled true|false]' >&2
    exit 2
  fi
  frontend_lsp_enabled=$2
fi
case "$frontend_lsp_enabled" in
  true|false) ;;
  *) echo 'Frontend LSP mode must be true or false' >&2; exit 2 ;;
esac
export VITE_LSP_ENABLED=$frontend_lsp_enabled
repository=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
cd "$repository"
live="$repository/dist"
staging=$(mktemp -d "${TMPDIR:-/tmp}/zoj-frontend-build.XXXXXXXX")
entry=''
version=''
cleanup() {
  [[ -z "$entry" ]] || rm -f -- "$entry"
  [[ -z "$version" ]] || rm -f -- "$version"
  rm -rf -- "$staging"
}
trap cleanup EXIT
npm run build -- --outDir "$staging" --emptyOutDir
test -s "$staging/index.html"
test -d "$staging/assets"
node --input-type=module - "$staging" "$frontend_lsp_enabled" <<'NODE'
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { loadEnv } from 'vite';
const staging = process.argv[2];
const lspEnabled = process.argv[3] === 'true';
const manifestPath = path.join(staging, 'version.json');
if (fs.statSync(manifestPath).size > 16384) throw new Error('Invalid frontend version manifest');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const ssoOrigin = loadEnv('production', process.cwd(), 'VITE_').VITE_ZOJ_SSO_ORIGIN?.trim();
const configuredVersion = manifest.revision && ssoOrigin
  ? `${manifest.revision}-sso-${createHash('sha256').update(new URL(ssoOrigin).origin).digest('hex').slice(0, 12)}`
  : manifest.revision;
const baseVersion = process.env.ZOJ_FRONTEND_VERSION?.trim() ?? configuredVersion;
const expectedVersion = baseVersion && lspEnabled ? `${baseVersion}-lsp` : baseVersion;
const html = fs.readFileSync(path.join(staging, 'index.html'), 'utf8');
function attribute(tag, name) {
  return tag.match(new RegExp('\\b' + name + '=["\']([^"\']*)["\']', 'i'))?.[1];
}
const versions = [...html.matchAll(/<meta\b[^>]*>/gi)]
  .map(([tag]) => tag)
  .filter((tag) => attribute(tag, 'name') === 'zoj-frontend-version');
const entries = [...html.matchAll(/<script\b[^>]*>/gi)]
  .map(([tag]) => tag)
  .filter((tag) => attribute(tag, 'type') === 'module')
  .map((tag) => attribute(tag, 'src'));
if (
  manifest.schemaVersion !== 1 ||
  typeof manifest.version !== 'string' ||
  !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(manifest.version) ||
  manifest.version !== expectedVersion ||
  !(manifest.revision === null || (typeof manifest.revision === 'string' && /^[a-f0-9]{40,64}$/.test(manifest.revision))) ||
  typeof manifest.builtAt !== 'string' ||
  !Number.isFinite(Date.parse(manifest.builtAt)) ||
  typeof manifest.entry !== 'string' ||
  !/^\/assets\/[a-zA-Z0-9._/-]+\.js$/.test(manifest.entry) ||
  manifest.entry.split('/').some((part) => part === '.' || part === '..') ||
  versions.length !== 1 ||
  attribute(versions[0], 'content') !== manifest.version ||
  !entries.includes(manifest.entry)
) throw new Error('Frontend entry and version manifest do not match');
const entry = fs.statSync(path.join(staging, manifest.entry));
if (!entry.isFile() || entry.size === 0) throw new Error('Frontend version entry is missing');
NODE
mkdir -p "$live"
# No --delete: tabs using the previous release still need its lazy chunks.
# Do not replace dist itself: running nginx/API containers bind-mount it.
rsync -rlt --delay-updates --exclude=/index.html --exclude=/version.json "$staging/" "$live/"
# Prepare both files before publishing. Version detection must never announce
# a release whose entry point has not been published yet.
entry=$(mktemp "$live/.index.XXXXXXXX")
version=$(mktemp "$live/.version.XXXXXXXX")
cp -- "$staging/index.html" "$entry"
cp -- "$staging/version.json" "$version"
chmod 644 "$entry"
chmod 644 "$version"
touch "$entry"
mv -f -- "$entry" "$live/index.html"
entry=''
mv -f -- "$version" "$live/version.json"
version=''
echo 'Frontend static files published; existing services and chunks retained.'
