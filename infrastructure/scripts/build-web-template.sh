#!/usr/bin/env bash
# Builds the game's slim web export template (ADR-0016) from the pinned Godot
# source with infrastructure/godot/web_template.py, into
# .tools/web-template/web_nothreads_release.zip.
#
# Needs git and Python 3. Uses emcc from PATH when it is Emscripten
# $EM_VERSION (CI, via .github/actions/setup-godot), else installs that
# version into .tools/emsdk. Locally, about 10 minutes on 8 cores:
#   infrastructure/scripts/build-web-template.sh --install
# --install also copies it over the Web release template of the local Godot,
# so `pnpm game:export` uses it.
set -euo pipefail

EM_VERSION=4.0.11 # Godot 4.7's own web CI (.github/workflows/web_builds.yml)
repo=$(cd "$(dirname "$0")/../.." && pwd)
pinned=$(cat "$repo/.godot-version")
src="$repo/.tools/godot-src"
out="$repo/.tools/web-template"

emcc_version() { emcc --version 2>/dev/null | head -1 | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1 || true; }
# Without the right emcc on PATH (CI puts it there), use .tools/emsdk,
# installing it the first time (about 1 GB).
if [ "$(emcc_version)" != "$EM_VERSION" ]; then
  emsdk="$repo/.tools/emsdk"
  [ -d "$emsdk" ] || git clone -q --depth 1 https://github.com/emscripten-core/emsdk.git "$emsdk"
  "$emsdk/emsdk" install "$EM_VERSION" >/dev/null
  "$emsdk/emsdk" activate "$EM_VERSION" >/dev/null
  # shellcheck disable=SC1091
  source "$emsdk/emsdk_env.sh" >/dev/null 2>&1
fi
if [ "$(emcc_version)" != "$EM_VERSION" ]; then
  echo "Emscripten $EM_VERSION required, found '$(emcc_version)'." >&2
  exit 1
fi

if [ "$(git -C "$src" describe --tags 2>/dev/null || true)" != "$pinned" ]; then
  rm -rf "$src"
  git clone -q --depth 1 --branch "$pinned" https://github.com/godotengine/godot.git "$src"
fi

python3 -m venv "$repo/.tools/scons-venv"
"$repo/.tools/scons-venv/bin/pip" -q install scons==4.10.1
jobs=$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)
(cd "$src" && "$repo/.tools/scons-venv/bin/scons" platform=web target=template_release lto=full profile="$repo/infrastructure/godot/web_template.py" -j"$jobs")

mkdir -p "$out"
cp "$src/bin/godot.web.template_release.wasm32.nothreads.zip" "$out/web_nothreads_release.zip"
echo "Built $out/web_nothreads_release.zip"

if [ "${1:-}" = "--install" ]; then
  case "$(uname -s)" in
    Darwin) base="$HOME/Library/Application Support/Godot/export_templates" ;;
    MINGW* | MSYS* | CYGWIN*) base="$APPDATA/Godot/export_templates" ;;
    *) base="${XDG_DATA_HOME:-$HOME/.local/share}/godot/export_templates" ;;
  esac
  dest="$base/${pinned/-/.}"
  mkdir -p "$dest"
  [ -f "$dest/version.txt" ] || echo "${pinned/-/.}" > "$dest/version.txt"
  cp "$out/web_nothreads_release.zip" "$dest/web_nothreads_release.zip"
  echo "Installed as $dest/web_nothreads_release.zip"
fi
