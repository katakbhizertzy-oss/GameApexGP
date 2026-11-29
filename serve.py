# Server statis APEX GP: seperti `python -m http.server`, tapi browser selalu cek ulang file (tanpa cache usang).
# Pakai: python serve.py [port]   (default 8080)
import sys, http.server, socketserver
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store' if self.path.split('?')[0].endswith(('.html', '.js', '.mjs', '/')) else 'no-cache, must-revalidate'); super().end_headers()
    def log_message(self, *a): pass
http.server.SimpleHTTPRequestHandler.extensions_map.update({'.glb': 'model/gltf-binary', '.js': 'text/javascript', '.mjs': 'text/javascript'})
socketserver.TCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(('', int(sys.argv[1]) if len(sys.argv) > 1 else 8080), H) as s:
    print('APEX GP v10 -> http://localhost:%s' % (sys.argv[1] if len(sys.argv) > 1 else 8080)); s.serve_forever()
