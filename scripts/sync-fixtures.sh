#!/usr/bin/env bash
# Copia as fixtures do contrato (DB01) do repo do app, que é a fonte da verdade.
# Pega da branch main de lá, sem alterar nada.
# Uso: ./scripts/sync-fixtures.sh [caminho-do-aconchego-ios]
#      ou ACONCHEGO_IOS_DIR=/caminho/aconchego-ios npm run sync-fixtures
#      (sem nenhum dos dois, procura em ../aconchego-ios)
set -euo pipefail
cd "$(dirname "$0")/.."
src="${1:-${ACONCHEGO_IOS_DIR:-../aconchego-ios}}"
ref="${FIXTURES_REF:-main}"
[ -d "$src/.git" ] || { echo "Não achei o repo do app em $src. Passe o caminho: ./scripts/sync-fixtures.sh /caminho/aconchego-ios (ou ACONCHEGO_IOS_DIR=…)." >&2; exit 1; }
rm -rf fixtures/registration
mkdir -p fixtures
git -C "$src" archive "$ref" fixtures/registration | tar -x -C .
echo "fixtures/registration copiadas de aconchego-ios ($ref, $(git -C "$src" rev-parse --short "$ref"))" | tee fixtures/SOURCE.txt
