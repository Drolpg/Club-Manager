"""No lugar da API, em corpo.sh: anota quando o pedido chega e, depois de ler tudo, o tamanho do corpo inteiro."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Api(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_POST(self) -> None:
        print("chegou", self.path, flush=True)
        total = 0
        if "Content-Length" in self.headers:
            esperado = int(self.headers["Content-Length"])
            total = len(self.rfile.read(esperado))
            if total < esperado:
                raise ConnectionError("corpo cortado")
        else:
            # Em pedaços: o tamanho de cada um, em hexadecimal, vem na linha antes dele. O último é zero.
            while tamanho := int(self.rfile.readline(), 16):
                total += len(self.rfile.read(tamanho))
                self.rfile.readline()
            self.rfile.readline()
        print("inteiro", total, flush=True)
        self.send_response(200)
        self.send_header("Content-Length", "0")
        self.end_headers()


# Dentro de um contêiner descartável, numa rede só dele.
ThreadingHTTPServer(("0.0.0.0", 8000), Api).serve_forever()
