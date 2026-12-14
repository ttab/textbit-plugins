#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
COLLAB_REPO="${COLLAB_REPO:-$HOME/repos/elephant-collab}"
# Prefer a service tag. The resolved commit is recorded either way, so a branch name still pins
# the file to what was read.
REF="${1:?usage: update-service-html <service-ref>}"

dir=internal/mirror/testdata/html
out=__tests__/shared/fixtures/serviceHtml.json
commit="$(git -C "$COLLAB_REPO" rev-parse --short=7 "$REF^{commit}")"
if ! git -C "$COLLAB_REPO" cat-file -e "$commit:$dir" 2>/dev/null; then
  echo "no $dir at $REF ($commit)" >&2
  exit 1
fi

tmp="$(mktemp "$out.XXXXXX")"
trap 'rm -f "$tmp"' EXIT
node - "$COLLAB_REPO" "$REF" "$commit" "$dir" >"$tmp" <<'EOF'
const { execFileSync } = require('node:child_process')
const [repo, ref, commit, dir] = process.argv.slice(2)
const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' })

const cases = {}
for (const file of git('ls-tree', '--name-only', `${commit}:${dir}`).split('\n')) {
  if (file.endsWith('.json')) {
    cases[file.slice(0, -'.json'.length)] = JSON.parse(git('show', `${commit}:${dir}/${file}`))
  }
}

process.stdout.write(JSON.stringify({
  service: 'elephant-collab',
  commit,
  ref,
  source: `${dir}/*.json, verbatim; html is what the service's codec writes for tree, ` +
    'and tree is what it reads from html',
  cases
}, null, 2) + '\n')
EOF
chmod 644 "$tmp"
mv "$tmp" "$out"
echo "Updated $out from elephant-collab $REF ($commit)"
