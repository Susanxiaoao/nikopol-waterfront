#!/bin/zsh
# Double-click in Finder. Keep this Terminal window open while using the webpage.
set -eu
cd -- "${0:A:h}"

if [[ ! -x node_modules/.bin/node || ! -f node_modules/vite/bin/vite.js ]]; then
  print 'Project dependencies are missing. In this folder, run npm ci, then try again.'
  read -r '?Press Return to close.'
  exit 1
fi

project_id='nikopol-waterfront-final-preview'
for port in {5173..5182}; do
  url="http://127.0.0.1:${port}"
  identity=$(/usr/bin/curl --noproxy '*' -fsS --max-time 1 "${url}/nikopol-project.txt" 2>/dev/null || true)
  if [[ "$identity" == "$project_id" ]]; then
    print "Nikopol is already running: ${url}"
    /usr/bin/open "${url}/story.html"
    exit 0
  fi
  if /usr/sbin/lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    continue
  fi
  print "Starting Nikopol: ${url}"
  print 'Keep this Terminal window open. Press Control-C here to stop the webpage server.'
  exec ./node_modules/.bin/node ./node_modules/vite/bin/vite.js --host 127.0.0.1 --port "$port" --strictPort --open /story.html
 done

print 'Ports 5173–5182 are busy. Stop an unused local development server, then try again.'
read -r '?Press Return to close.'
exit 1
