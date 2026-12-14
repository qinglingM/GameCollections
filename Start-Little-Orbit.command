#!/bin/zsh
set -eu

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
site_dir="${0:A:h}/dist"

if [[ ! -f "$site_dir/index.html" ]]; then
  print -u2 '找不到 Little Orbit 的 dist/index.html。请把启动文件放在项目根目录。'
  exit 1
fi

if ! command -v python3 >/dev/null; then
  print -u2 '找不到 Python 3。请先安装 Python 3，再双击启动。'
  exit 1
fi

exec python3 - "$site_dir" <<'PY'
import errno
import subprocess
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

host, port = '127.0.0.1', 8791
url = f'http://{host}:{port}/'
handler = partial(SimpleHTTPRequestHandler, directory=sys.argv[1])

try:
    server = ThreadingHTTPServer((host, port), handler)
except OSError as error:
    if error.errno == errno.EADDRINUSE:
        sys.exit(f'端口 {port} 已有服务。若 Little Orbit 已启动，请直接打开 {url}')
    sys.exit(f'无法启动 Little Orbit：{error}')

with server:
    print(f'Little Orbit 已启动 · {url}\n保持此窗口开启。按 Control+C 停止。', flush=True)
    subprocess.Popen(['/usr/bin/open', url])
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
PY
