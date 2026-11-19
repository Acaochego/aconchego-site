#!/usr/bin/env bash
# Copia as fixtures do contrato (DB01) do repo do app, que é a fonte da verdade.
# Pega da branch main de lá, sem alterar nada. Uso: ./scripts/sync-fixtures.sh [caminho-do-aconchego-ios]
set -euo pipefail
cd "$(dirname "$0")/.."
src="${1:-../aconchego-ios}"
ref="${FIXTURES_REF:-main}"
[ -d "$src/.git" ] || { echo "Não achei o repo do app em $src" >&2; exit 1; }
rm -rf fixtures/registration
mkdir -p fixtures
git -C "$src" archive "$ref" fixtures/registration | tar -x -C .
echo "fixtures/registration copiadas de $src ($ref, $(git -C "$src" rev-parse --short "$ref"))" | tee fixtures/SOURCE.txt
