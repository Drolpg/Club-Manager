"""Configuração do gunicorn, lida sozinha da pasta de onde ele sobe (`/app` na imagem).

O log de acesso é ligado e formatado só aqui. Um argumento na linha de comando valeria por cima.
"""

accesslog = "-"

# Os campos do formato padrão, na mesma ordem, com "-" no lugar do que pode dizer quem pediu ou o que procura:
# o endereço de rede, o usuário do cabeçalho `Authorization`, a consulta da URL, a página de origem, que pode
# ser a de um link de uso único, e o navegador.
access_log_format = '- - - %(t)s "%(m)s %(U)s %(H)s" %(s)s %(b)s "-" "-"'

# Cada processo atende quatro pedidos ao mesmo tempo. Com um só, dois anexos subindo por uma internet lenta
# paravam a API para todo mundo. São no máximo oito conexões com o banco, das 30 que ele aceita.
threads = 4

# Com threads, o gunicorn promete manter a conexão aberta e a fecha 2 segundos depois. Quem a reaproveita
# nessa hora, o proxy ou o app, perde o pedido, e uma escrita não é reenviada. Com zero, cada resposta avisa
# que a conexão fecha.
keepalive = 0
