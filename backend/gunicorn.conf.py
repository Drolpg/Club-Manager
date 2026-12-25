"""Configuração do gunicorn, lida sozinha da pasta de onde ele sobe (`/app` na imagem).

É o formato padrão do log de acesso, com os mesmos campos na mesma ordem, menos a consulta da URL e a página
de origem: as duas podem levar o nome ou o e-mail digitado na busca das listas (RF-172).
"""

access_log_format = '%(h)s %(l)s %(u)s %(t)s "%(m)s %(U)s %(H)s" %(s)s %(b)s "-" "%(a)s"'
