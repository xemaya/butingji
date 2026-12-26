# 本地看游戏：python3 tools/serve.py [端口] [--lan]
# 默认只有这台电脑能打开；加 --lan，同一个网络里的手机也能打开
import http.server, os, re, subprocess, sys, pathlib
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
class H(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        path = pathlib.Path(self.translate_path(self.path)).resolve()
        base = pathlib.Path.cwd()
        if (not path.is_relative_to(base) or any(p.startswith('.') for p in path.relative_to(base).parts)
                or path.suffix in ('.keystore', '.jks', '.pem', '.key') or (path.is_dir() and not (path/'index.html').exists())):
            self.send_error(404); return None
        return super().send_head()
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 64
    def handle_error(self, request, client_address):
        # 切关会取消上一台仍在传输的高清贴图及模型请求。
        if not isinstance(sys.exc_info()[1], (BrokenPipeError, ConnectionResetError)):
            super().handle_error(request, client_address)

def addresses():  # 只要家里、公司里常见的局域网地址；代理软件的虚拟网卡手机连不上，不列
    for cmd in (['ifconfig'], ['ip', '-4', 'addr'], ['ipconfig']):
        try: out = subprocess.run(cmd, capture_output=True, timeout=5).stdout.decode(errors='ignore')
        except (OSError, subprocess.TimeoutExpired): continue
        L = re.findall(r'(?:inet |IPv4[^\n:]*: )((?:192\.168|10\.\d+|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+)', out)
        if L: return L
    return []
lan = '--lan' in sys.argv; port = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8766)
server = Server(('0.0.0.0' if lan else '127.0.0.1', port), H)
print(f'http://localhost:{port}', flush=True)
if lan: print(*([f'手机打开 http://{a}:{port}' for a in addresses()] or ['没找到局域网地址，手机可能打不开']), sep='\n', flush=True)
server.serve_forever()
