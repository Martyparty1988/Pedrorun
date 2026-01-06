import http.server
import socketserver
import socket

PORT = 5000
HOST = "0.0.0.0"

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

def run_server():
    socketserver.TCPServer.allow_reuse_address = True
    # Try to find a free port if 5000 is stubborn, but Replit needs 5000 for webview
    # So we just keep trying 5000 with reuse_address
    try:
        with socketserver.TCPServer((HOST, PORT), NoCacheHandler) as httpd:
            print(f"Serving at http://{HOST}:{PORT}")
            httpd.serve_forever()
    except OSError as e:
        print(f"Error starting server: {e}")
        import os
        # Last resort: try to kill whatever is on the port via python
        os.system("fuser -k 5000/tcp || true")
        # Retry once
        with socketserver.TCPServer((HOST, PORT), NoCacheHandler) as httpd:
            print(f"Retrying: Serving at http://{HOST}:{PORT}")
            httpd.serve_forever()

if __name__ == "__main__":
    run_server()
