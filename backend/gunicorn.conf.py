"""Configuração do gunicorn, lida sozinha da pasta de onde ele sobe (`/app` na imagem).

É o formato padrão do log de acesso, com os mesmos campos na mesma ordem, menos a consulta da URL e a página
de origem: as duas podem levar o nome ou o e-mail digitado na busca das listas (RF-172).
"""

access_log_format = '%(h)s %(l)s %(u)s %(t)s "%(m)s %(U)s %(H)s" %(s)s %(b)s "-" "%(a)s"'

# Cada processo atende quatro pedidos ao mesmo tempo. Com um só, dois anexos subindo por uma internet lenta
# paravam a API para todo mundo. São no máximo oito conexões com o banco, das 30 que ele aceita.
threads = 4

# Com threads, o gunicorn promete manter a conexão aberta e a fecha 2 segundos depois. Quem a reaproveita
# nessa hora, o proxy ou o app, perde o pedido, e uma escrita não é reenviada. Com zero, cada resposta avisa
# que a conexão fecha.
keepalive = 0
