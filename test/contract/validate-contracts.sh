#!/usr/bin/env bash
# Validates contracts/openapi.yaml and every contracts/examples/*.json against it.
# Uses npx, so the first run needs network access; the repo's dependency tree is not changed.
#
#   ./test/contract/validate-contracts.sh
#
# 1. Redocly lints the OpenAPI document.
# 2. js-yaml converts it to JSON, extract-schemas.mjs inlines the component refs.
# 3. ajv-cli validates each example against ProductList or Error (400/401 files are errors).
set -euo pipefail
cd "$(dirname "$0")/../.."

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

echo "== redocly lint =="
npx --yes @redocly/cli@latest lint contracts/openapi.yaml

echo "== extract schemas =="
npx --yes js-yaml@4 contracts/openapi.yaml > "$work/openapi.json"
node test/contract/extract-schemas.mjs "$work/openapi.json" "$work"

echo "== validate examples =="
for file in contracts/examples/*.json; do
  case "$file" in
    *.400.json | *.401.json) schema="Error" ;;
    *) schema="ProductList" ;;
  esac
  echo "-- $file -> $schema"
  npx --yes ajv-cli@5 validate --spec=draft2020 -s "$work/$schema.schema.json" -d "$file"
done

echo "contracts: all valid"
