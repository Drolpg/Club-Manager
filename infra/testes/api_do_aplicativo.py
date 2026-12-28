"""No lugar da API, em aplicativo.sh: confere o cookie, recebe o envio e manda o proxy entregar o arquivo.

O cookie `sessao=1` faz as vezes da sessão. A rota `/pico/` diz quantos pedidos já foram atendidos juntos,
e a do `assetlinks.json` responde sem sessão, como a de verdade.
"""

import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

trava = threading.Lock()
agora = pico = 0


class Api(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _responder(self, codigo: int, corpo: bytes = b"", **cabecalhos: str) -> None:
        self.send_response(codigo)
        for nome, valor in cabecalhos.items():
            self.send_header(nome.replace("_", "-"), valor)
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def do_GET(self) -> None:
        global agora, pico
        with trava:
            agora += 1
            pico = max(pico, agora)
        try:
            if self.path == "/pico/":
                self._responder(200, str(pico).encode())
            elif self.path == "/api/v1/aplicativo/assetlinks/":
                self._responder(200, b"[]", Content_Type="application/json")
            elif "sessao=1" not in self.headers.get("Cookie", ""):
                self._responder(401, b"entre")
            elif self.path.endswith("/arquivo/"):
                self._responder(
                    200,
                    Content_Type="application/vnd.android.package-archive",
                    Content_Disposition='attachment; filename="club-manager-1.2.0.apk"',
                    Cache_Control="private, no-store",
                    X_Content_Type_Options="nosniff",
                    X_Accel_Redirect="/versao.apk",
                )
            else:
                self._responder(200, b"outra rota")
        finally:
            with trava:
                agora -= 1

    def do_POST(self) -> None:
        esperado = int(self.headers["Content-Length"])
        recebido = 0
        while recebido < esperado and (parte := self.rfile.read(min(65536, esperado - recebido))):
            recebido += len(parte)
        if recebido < esperado:
            raise ConnectionError("corpo cortado")
        print("inteiro", recebido, flush=True)
        self._responder(200)


# Dentro de um contêiner descartável, numa rede só dele.
ThreadingHTTPServer(("0.0.0.0", 8000), Api).serve_forever()
