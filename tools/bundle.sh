#!/usr/bin/env bash
# Siteyi (fetih dalı) uygulamanın www klasörüne paketler.
# Kullanım: tools/bundle.sh <site_klasörü>
set -euo pipefail
SITE="${1:?site klasörü}"; ROOT="$(cd "$(dirname "$0")/.." && pwd)"; WWW="$ROOT/mobile/www"
rm -rf "$WWW" && mkdir -p "$WWW"
for d in index.html voice.js common covers fetih emlak vampir renk ciz tavla pisti isim zar; do cp -R "$SITE/$d" "$WWW/"; done
cp "$ROOT/tools/native.js" "$WWW/common/native.js"
cp "$ROOT/mobile/node_modules/@supabase/supabase-js/dist/umd/supabase.js" "$WWW/common/supabase.js"
# CDN yerine yerel supabase, her sayfaya köprü betiği
find "$WWW" -name '*.html' | while read -r f; do
  depth=$(( $(echo "${f#$WWW/}" | tr -cd '/' | wc -c) ))
  pre=""; for ((i=0;i<depth;i++)); do pre="../$pre"; done
  sed -i.bak -e "s#https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2#${pre}common/supabase.js#g" "$f"
  sed -i.bak -e "s#</head>#<script src=\"${pre}common/native.js\"></script></head>#" "$f"
  rm -f "$f.bak"
done
echo "www hazır: $(find "$WWW" -type f | wc -l) dosya"
