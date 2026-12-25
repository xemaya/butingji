# 本地看游戏：python3 tools/serve.py [端口] [--lan]
# 默认只有这台电脑能打开；加 --lan，同一个网络里的手机也能打开
import http.server, os, socket, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
lan = '--lan' in sys.argv; port = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8766)
print(f'http://localhost:{port}', flush=True)
if lan:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: s.connect(('192.0.2.1', 9)); print(f'手机打开 http://{s.getsockname()[0]}:{port}', flush=True)  # 不发数据，只为问出本机在局域网里的地址
    except OSError: print('没连网，手机打不开', flush=True)
    finally: s.close()
http.server.ThreadingHTTPServer(('0.0.0.0' if lan else '127.0.0.1', port), H).serve_forever()
