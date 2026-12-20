"""
Локальний сервер для розробки: python serve.py → http://127.0.0.1:5500
Відрізняється від `python -m http.server` тим, що забороняє браузеру кешувати
файли — зміни в JS/CSS видно одразу після оновлення сторінки.
"""
import http.server
import os

PORT = 5500


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    with http.server.ThreadingHTTPServer(('127.0.0.1', PORT), NoCacheHandler) as server:
        print(f'http://127.0.0.1:{PORT}')
        server.serve_forever()
