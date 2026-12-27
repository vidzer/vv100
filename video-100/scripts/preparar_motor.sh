#!/usr/bin/env bash
# Descarga (una sola vez) el motor Explainer Video y sus dependencias.
# Uso: source preparar_motor.sh   -> deja EXPLAINER_ROOT listo.
set -e
EXPLAINER_ROOT="${EXPLAINER_ROOT:-$HOME/.cache/doorlessai/explainer-video}"
if [ ! -f "$EXPLAINER_ROOT/core/runtime/stage.js" ]; then
  mkdir -p "$(dirname "$EXPLAINER_ROOT")"
  git clone --depth 1 https://github.com/doorlessai/explainer-video.git "$EXPLAINER_ROOT"
fi
if [ ! -d "$EXPLAINER_ROOT/node_modules/three" ]; then
  npm --prefix "$EXPLAINER_ROOT" install --no-audit --no-fund
fi
python3 -c "import edge_tts" 2>/dev/null || pip install -q edge-tts 2>/dev/null || pip install -q --break-system-packages edge-tts || true
command -v ffmpeg >/dev/null || echo "AVISO: falta ffmpeg (necesario para renderizar)."
# Copia los estilos propios de esta skill (por ejemplo "silbon") a la carpeta de estilos del motor.
PROPIOS="$(cd "$(dirname "${BASH_SOURCE[0]}")/../estilos-propios" 2>/dev/null && pwd || true)"
if [ -n "$PROPIOS" ]; then cp -R "$PROPIOS"/. "$EXPLAINER_ROOT/styles/"; fi
export EXPLAINER_ROOT
echo "Motor listo en $EXPLAINER_ROOT"
