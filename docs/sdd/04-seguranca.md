# Segurança

Modelo de ameaças, avaliação de LGPD e o relatório de vulnerabilidades de cada marco. Toda feature registra uma
revisão de segurança, e cada marco fecha com um relatório. Reproduzir um relatório significa rodar os comandos da
seção "Como reproduzir" dele.

## 1. Modelo de ameaças

| Campo | Valor |
| --- | --- |
| Atualizado em | 2026-12-27 |
| Diagrama base | [02-plan](02-plan.md), seção Containers |
| Responsável | o dono do projeto |
| Escopo desta versão | Marcos M2 a M11b da primeira etapa, A1 a A10 do aplicativo, o código da infraestrutura do M12, a `v1.2.0` e a `v1.3.0`. Cada marco seguinte acrescenta as ameaças do que entrega |

Feito uma vez neste marco, como desvio registrado em [03-tasks](03-tasks.md) (elemento do nível 3), porque o sistema passa a
guardar dados pessoais e a controlar o acesso a dados financeiros.

### Fronteiras de confiança

| Fronteira | Entre | Dados que atravessam |
| --- | --- | --- |
| Internet → `web` | Navegador de qualquer pessoa e o proxy | Senha, cookie de sessão, token de convite, credencial do Google, dados pessoais do cadastro |
| Internet → `web` (app) | O app no celular e o proxy | Senha, credencial do Google e token de acesso da sessão do aplicativo (no corpo da resposta de login e no cabeçalho `Authorization`); ID de instalação, plataforma e modelo do aparelho |
| `web` → `api` | Proxy e API, na rede interna do compose | Os mesmos, mais o IP do cliente no cabeçalho do proxy |
| `api` → Google | API e os servidores do Google | Token de identidade a validar; chaves públicas do Google |
| `api` e `worker` → e-mail | Sistema e o servidor SMTP | Endereço de e-mail, links de verificação, de recuperação e de troca de e-mail; texto dos avisos, que pode ter nome, valor e descrição |
| `api` e `worker` → `db` | Aplicação e banco | Todos os dados |
| `api` → `redis` → `worker` | Fila | IDs de usuário e tipo de e-mail; contadores de tentativas |
| Operador → servidor | Quem tem acesso ao servidor e os comandos `criar_admin` e `trocar_email` | Senha do admin e endereço novo de uma conta, digitados |
| Admin → convidado | Link de convite, enviado por fora (WhatsApp, e-mail pessoal) | Token de convite |
| `worker` → provedor de push | Sistema e o FCM, do Google | Credencial de curta duração obtida com a conta de serviço; token de push; título e texto fixos do tipo; ID da notificação |
| Provedor de push → aparelho | FCM e o celular | Os mesmos, sem a credencial |
| App → `api` (registro do aparelho) | O app e a API | Token de push e plataforma, com o token de acesso |

### STRIDE por elemento

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Login com senha | Adivinhar senha → limite de 5 tentativas em 15 minutos por conta e lugar, de 50 por conta, e limite por IP; política de senha | — | Login sem registro → fora da auditoria por volume; fica só no log (aceito) | Descobrir se uma conta existe → respostas e tempos iguais | Bloquear a conta de outro errando a senha de propósito → o bloqueio é temporário e a recuperação de senha continua disponível (aceito) | — |
| Login com Google | Token forjado ou de outro aplicativo → validar assinatura, público-alvo, validade e `email_verified` | — | — | — | Google fora do ar → o login por senha continua | Conta Google de quem não foi convidado → só entra e-mail que já tem conta |
| Convite | Link vazado é usado por outra pessoa → uso único, 24 horas, revogável; o admin confere quem entrou antes de classificar | Reusar o link → marcado como usado ao enviar o cadastro, com a linha bloqueada | Quem gerou → auditoria | Token em log ou no banco → só o hash é guardado; token no corpo da requisição | — | Convidado indevido vira diretor → nasce sem cargo e sem acesso a dados de gestão |
| Cadastro | Usar o e-mail de outra pessoa → só ativa com o link enviado àquele e-mail | — | — | Descobrir e-mails cadastrados pelo erro "em uso" → só com convite válido, e com limite por IP (aceito) | Encher o banco de cadastros pendentes → cada um exige um convite | — |
| Recuperação de senha | Tomar a conta pelo link → link de 1 hora e uso único, enviado só ao e-mail da conta | — | Redefinição → auditoria | Descobrir se o e-mail existe → resposta igual | Disparar e-mails em massa para alguém → 3 por hora por e-mail | — |
| Sessão | Roubar o cookie → `HttpOnly`, `Secure`, `SameSite=Lax`; nova chave no login | Forjar requisição em nome do usuário (CSRF) → token CSRF em toda escrita | — | — | — | Sessão de usuário desativado → conferida no banco a cada requisição |
| Sessão do aplicativo | Roubo do token no aparelho → armazenamento seguro do app; o usuário ou o admin encerra à distância; prazo de 30 dias sem uso. Token no caminho → HTTPS (M12) e o app de release recusa `http://` (RNF-22). Adivinhar o token → 256 bits | Forjar ou estender a sessão → o servidor decide prazo, dono e situação; o token não carrega dado | Quem abriu e encerrou → auditoria, um registro por sessão | Vazamento do banco → só o hash SHA-256 do token; token em log, URL, fila ou erro → nunca; a listagem não traz token, hash nem instalação | Encher de sessões → limite de 5 sessões válidas por usuário, com a mais antiga encerrada; limite por IP no login. Encerrar a sessão de outro pelo ID de instalação dele → o ID é aleatório e fica no armazenamento seguro (aceito) | Token de usuário desativado → `is_active` a cada requisição e encerramento explícito; token depois de redefinir a senha → encerramento explícito, na mesma transação |
| Rotas abertas do app (`acesso/app/`), usadas pelo site e, desde o A4, pelo app | Login forjado a partir de outro site → as rotas não declaram autenticação e um middleware tira os cookies de sessão e de CSRF antes da sessão do Django, então não há sessão a fixar nem cookie gravado | — | Iguais às do site | Respostas e tempos iguais às do site (mesmos serviços) | Mesmos limites por IP e por conta, compartilhados com o site | Nenhuma regra própria: os serviços do M2 decidem |
| App no aparelho (`mobile/`) | App de terceiro assinado com a chave de debug pública e o mesmo pacote pedindo credencial Google com o mesmo público → o cliente OAuth Android da chave de debug só existe num projeto Google de desenvolvimento, cujo client id web só a API local usa; produção com outro client id web e a chave de release (A11) | Build adulterado apontando para outro servidor → release só pelo canal do A11; fora do pacote de desenvolvimento o app recusa `http://` e não faz nenhuma requisição; escudo só por URL relativa à API | — (a auditoria é da API) | Token ou dado pessoal no aparelho → token e ID de instalação só no armazenamento seguro (Keystore), dados da API só em memória e limpos ao sair e em qualquer 401, backup do Android desligado, nenhum log no código do app; senha e credencial fora do cache de mutações; aparelho perdido → encerrar à distância (A1) | — | O app não decide permissão: a API recusa (RNF-16); nenhuma tela lê cargo, papel de admin ou código de permissão |
| Links de uso único no app | Link de outro endereço colado → o app só extrai o token pela forma do caminho e o manda à própria API, pela instância aberta; nunca abre nem pede o endereço colado. Outro app abrindo uma tela de token pelo esquema `clubmanager://` → nenhuma tela lê parâmetro de rota, tela de token sem o link colado em memória volta a "Abrir um link", e a rota inexistente só redireciona, sem mostrar o endereço | Token alterado ou cortado → a API decide (`CONVITE_INVALIDO`, `LINK_INVALIDO`); o app não confere o formato | — (a auditoria é da API) | Token do link em rota, parâmetro, cache, armazenamento, log ou URL → nunca: só no estado do fluxo, em memória, descartado no fim do fluxo, ao voltar a "Abrir um link", ao sair das telas do fluxo e ao abrir a sessão; só no corpo do pedido. Interceptação por outro app → os links não abrem o app (sem filtro de intenção), o usuário cola; App Links verificados no A11. Senha e credencial do Google → só no estado da tela, fora do cache, tiradas dele antes da resposta. Enumeração → reenvio e recuperação mostram a mesma frase em toda resposta da API. Histórico da área de transferência do teclado e miniatura de apps recentes → riscos aceitos pelo dono em 2026-12-08 (ações) | Os limites por IP e por conta da API, compartilhados com o site | O app não decide nada: convite, cadastro, verificação, recuperação e telefone são decididos pela API (RNF-16); nenhuma tela lê cargo, papel de admin ou permissão; as telas do fluxo só existem fora da sessão (RN-028) |
| Aprovações e anexos no app | Outro app abrindo o detalhe pelo esquema `clubmanager://solicitacao/<id>` → o ID não é segredo; fora da sessão, a rota leva à entrada; dentro, a API decide se quem pergunta vê a solicitação | Corpo de comando alterado → os corpos são os tipos do contrato e a API confere quem pode e a situação em cada comando; o app só troca a forma do teto digitado, sem cálculo | — (a auditoria é da API) | **Anexo no aparelho:** a cotação é baixada com o token para uma pasta do cache privado, com nome opaco, e apagada ao sair, em qualquer 401, no fim da sessão e na abertura seguinte; nada na galeria nem nos downloads; nada em log. Os arquivos escolhidos no app para enviar (comprovantes, cotação do gasto e do orçamento do evento) ficam só em `cache/envios/` até o envio, com as mesmas limpezas. **Visualizador do sistema:** o arquivo vai a outro app por `content://`, com leitura concedida; cópias feitas por esse app fogem do controle do app (risco aceito pelo dono em 2026-12-09 e mantido na revisão de 2026-12-22; ações). O relatório aberto no app (PDF, CSV ou ZIP) segue o mesmo caminho e o mesmo cache; o risco da cópia, com esses tipos, foi aceito pelo dono em 2026-12-19 (seção 29). **Cache HTTP do Android:** todo pedido do app diz `no-store`, e o cliente HTTP do sistema não grava a resposta em disco | Os limites da API, os de sempre | O app não decide nada (RNF-16): a aba aparece pelas ações gerais da API (ADR-026), e os botões do detalhe são os do campo `acoes`; nenhuma tela lê cargo, papel de admin ou código de permissão |
| Administração de usuários | — | Alterar outro usuário sem ser admin → permissão na view e no serviço | Quem desativou ou deu o papel → auditoria | Listar usuários sem ser admin → negado | Trancar todos para fora → ninguém desativa a si mesmo nem tira o próprio papel; o comando do servidor recupera | Diretor se tornar admin → só um admin dá o papel |
| Auditoria | — | Alterar ou apagar registro → gatilho no banco recusa `UPDATE` e `DELETE`; o modelo não oferece esses caminhos | É a própria mitigação de repúdio | Dado pessoal no registro → só IDs e códigos | — | — |
| Banco, Redis | Acesso direto pela rede → em produção nenhuma porta é publicada; em desenvolvimento, só em `127.0.0.1` | Idem | — | Vazamento do banco → senhas em Argon2, convites em hash; os demais dados pessoais ficam em claro (ver ações) | — | — |
| E-mail | Falsificar o remetente para enganar diretores → SPF e DKIM do domínio (M12) | — | — | Link interceptado no caminho → validade curta; TLS com o servidor SMTP | — | — |
| Comando `criar_admin` | — | — | Admin criado fora do sistema → auditoria, com ator "sistema" | Senha no histórico do terminal → o comando lê sem ecoar e não aceita senha por argumento | — | Quem tem o servidor cria um admin → é o controle esperado: o acesso ao servidor é a raiz de confiança |
| Registro do aparelho de push | Registrar um aparelho em nome de outro → só com o token de acesso, ligado à sessão do próprio usuário. Registrar o token de push de outra pessoa → o token não é devolvido por nenhuma rota; se alguém o obtiver fora do sistema, receberia no aparelho dela os pushes de quem registrou (sem conteúdo sensível) e desativaria o registro dela até o próximo login (risco aceito pelo dono; revisto em 2026-12-22) | O sistema decide usuário e sessão pelo token de acesso; o corpo não escolhe usuário nem sessão | Datas e motivo no aparelho; a sessão é auditada (A1) | Token de push em log, erro ou resposta → nunca; a resposta do registro não o devolve | Muitos registros → um ativo por sessão e cinco sessões por usuário (A1) | Nenhuma regra de permissão nova |
| Envio de push | Push forjado → só a conta de serviço do clube envia pelo projeto; a credencial fica só em variável de ambiente | O push leva só o ID; o app busca o conteúdo pela API com a própria sessão | Situação, motivo e tentativas no envio | **Tela de bloqueio:** título e texto fixos por tipo, sem valor nem nome; os que revelam a situação financeira do próprio destinatário usam o texto neutro da área (RN-030). **Push no aparelho de outro:** token único entre ativos, aparelho desativado ao encerrar a sessão e sessão conferida no envio (RN-029). **Saída sem rede:** o pedido que apaga o token de push não chega ao provedor; o app o repete com o encerramento pendente quando a rede volta (linha "Push no aparelho"). **Google:** recebe token, texto fixo e um ID opaco (suboperador, seção 2) | Provedor fora do ar → novas tentativas e falhou; o negócio não espera o push. Rajada de notificações (cobranças em lote) → uma tarefa por envio, na fila de sempre | — |
| Push no aparelho (app) | Toque com o ID de uma notificação de outra pessoa → a API responde 404 e o app abre a caixa, sem texto; toque sem sessão → descartado, e o login seguinte não o recupera | Dados do push alterados → o app lê só o ID (UUID) e busca o conteúdo pela API, com a própria sessão | — (a auditoria é da API) | **Bandeja e tela de bloqueio:** título e texto fixos do servidor; a bandeja é limpa ao sair, em qualquer 401 e ao marcar todas. **Troca de usuário:** o token de push é apagado no provedor ao sair; quem entra depois registra o dele. **Saída sem rede:** o token de acesso fica só como encerramento pendente no armazenamento seguro, repetido na abertura e na volta da rede; cada repetição apaga de novo o token de push e limpa a bandeja; os avisos que o provedor guardou enquanto o aparelho estava sem rede podem aparecer uma vez (risco aceito). O token de push nunca é gravado pelo app nem vai para log | — | O app não decide permissão; a aba é de todo usuário ativo (RNF-12, RNF-16) |
| Tratador de `SessaoDoAplicativoEncerrada` | — | Tratador com erro desfaz o encerramento da sessão → só desativa linhas do próprio módulo, sem rede; testado | — | — | — | — |
| Varredura dos envios pendentes | — | — | — | — | Varredura em dobro (agendador disparou duas vezes), ou varredura junto com a tarefa → o envio trava a linha e confere a situação antes de mandar; no máximo um pedido ao provedor por execução, e o mesmo envio só sai duas vezes se o processo cair entre a resposta do provedor e a gravação | — |

### Ações

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Adivinhação de senha | Limite por conta e por IP; política de senha | Implementada (M2) | `acesso/tests/test_sessao.py`, `acesso/tests/test_usuario.py` |
| Enumeração de contas | Respostas e tempos iguais | Implementada (M2) | RN-025; `acesso/tests/test_sessao.py`, `acesso/tests/test_senha.py`, `acesso/tests/test_cadastro.py` |
| Convite vazado | Uso único, 24 horas, revogação, hash | Implementada (M2) | `acesso/tests/test_convites.py`, `acesso/tests/test_cadastro.py` |
| CSRF e roubo de cookie | Atributos do cookie; CSRF | Implementada (M2) | ADR-008; `acesso/tests/test_sessao.py` |
| Computador compartilhado: "Sair" sem rede ou com a API em erro mostrava a tela de entrar, e o cookie seguia válido | O site só troca de tela com 2xx ou 401; nos outros casos, a pessoa continua logada e lê "Não foi possível sair. Tente de novo." | Implementada (A10) | `frontend/src/sair.test.tsx` |
| Acesso de usuário desativado | Sessão conferida a cada requisição | Implementada (M2) | `acesso/tests/test_usuarios_admin.py`, `acesso/tests/test_sessao.py` |
| Alteração da auditoria | Gatilho no banco | Implementada (M2) | `auditoria/tests/test_registro.py` |
| Sem HTTPS | Certificado e HSTS no proxy de produção | Planejada (M12) | ADR-016 |
| E-mail falsificado | SPF, DKIM e DMARC no domínio | Planejada (M12) | ADR-015 |
| Dados pessoais em claro no banco | Backup cifrado e disco cifrado na instância | Planejada (M12) | ADR-016 |
| Recusa sem como ligar a tela ao log | Toda recusa registrada leva o mesmo identificador da resposta, sem dado pessoal | Implementada (A10) | RNF-13; `tests/test_request_id_na_recusa.py` |
| Login sem trilha de auditoria | Só log | Aceita | Rever se houver incidente |
| Bloqueio de conta por terceiro | O bloqueio vale só para o lugar de onde vieram os erros; de muitos lugares, a conta para em 50 erros em 15 minutos, e o dono a libera redefinindo a senha | Implementada (ADR-032) | RF-006; `acesso/tests/test_bloqueio_por_lugar.py` |
| Enumeração de e-mail no cadastro, por quem tem convite | Limite por IP | Aceita | Technical-spec |
| Token do app roubado ou aparelho perdido | Armazenamento seguro; encerrar à distância pelo usuário (site ou app) e pelo admin; prazo sem uso | Implementada (A1) | CA-15 a CA-22 da sessão do aplicativo |
| CSRF nas rotas do app | Rotas sem autenticação e sem cookie; escrita com token sem cookie | Implementada (A1) | CA-12 a CA-14 |
| Token em log, banco ou erro | Só o hash; nunca em log, URL, fila, erro ou listagem | Implementada (A1) | CA-29, CA-30 |
| Clube sem nenhum admin por dois pedidos ao mesmo tempo, ou ação de quem acabou de perder o papel | Toda ação de admin sobre um usuário trava o ator e o alvo em ordem de ID e confere o ator de novo depois da trava | Implementada (A10) | RN-024; `acesso/tests/test_concorrencia_dos_admins.py`, `permissoes/tests/test_concorrencia_das_permissoes.py` |
| Sessão do aplicativo aberta com a senha antiga durante a redefinição, ou por quem é desativado no meio do login | Depois de travar o usuário, o login confere de novo o hash da senha e a situação; responde como senha errada | Implementada (A10) | RF-153; `acesso/tests/test_login_do_app_cruzado.py` |
| Operação repetida porque a fila fora do ar respondia erro depois de gravar | O agendamento depois do commit não propaga a falha, que vai para o log sem dado pessoal; a varredura repõe e-mail e push, a tarefa de hora em hora encerra o relatório, e o link do cadastro é reenviado a pedido | Implementada (A10) | RNF-10; `notificacoes/tests/test_fila_fora_do_ar.py`, `relatorios/tests/test_pedido_com_a_fila_fora_do_ar.py`, `acesso/tests/test_cadastro_com_a_fila_fora_do_ar.py` |
| Requisição presa, com a operação já gravada, porque a fila não responde | Prazo para conectar e publicar, uma só nova tentativa e, em cada transação, depois da primeira falha, nenhuma tentativa das tarefas que a varredura repõe | Implementada (A10) | RNF-10; `tests/test_fila.py` |
| Worker, que é um só, preso por um relatório sem fim | O fluxo de caixa cobre até 60 meses, e a geração tem tempo máximo: 10 minutos para virar falha com aviso, 11 para o worker encerrar o processo | Implementada (A10) | RN-033; `relatorios/tests/test_limites_da_geracao.py` |
| Sessão do site de um computador perdido volta a valer quando a pessoa é reativada | Desativar apaga as sessões do site da pessoa, além de encerrar as do aplicativo | Implementada (A10) | RF-012; `acesso/tests/test_restos_de_acesso.py` |
| Quem cadastrou o e-mail de outra pessoa entra com a senha que escolheu, depois de a dona verificar a conta pelo Google | A verificação pelo Google inutiliza a senha do cadastro; a dona cria outra pela recuperação de senha | Implementada (A10) | RF-007; `acesso/tests/test_restos_de_acesso.py` |
| API, com dois processos, presa pelo Google lento | O token é conferido antes de abrir a transação, com prazo de 5 segundos para conectar e para cada leitura; antes eram 120 | Implementada (A10) | RF-007; `tests/test_fronteiras_fora_do_ar.py` |
| Conta revelada pelo reenvio ou pela recuperação com a fila fora do ar | Mesma resposta e mesmo caminho com e sem conta: sem conta, a tarefa leva um ID que não é de ninguém; a falha vai para o log sem dado pessoal | Implementada (A10) | RN-025; `acesso/tests/test_links_com_a_fila_fora_do_ar.py` |
| Sem verificação em duas etapas | — | Aceita | Backlog |
| Push de um usuário no aparelho de outro | Token de push único entre os ativos; aparelho desativado ao encerrar a sessão do aplicativo; sessão conferida no envio; token recusado desativa o aparelho (RN-029, RF-161) | Implementada (A3: servidor e app) | `notificacoes/tests/test_registro_do_aparelho.py`, `test_desativacao_do_aparelho.py`, `test_envio_de_push.py`; `tests/test_push_ao_encerrar_sessoes.py`; no app, `src/telas/saidaComPush.test.tsx` |
| Avisos guardados pelo provedor depois de uma saída sem rede | Encerramento pendente repetido na abertura e na volta da rede, com o token de push apagado de novo e a bandeja limpa com o app aberto; texto fixo e neutro; visibilidade privada na tela de bloqueio segura; o toque pede login | Aceita pelo dono (2026-12-07) | Rever se o push passar a levar dado sensível; `src/sessao/encerramentoPendente.test.tsx` |
| Conteúdo na tela de bloqueio | Título e texto fixos por tipo, sem valor, nome ou dado pessoal; texto neutro da área para a situação financeira do próprio destinatário (RN-030) | Implementada (A3) | `notificacoes/tests/test_catalogo_do_push.py`, `test_envio_de_push.py` |
| Credencial do provedor vazada | Só em variável de ambiente, conferida na subida sem repetir o conteúdo; conta de serviço só com o papel do FCM; troca da chave pelo dono | Implementada (A3) | `tests/test_configuracao_do_push.py`, `notificacoes/tests/test_fcm.py` |
| Token de push guardado sem uso | Apagado ao desativar o aparelho; a linha fica (RNF-07) | Implementada (A3) | `notificacoes/tests/test_modelos_de_push.py` |
| Registro do token de push de outra pessoa | O token não sai por nenhuma rota nem vai para o log | Risco aceito pelo dono; mantido em 2026-12-22 | `notificacoes/tests/test_registro_do_aparelho.py`, `notificacoes/tests/test_log_do_registro_do_aparelho.py` |
| Transação aberta durante o pedido ao provedor | A trava de linha do envio segura a transação até o tempo limite de 10 s; com o worker em concorrência 1, ninguém mais espera a linha | Aceita no tamanho de hoje; rever se o worker crescer (ADR-006) | `notificacoes/tests/test_envio_de_push.py`, `test_trava_do_email.py` |
| Token do link interceptado por outro app | O Android só entrega ao app o link do domínio do clube depois de conferir a chave que o assina (App Links verificados). O app aceita só o endereço do build e só os três caminhos; o token fica em memória, fora da rota, e não age sobre a conta de quem já entrou | No código; falta a prova em aparelho | RF-203, ADR-023; `src/acesso/linkRecebido.test.ts`, `src/telas/linkDoSite.test.tsx` |
| Esquema `clubmanager://` como entrada de token | Nenhuma tela lê parâmetro de rota; tela de token sem o link colado volta a "Abrir um link"; rota inexistente só redireciona, sem mostrar o endereço | Implementada (A4) | `src/telas/esquema.test.tsx` |
| Token do link, senha ou credencial do Google no aparelho | Só em memória, fora de rota, cache, armazenamento, log e URL; descartados no fim do fluxo | Implementada (A4) | `src/telas/segurancaDoAcesso.test.tsx`, `src/telas/abrirLink.test.tsx` |
| Token do link no histórico da área de transferência do teclado | O app não lê a área de transferência sozinho nem a limpa (é do usuário e do sistema); o link vale uma vez e por pouco tempo (convite e verificação 24 horas, redefinição 1 hora); o campo do link não tem sugestão nem aprendizado do teclado | Risco aceito pelo dono em 2026-12-08 | Rever se surgir um uso real de leitura automática do link (A11) |
| Link visível na miniatura de apps recentes do Android | O campo do link é limpo ao perder o foco, e a captura de tela é bloqueada em "Entrar", "Abrir um link", "Cadastro", "Verificação", "Nova senha" e no link de convite gerado (ADR-027) | Implementada (A10); bloqueio de captura conferido no emulador; no celular, em 2026-12-24, a tela "Entrar" recusou a captura e saiu coberta na miniatura | `mobile/src/telas/bloqueioDeCaptura.test.tsx`, `mobile/src/seguranca/captura.test.tsx` |
| Respostas da API no cache HTTP em disco do Android | Achado na revisão do A5: o cliente HTTP do sistema gravava as respostas JSON da API (detalhes, caixa, filas, notificações, perfil) num cache em disco que continuava depois de sair. Todo pedido do app passa a levar `Cache-Control: no-store`, e o sistema não grava nem usa a resposta guardada; no A10, a API passou a enviar `Cache-Control: no-store` por padrão em toda resposta sob `/api/` sem diretiva própria (`kernel.cache.SemCacheNaApi`) | Implementada (A5 no app; A10 na API) | `mobile/src/api/semCacheEmDisco.test.ts`; `backend/kernel/tests/test_sem_cache.py` |
| Cópia heurística de resposta com dado financeiro ou pessoal em cache do navegador ou de intermediário | `Cache-Control: no-store` em toda resposta de `/api/` sem diretiva própria; respostas com diretiva própria mantêm o valor (`private, no-store` em anexos e relatórios; `public, max-age=300` nos ativos públicos da marca, ADR-021) | Implementada (A10) | `backend/kernel/tests/test_sem_cache.py` |
| Rota nova da API sem diretiva de cache | O middleware `kernel.cache.SemCacheNaApi` cobre toda resposta sob `/api/` por prefixo, sem lista de rotas nem acoplamento a módulos (ADR-001) | Implementada (A10) | `backend/kernel/tests/test_sem_cache.py`, `backend/tests/test_architecture.py` |
| Uma escrita gravada mais de uma vez com um só toque (seis pedidos de gasto, no emulador) | Quando a conexão cai antes da resposta, o cliente HTTP do Android (OkHttp) reenvia o pedido sozinho, e a API pode já ter gravado. O plugin `mobile/plugins/escrita-sem-repeticao.js` instala, antes de o React Native iniciar, um interceptador que dá um corpo de uso único a tudo o que não é `GET` nem `HEAD`, com um corpo vazio quando não há corpo: o OkHttp não o reenvia depois de começar a mandar, nem nas respostas 307, 308, 408, 421 e 503. A leitura continua com as novas tentativas. Se o arquivo gerado pelo Expo mudar, o `prebuild` falha. Quem envia de novo depois do erro, com o mesmo conteúdo, repete a chave de envio e recebe a resposta original ("A10: envio repetido") | Implementada (A10, Android). Conferida no emulador em 2026-12-23, com a conexão derrubada depois de a API gravar: um toque, um registro, no pedido de gasto, no lote de cobranças e na entrada com PDF. Não conferidos: a queda durante o `DELETE`, a rede real e o iOS. O envio próprio do `expo-file-system` monta o cliente sem a fábrica e escaparia; o app não o usa | `mobile/plugins/escritaSemRepeticao.test.ts` (só o texto gerado); roteiro no emulador |
| Anexo copiado pelo visualizador do sistema | O app entrega o arquivo ao visualizador por `content://`, com leitura concedida, a partir do cache privado; o visualizador pode oferecer guardar uma cópia (o do Drive oferece "Add to Drive"), e essa cópia foge do controle do app | Risco aceito pelo dono em 2026-12-09; mantido em 2026-12-22 e em 2026-12-26 | `src/telas/abrirVersaoDoDocumento.test.tsx` (só no cache, com nome opaco); no celular, os arquivos abriram, mas não se verificou se fica cópia |
| Relatório copiado pelo visualizador do sistema | O visualizador dá leitura a todos os aplicativos capazes de abrir o tipo, também CSV e ZIP, com dados financeiros e pessoais de várias pessoas; a cópia guardada foge do app e da expiração de 7 dias | Risco aceito pelo dono em 2026-12-19; mantido em 2026-12-22 e em 2026-12-26 | Rever se o relatório passar a ser enviado sozinho; `src/telas/segurancaDosRelatorios.test.tsx`; no celular, PDF e CSV abriram, mas não se verificou se fica cópia |
| Celular desbloqueado do admin ou de quem gerencia a marca | Ações administrativas (desativar, dar o papel de admin, classificar, conceder acesso total, desativar catálogos, cadastrar, editar e reativar uma chave Pix, trocar a padrão, desativar um estilo do clube e restaurar a marca) pedem confirmação em diálogo e, em seguida, a biometria ou a credencial de tela do aparelho (ADR-027); sem bloqueio de tela, são recusadas. Sessões revogáveis à distância e auditoria na transação | Implementada (A10); conferida no emulador com biometria simulada e PIN e, no celular, em 2026-12-24, com a digital e o PIN reais. Controle local: não é prova para o servidor | `mobile/src/telas/confirmacaoForteNasAcoes.test.tsx`, `mobile/src/telas/confirmacaoForteSessao.test.tsx` |
| Clique errado do admin no site: desativar, dar o papel de admin, classificar, conceder acesso total ou trocar a chave Pix sem confirmar | As mesmas ações do app pedem confirmação em diálogo, que diz o efeito. O foco vai para o diálogo, e não para o botão que confirma; Esc e "Cancelar" não enviam. O site não pede senha nem biometria: a sessão aberta num computador destravado continua valendo | Implementada (A10) | `frontend/src/confirmacaoDoAdmin.test.tsx`, `frontend/src/modal.test.tsx` |
| 17 avisos altos do `npm audit` do app (`plist` abaixo de 5.0.1, 12; `parse5` 7.x, 5) | `plist`, via `simple-plist`, `xcode` e `@expo/config-plugins`: só a geração do projeto nativo do iOS, que o app Android não usa; `parse5`, via `jsdom` e `jest-environment-jsdom`: só o ambiente de teste (a cadeia tinha 4 avisos no dia do aceite; o quinto é da mesma cadeia). Nenhum entra no APK, e as entradas são arquivos do próprio projeto. O passo do CI barra só falhas críticas (`--audit-level=critical`) | Risco aceito pelo dono em 2026-12-22 | Rever na próxima troca de SDK, se um dos dois passar a ir no app, ou se surgir versão corrigida na mesma versão maior; as altas são revistas no início de cada marco (D-67) |
| 2 avisos altos do `npm audit` em dependência que vai no app (`domutils` e `css-select`, do `react-native-svg`) | Consumo de CPU e estouro de pilha com documento muito aninhado. O trecho vulnerável só é usado por `react-native-svg/css`, que o app não importa; o app desenha formas próprias e não lê SVG de fora | Risco aceito pelo dono em 2026-12-23 | Revisão no início de cada marco; rever também se o app passar a ler SVG de fora |

### M3: permissões e auditoria

Elementos novos: catálogo de permissões, concessões (a cargo, setor ou usuário), classificação, portas de `acesso`
preenchidas por `permissoes`, rotas de histórico.

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Concessões e classificação | — | Alterar quem pode o quê sem ser admin → `EhAdmin` na rota e `exigir_admin` no serviço; `acesso.total` nunca passa em `EhAdmin` | Quem concedeu, revogou ou classificou → auditoria na mesma transação, com ator e alvo | Ver permissões de outro usuário → o detalhe é só do admin; `minhas/` devolve só as de quem pergunta | Conceder em massa → só o admin, e a concessão repetida não cria duplicata | Diretor dar permissão a si mesmo → só o admin concede. Acesso total virar admin → o acesso total só amplia o catálogo e nunca dá administração |
| Catálogo | — | Criar permissão pelo painel → o catálogo vive no código; código fora dele é recusado | — | — | — | **Permissão órfã:** concessão de um código que saiu do catálogo → ignorada na resolução (PER-R05) |
| Portas de `acesso` | — | — | — | — | — | **Porta sem implementação:** sem `permissoes` registrado, `acesso` usa o padrão seguro (convites só do admin; ninguém com cargo). Porta que responde "sim" demais → a sessão ainda tem de estar ativa, e o serviço confere de novo |
| Histórico | — | Alterar o histórico → a auditoria é imutável (gatilho do banco) | — | Ver o histórico sem direito → segue a regra do item (admin; convites, também quem os gerencia); só o nome do ator sai, nunca `dados` | — | — |
| Cargo, setor | — | Apagar para sumir com o rastro → não existe rota de apagar; só desativar | Renomear para confundir → auditoria de cada renomeação | — | — | — |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Elevação por concessão | Só admin concede; acesso total não administra | Implementada (M3) | CA-21, CA-24 |
| Porta sem implementação | Padrão seguro, testado com a porta restaurada | Implementada (M3) | `acesso/tests/test_portas.py` |
| Permissão órfã | Ignorada na resolução | Implementada (M3) | PER-R05; `test_permissao_fora_do_catalogo_e_ignorada` |
| Alteração de permissão sem rastro | Auditoria na transação | Implementada (M3) | CA-29 |
| Classificação com cargo ou setor desativado ao mesmo tempo | Classificar e conceder leem o cargo e o setor com trava; a classificação é recusada (`CARGO_INATIVO`, `SETOR_INATIVO`) | Implementada (A10) | PER-R07; `test_cargo_e_setor_com_trava.py` |
| Cargo, setor, categoria (de documento, de evento ou financeira) ou motivo de decisão editado sem dizer o que mudou | A auditoria guarda o texto antigo e o novo, que não são dados pessoais | Implementada (A10) | `test_auditoria_de_renomear.py`, `comunicacao/tests/test_edicao_da_categoria.py`, `eventos/tests/test_edicao_da_categoria.py`, `tests/test_auditoria_dos_textos_editados.py` |
| Escrita autenticada sem token CSRF respondia `PERMISSION_DENIED` e não `CSRF_FAILED` | `kernel.http.SessionAuthentication.enforce_csrf` converte a falha em `CSRF_FAILED`, no mesmo texto de `csrf_failure` | Corrigida (revisão do PR #2) | `backend/tests/test_csrf.py` |

### M4: notificações

Elementos novos: o registro e a caixa de notificações, o e-mail das notificações (fila), o despachante de eventos
em processo, as preferências de alerta, o sino e o aviso flutuante no site, e o Mailpit (só em desenvolvimento).

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Caixa e resumo (rotas) | Ler a caixa de outro com a sessão dele → só a sessão do dono; nada novo | Alterar o conteúdo de uma notificação → o modelo recusa e não há rota que grave conteúdo; `ler` só preenche `lida_em` na primeira vez | Dizer que não foi avisado → o registro guarda criação, leitura e resultado do e-mail, e não pode ser apagado | **Ler a caixa alheia:** toda consulta filtra pelo usuário logado; a de outro responde 404, igual à que não existe, inclusive para o admin; um cursor `antes` de outra pessoa responde 400. IDs são UUID 7, mas o filtro, e não o segredo do ID, é a defesa | Consulta a cada minuto por todos os diretores → duas contagens indexadas; `limite` de no máximo 50 | Admin ler a caixa dos outros → não existe rota nem permissão para isso (o admin audita pelos históricos dos itens) |
| Criação de notificação | **Notificação forjada:** só código do sistema cria (`notificar`, `registrar_tipo`); não há rota de criação, e o tipo desconhecido é erro de programação | Duplicar para encher a caixa → `chave` única por destinatário | — | Texto com dado sensível → o texto é montado pelo código, sem campos de contato, mas pode ter nome, valor e descrição do item; na caixa, só o destinatário o lê; o site o mostra como texto, nunca como HTML | Fato repetido gera aviso em dobro → idempotente pela chave | — |
| E-mail da notificação | Remetente falso → SPF, DKIM e DMARC (M12), como já planejado | — | Falha de envio sem registro → `email_situacao`, tentativas e `FALHOU` ficam na notificação | **Vazamento por e-mail:** o título, o texto inteiro do aviso e o link do site, em texto puro e no mesmo conteúdo em HTML, com o texto de pessoa escapado e sem imagem, fonte ou endereço de fora. O texto pode ter nome, valor e descrição da cobrança ou do gasto, e o que a pessoa escreveu (risco aceito pelo dono em 2026-12-26); nenhum token, senha ou campo de contato; o link exige login; só vai ao endereço do usuário ativo. Nada de dado pessoal nos logs (só o ID e o tipo do erro) | Servidor SMTP fora do ar → 5 tentativas com espera crescente e então `FALHOU`; a notificação segue na caixa e a operação de negócio não depende do e-mail | — |
| Despachante de eventos | — | Um tratador malicioso ou com erro → só `notificacoes` registra tratadores, no `ready`; o erro de um tratador desfaz a operação de quem publicou (risco 4), por isso ele só monta o texto e chama `notificar` | — | — | Tratador lento → roda na transação; por isso é curto | — |
| Preferências | — | Desligar o registro por uma chave → nenhuma chave faz isso; o `PUT` ignora campos desconhecidos e só aceita `true` ou `false` | — | Ver ou mudar a preferência de outro → só a do usuário logado | — | — |
| Sino e aviso flutuante (site) | — | **`caminho` vindo da API:** só se navega para caminho do próprio site (`/…`, nunca `//`, `\` nem `https://…`) | — | Texto da notificação interpretado como HTML (XSS) → React o renderiza como texto, com teste | A consulta a cada 60 s só com a aba visível, e a falha não vira laço | — |
| Mailpit (desenvolvimento) | — | — | — | E-mails de desenvolvimento visíveis a quem acessa a máquina → a página só atende em `127.0.0.1:8025`, o SMTP (1025) só na rede interna do compose, e o `compose.yaml` de produção não o contém | — | `EMAIL_URL` com `?tls=0` em produção por engano → só `?tls=0`, só em `smtp://`, e qualquer outra opção é recusada; o `.env.example` e a configuração dizem que é só para o Mailpit |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Leitura da caixa de outro usuário | Filtro por destinatário em toda consulta; 404 igual ao inexistente; sem rota de admin | Implementada (M4) | CA-14; `notificacoes/tests/test_rotas.py` |
| Notificação forjada ou alterada | Sem rota de criação; modelo recusa alterar e apagar; a única exceção retira o texto que cita um nome corrigido (RN-042) | Implementada (M4) | NOT-R05; `notificacoes/tests/test_modelos.py` |
| Vazamento por e-mail | Sem token nem dado de contato, no texto puro e no HTML; link que exige login | Implementada (M4) | CA-08; `notificacoes/tests/test_email.py` |
| Nome, valor e descrição da cobrança no e-mail da notificação | O e-mail leva o texto inteiro do aviso, só ao destinatário. O aviso do cadastro diz isso à pessoa; o push segue sem valor nem nome (RN-030) | Risco aceito pelo dono em 2026-12-26 | `notificacoes/services/email.py`; `financeiro/tests/test_textos_dos_avisos.py` |
| Notificação duplicada | Chave única por destinatário | Implementada (M4) | CA-07; NOT-R02 |
| Falha do servidor de e-mail | Nova tentativa, `FALHOU`, a caixa continua | Implementada (M4) | CA-06 |
| XSS e redirecionamento por `caminho` ou texto | Texto como texto; só caminhos do site | Implementada (M4) | `frontend/src/notificacoes.test.tsx` |
| Servidor sem criptografia por engano | `?tls=0` só em `smtp://` e só ele | Implementada (M4) | `backend/tests/test_email_url.py` |
| Tratador com erro desfaz a operação | Tratadores curtos e testados | Mitigada (risco 4) | ADR-003 |
| Intervalo real entre as tentativas de e-mail não testado | Configuração conferida no teste; o modo imediato dos testes o ignora | Aceita | Rever ao ver um e-mail atrasar em produção |
| Aviso flutuante e preferência não conferidos por outra pessoa no navegador | Testes automáticos com relógio simulado; conferência manual parcial | Aceita | Conferir na validação do dono |

### M5: motor de aprovações

Elementos novos: o motor de solicitações (rotas de envio, comandos, decisões e consultas), o registro de tipos em
processo, os motivos de decisão, a tarefa diária de lembretes e o tipo de demonstração (só em desenvolvimento).

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Decisões (`aprovar`, `contestar`, `recusar`) | Decidir em nome de outro → a decisão grava o ator da sessão; não há campo de aprovador na entrada | **Decisão sobre versão antiga:** a decisão leva a versão que a pessoa leu e só vale se ela ainda for a vigente, em análise; a versão é conferida com a linha bloqueada, e o índice único por versão é a segunda barreira | Negar uma decisão → a decisão é imutável no modelo e no banco, com aprovador, motivo e momento, e a auditoria registra o mesmo na transação | — | Duas decisões ao mesmo tempo → a segunda espera o bloqueio e recebe `NAO_ESTA_EM_ANALISE` | **Decidir o próprio pedido por atalho:** uma função pura só (`avaliar`) responde em todos os caminhos; o solicitante só decide com a auto-aprovação, que fica fora do acesso total; acesso total, admin, indicado e quem não tem cargo testados um a um |
| Indicação de aprovador | — | Trocar o indicado depois → não há rota para isso | A indicação fica no histórico e o admin é avisado | — | — | **Indicação abusiva:** só indica quem aprovaria o próprio pedido; o indicado precisa ser outro diretor ativo com cargo; decide só aquela solicitação, sem ganhar permissão; quem não precisa indicar é recusado (A1) |
| Envio e conteúdo | — | **Conteúdo malicioso:** objeto JSON de até 64 KB, validado pelo módulo dono; o site o mostra como texto, nunca como HTML (com teste) | — | — | Conteúdo enorme → limite de 64 KB; textos livres até 1000 caracteres | Enviar tipo de quem não pode → leitura de gestão e, se o tipo pede, a permissão de enviar |
| Consultas (lista, fila, detalhe, histórico) | — | — | — | **Enumeração de IDs:** a leitura de gestão vem antes da existência; quem não lê recebe 403 sem saber se o ID existe. Diretor sem cargo não lê nada. O setor do pedido, na lista e na fila, só vai a quem já o lê no detalhe | Lista e caixa paginadas (até 50) | `acoes` é só conveniência do site: cada rota confere de novo, e um teste de paridade compara as duas por papel e situação |
| Versões e motivos | — | **Alterar versão, decisão ou motivo usado:** gatilho no banco recusa alterar decisão e versão (só as datas de lembrete mudam) e apagar as duas; motivos e solicitações nunca são apagados; a decisão guarda o texto do motivo | Motivos editados → auditados; a decisão antiga mantém o texto | — | — | Manter motivos sem ser admin → rotas e serviço exigem admin |
| Registro de tipos e execução | Módulo que se passa por dono de outro tipo → o registro é código do sistema, no `ready`; um código registrado com outra definição falha ao iniciar | — | Execução e encerramento auditados, com o ator do módulo dono ou nulo (sistema) | — | — | Usuário pôr em execução ou encerrar → não existe rota (teste) |
| Tarefa de lembretes | — | — | — | Texto do lembrete com dado sensível → resumo e tipo, sem valores de contato | Tarefa repetida → idempotente pela data na versão e pela chave da notificação | — |
| Tipo de demonstração | — | — | — | — | — | **Tipo e permissão de demonstração em produção:** só existem com `DJANGO_DEBUG=1` e a variável ligada; com `DEBUG` desligado a variável é ignorada (teste); o `compose.yaml` de produção não a repassa |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Decidir o próprio pedido por atalho | `avaliar` em todos os caminhos; auto-aprovação fora do acesso total | Implementada (M5) | INV-SOL-02; CA-19, CA-22 a CA-25 |
| Decisão sobre versão antiga, ou duas decisões | Só em análise, versão vigente, bloqueio da linha, índice único | Implementada (M5) | INV-SOL-01, INV-SOL-14; CA-06 |
| Pedido trocado com a tela de quem decide aberta: aprovar R$ 100 e autorizar R$ 10.000 | A decisão leva a versão lida, conferida depois do bloqueio; outra versão dá 409, sem nenhum efeito, e só a quem pode decidir. Site e app guardam a versão da abertura do formulário, avisam que o pedido mudou e pedem a conferência | Implementada (A10) | `aprovacoes/tests/test_versao_lida.py`, `eventos/tests/test_versao_lida_do_evento.py`, `financeiro/tests/test_versao_lida_do_gasto.py`, `frontend/src/versaoLida.test.tsx`, `mobile/src/telas/versaoLidaNaDecisao.test.tsx` |
| Indicação abusiva | Só quem precisa; indicado ativo com cargo; vale só para aquela solicitação | Implementada (M5) | INV-SOL-10, 11, 15; A1 |
| Conteúdo malicioso | 64 KB, validado pelo dono, mostrado como texto | Implementada (M5) | `frontend/src/aprovacoes.test.tsx` |
| Enumeração de IDs | Leitura antes da existência | Implementada (M5) | `aprovacoes/tests/test_consultas.py` |
| Versão ou decisão alterada por fora do modelo | Gatilho no banco | Implementada (M5) | `aprovacoes/tests/test_modelos.py` |
| Tipo de demonstração em produção | Só com `DEBUG` ligado | Implementada (M5) | `aprovacoes/tests/test_demonstracao.py` |
| `acoes` e as rotas divergirem | A mesma função pura; teste de paridade | Implementada (M5) | `test_acoes_do_detalhe_coincidem_com_o_que_as_rotas_aceitam` |
| Aprovador indicado desativado deixa o pedido parado | O aviso de 7 dias ao admin; os demais aprovadores e o admin continuam decidindo | Aceita | Backlog (aviso ao admin na desativação) |
| O módulo dono não é avisado do envio e do reenvio | Fora do M5, por decisão do adendo 1 | Aceita | M7 e M8, por adendo |

### M6: financeiro — cobrança e recebimento

Elementos novos: cadastros de categorias e chaves Pix (com exceção controlada de chave tipo CPF), cobranças
avulsas e em lote com geração local de Pix copia e cola / QR Code SVG, pagamentos com upload de comprovante
ou em mão, recibo em PDF, questionamentos, isenções, recorrências e suspensões, rotina diária idempotente,
inadimplência e renegociação, entradas sem devedor, armazenamento de anexos em `STORAGES["default"]`
(`media-data`, `kernel/anexos.py`) e evento `UsuarioDesativado`.

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Cadastros (`CategoriaFinanceira`, `ChavePix`) | — | Alterar chave Pix de cobrança emitida → snapshot imutável da chave e do BR Code gravados na criação da cobrança | Criação, edição, padrão, desativação e reativação auditados; a edição diz quais dados mudaram, só pelos nomes | Chave CPF → aceita apenas para chave Pix do clube, com aviso explícito de LGPD na tela; nunca há CPF no cadastro do diretor | Índice único parcial para `padrao=True`; sem rota de exclusão (`PROTECT`) | Só admin escreve nas rotas e serviços |
| Cobranças e pagamentos (`COMPROVANTE` e `EM_MAO`) | Validar em nome de outro → ator vem da sessão | Validação simultânea ou sobre pagamento já decidido → `select_for_update()` na cobrança + índice único parcial para `EM_VALIDACAO`; estado muda só pelos métodos do aggregate | Toda criação, pagamento, validação, rejeição, isenção, cancelamento e recebimento auditados na transação com motivo quando exigido | Comprovantes com dados bancários de terceiros → descarga apenas por rota autenticada (`pagamentos/{id}/comprovante/`) restrita a devedor, `pagamentos.validar` e admin, com `X-Content-Type-Options: nosniff` e `Cache-Control: private, no-store`; sem URL no detalhe para quem não pode ver e sem binário em log/auditoria/e-mail. As datas do pagamento em `minhas-cobrancas/` vão só ao próprio devedor | Tamanho máximo de 5 MB, assinatura verificada por magic bytes (PDF, PNG, JPEG, WebP; HTML/SVG recusados) e chave opaca `<contexto>/<uuid7>.<ext>` | **Devedor validar ou decidir o próprio item:** `avaliar_cobranca` centraliza a regra (inclusive negando acesso total para validação pelo devedor); diretor sem cargo não enumera cobranças de terceiros (403 em qualquer ID fora das suas) |
| Questionamento e inadimplência (`perdoar`, `renegociar`, `manter-divida`) | — | Lançar parcelas negativas ou no passado → `Dinheiro > 0` e validação atômica de todas as parcelas em `transaction.atomic()` antes de marcar `RENEGOCIADA` | Decisões e justificativa da dívida auditadas com `motivo_id` e texto do motivo copiado | Lista `?inadimplentes=1` só para quem lê gestão e sem vazamento fora de diretor com cargo | Questionamento aberto trava novo questionamento e pausa contagem de inadimplência | Devedor não decide questionamento nem dívida (`DEVEDOR_NAO_DECIDE`) |
| Recorrência, suspensão e rotina diária | — | Alterar recorrência retroativamente → edição afeta só competências futuras; cobranças já geradas preservam seus snapshots | Execuções da rotina auditadas com `ator_id=None` (sistema); criação e edição da recorrência registram a chave de destino pelo identificador, e a edição diz quais dados mudaram, só pelos nomes | Sem valores nem comprovantes em e-mails | Execução repetida no mesmo dia é idempotente por índice único `(recorrencia, devedor_id, competencia)` e datas de lembrete/atraso; diretor inativo é ignorado | Apenas `cobrancas.criar` e `cobrancas.suspender` gerenciam recorrências e suspensões |
| Entradas sem devedor e API pública | — | Rejeitar ou validar fora de `EM_VALIDACAO` → transição bloqueada na tabela e com `select_for_update()` | Registro, evidência e decisão auditados | Comprovante restrito a registrador, `entradas.validar` e admin com `nosniff` e `no-store` | Exige comprovante válido ou `evidencia_texto` | **Quem registrou validar a própria entrada:** `avaliar_entrada` exige `registrada_por_id != ator_id` (`REGISTRADOR_NAO_VALIDA`) |
| Site (Pix QR Code, formulários e ações) | — | **XSS por SVG ou textos livres:** `QrCodePix.tsx` interpreta atributos numéricos do SVG gerado sem `dangerouslySetInnerHTML`; textos livres renderizados como texto | — | Diretor sem cargo não dispara consultas administrativas nem `/permissoes/minhas/` pelo menu | Upload validado no backend em tamanho e assinatura | `acoes` é apenas conveniência visual; cada rota revalida tudo na API (teste de paridade) |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Vazamento de comprovante para terceiros | Rota autenticada com `autorizacao.py`, `nosniff`, `private, no-store`, URL omitida para quem não pode ver, sem binário na auditoria/e-mail | Implementada (M6) | CA-18; `test_parte2_pagamentos.py`, `test_parte6_entradas_e_public.py` |
| Upload malicioso ou SVG/HTML disfarçado | Validação em `kernel/anexos.py` até 5 MB e magic bytes (PDF, PNG, JPEG, WebP), chave `<contexto>/<uuid7>.<ext>` | Implementada (M6) | CA-20; `kernel/tests/test_anexos.py` |
| Autovalidação pelo devedor ou registrador | `avaliar_cobranca` e `avaliar_entrada`, inclusive com acesso total, cobertos por paridade `acoes` ↔ rotas | Implementada (M6) | CA-15, CA-41, CA-43; `test_parte6_entradas_e_public.py` |
| Enumeração de IDs por diretor sem cargo | 403 imediato ao consultar recurso de outro devedor ou rotas de gestão | Implementada (M6) | CA-45; `test_parte1_cobrancas.py` |
| Concorrência em validação dupla ou duplicata recorrente | `select_for_update()`, índices únicos parciais (`EM_VALIDACAO`, competência) e unicidade atômica | Implementada (M6) | CA-22; `test_parte2_pagamentos.py`, `test_parte3_recorrencias.py` |
| XSS via SVG do QR Code ou textos | Renderização declarativa em `<QrCodePix />` sem `dangerouslySetInnerHTML` | Implementada (M6) | `frontend/src/financeiro.test.tsx` |
| Data futura em pagamento, entrada, devolução ou envio, para adiar o prazo ou mudar o mês do valor | O serviço recusa (`DATA_FUTURA`, `422`, no campo) pelo dia no fuso do clube, antes de guardar o anexo; a auditoria do envio registra a data informada | Implementada (A10) | `RF-054`, `RF-071`, `RF-075`, `RF-078`; `test_data_no_futuro.py` |
| Questionamento esquecido em cobrança encerrada | Isentar, cancelar, perdoar, renegociar e validar o pagamento fecham o questionamento aberto na mesma transação, com registro próprio na auditoria, menos no cancelamento direto, que deixa só o registro do cancelamento. Na isenção e no cancelamento, o devedor é avisado (`v1.3.0`) | Implementada (A10) | `RF-057`, `RF-063`, `RF-068`, `RF-069`; `test_encerramento_fecha_questionamento.py` |
| Destino da recorrência trocado sem querer por campo ausente na edição | A edição exige a chave, a antecedência e o limite (`400` se faltar); só o nulo explícito usa a chave padrão | Implementada (A10) | `RF-050`; `test_edicao_da_recorrencia_exige_os_campos.py` |
| Troca do destino do dinheiro sem rastro | A criação de toda cobrança registra a chave de destino pelo identificador, e a chave que deixa de ser a padrão tem registro próprio; nunca a chave nem o recebedor | Implementada (A10) | `RF-026`; `test_auditoria_do_destino_da_cobranca.py` |
| Duas chaves Pix padrão ao mesmo tempo | Índice único parcial; a segunda recebe `409` (`CHAVE_PIX_PADRAO_ALTERADA`), e nada dela é gravado | Implementada (A10) | `RF-052`; `test_duas_chaves_padrao_ao_mesmo_tempo.py` |
| Desativar ou corrigir uma chave Pix e outra igual seguir ativa, recebendo o dinheiro das cobranças | A chave repetida é recusada no cadastro, na edição e na reativação (`409`, `CHAVE_PIX_JA_CADASTRADA`), sem gravar nada nem repetir a chave na resposta; índice único parcial entre as ativas para a corrida; a migração para se já houver repetidas | Implementada (A10) | `RN-031`; `test_chave_pix_repetida.py`, `test_migracao_da_chave_pix_repetida.py` |
| Chave Pix com algarismos de outra escrita, iguais à vista, passar pela conferência de repetição e ir assim para o código de pagamento | Só 0 a 9 valem, no cadastro e na edição, em todos os tipos de chave. O resto é recusado, e não convertido nem descartado: quem cadastra confere a chave de novo | Implementada (A10) | `RN-031`; `test_algarismos_da_chave_pix.py` |
| BR Code recusado por algum banco real | Payload EMV + CRC16 conferido nos testes e nos contêineres; resta teste manual com bancos reais | Pendente do dono (risco 3) | [02-plan](02-plan.md) § 6 |

### M7: financeiro — gastos, saídas, prestação de contas e estornos

Elementos novos: upload e download de cotações (`Cotacao`), solicitações estruturadas de gasto e complemento
(`financeiro.gasto` no motor `aprovacoes`), aggregate `Saida` (`Envio`, `PrestacaoDeContas`, `Complemento`),
devolução de sobra ligada a `Entrada` (`saida`), rotina diária de lembretes (5 e 7 dias), visão do caixa
(`total_entradas_validadas`, `total_saidas_liquidadas`, `total_comprometido`) e aggregate imutável `Estorno`
(`ADR-013`).

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Solicitação de gasto e cancelamento pré-envio | — | Cancelar ou editar gasto após o dinheiro sair → primeiro `Envio` transiciona a solicitação para `EM_EXECUCAO` (`select_for_update()`), travando edição e cancelamento no motor | Abertura, reaprovação e cancelamento automático gravados na auditoria (`SAIDA_ABERTA`, `SAIDA_CANCELADA`) com IDs e versões | Visão do caixa e lista de solicitações de gasto restritas a quem lê gestão (`403` para diretor sem cargo) | Limite de itens > 0, soma positiva em `Decimal` e payload validado pelo tipo | Solicitante não aprova o próprio gasto sem permissão específica (`INV-SOL-02`) |
| `Cotacao`, `Envio` e `PrestacaoDeContas` (anexos) | — | SVG/HTML disfarçado de comprovante → `kernel/anexos.py` valida magic bytes (PDF, PNG, JPEG, WebP) e tamanho <= 5 MB, gravando em chave opaca `<contexto>/<uuid7>.<ext>` | Metadados (`chave`, `nome`, `tamanho`) gravados na entidade e na auditoria; nunca o binário nem caminho em disco | Download apenas via rotas autenticadas `LeGestao` (`cotacoes/{id}/`, `saidas/{id}/envios/{eid}/comprovante/`, `prestacoes/{pid}/comprovante/`) com `X-Content-Type-Options: nosniff` e `Cache-Control: private, no-store`; omitido fora de gestão | Sem endereço direto para `MEDIA_ROOT`; `Envio` sem comprovante é recusado | Diretor sem cargo recebe `403` sem confirmar se o ID existe; envio exige `saidas.enviar`; prestação exige ser o solicitante (`SO_O_SOLICITANTE`) |
| Devolução de sobra e liquidação (`INV-ENT-04`, `INV-SAI-05`) | — | Liquidar saída antes da validação da devolução ou com envio/complemento concorrente → `select_for_update()` na saída + `DEVOLUCAO_PENDENTE` (`422`); excesso sem reembolso exige justificativa | `PRESTACAO_REGISTRADA`, `PRESTACAO_DEVOLVIDA` (com `motivo_id` e snapshot), `COMPLEMENTO_*` e `SAIDA_LIQUIDADA` auditados na mesma transação | **Vazamento de comprovante bancário na devolução:** `devolucoes` usa sigilo de `Entrada` — quem tem `saidas.liquidar` sem `entradas.validar` recebe `403` ao baixar comprovante de devolução (`INV-ENT-04`) e `comprovante_disponivel=false` no JSON | Limite de devolução `<= total_enviado`; no máximo um `Complemento` em andamento por índice único parcial e uma `PrestacaoDeContas` vigente | Quem pediu o gasto não liquida (`SOLICITANTE_NAO_LIQUIDA`), não devolve prestação e não valida nem rejeita a devolução da própria sobra, mesmo registrada por outra pessoa (`SOLICITANTE_NAO_LIQUIDA`; se foi quem a registrou, `REGISTRADOR_NAO_VALIDA`), inclusive com `acesso.total` |
| Estorno (`ADR-013`) | — | Alterar registro liquidado/pago/validado ou estornar duas vezes → `OneToOneField(PROTECT)` + `CheckConstraint` de exclusividade por `alvo_tipo` + recusa de `UPDATE`/`DELETE` em `Estorno` + tabela de transições proíbe saída de `ESTORNADA`; devolução de saída `LIQUIDADA` é bloqueada (`NAO_PODE_ESTORNAR`) | Dupla trilha na mesma transação (`SAIDA_ESTORNADA` / `ENTRADA_ESTORNADA` / `COBRANCA_ESTORNADA` e `ESTORNO_REGISTRADO`) com `motivo_id`, snapshot e justificativa obrigatória | Recibo PDF de cobrança estornada retorna `422 NAO_ESTA_PAGA` | Consulta paginada por cursor com limite <= 50 | Permissão `financeiro.estornar` nasce restrita ao admin (sem atribuição automática a setores, `P7`); quem pediu o gasto ou registrou a entrada não o estorna, nem sendo admin (`v1.3.0`) |
| Visão do caixa, rotina diária e site | — | XSS em textos livres de gastos, prestações ou estornos → React renderiza campos como texto (`DetalhesConteudoGasto`, `BlocoEstorno`, `DetalheDaSaida`) | Execuções de lembretes 5d/7d notificam por chave idempotente sem duplicar alerta | Devoluções ligadas (`saida__isnull=False`) ficam fora de `total_entradas_validadas` (zero dupla contagem); diretor sem cargo é redirecionado fora de `/saidas` e `/gastos/novo` | Lembretes idempotentes por `lembrete_5_dias_em` e `aviso_7_dias_em` sob `select_for_update()` | Botões no site apenas refletem `acoes` calculadas no backend; rotas e serviços revalidam tudo (teste de paridade) |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Sigilo da devolução quebrado por quem liquida | `pode_ver_comprovante_entrada` aplicado também em `devolucoes` do detalhe e na rota de download (`403`) | Implementada (M7) | `INV-ENT-04`; `test_parte10_saidas_http.py` e E2E |
| Cancelamento ou alteração após transferência financeira | Transição atômica `Solicitacao -> EM_EXECUCAO` no primeiro `Envio` (`INV-SAI-08`, `INV-SOL-09`) | Implementada (M7) | `CA-10`; `test_parte8_saidas_servicos.py` |
| Complemento de pedido cancelado ou editado continuar liberado para envio | O complemento segue o pedido: cancelar o pedido o cancela, editar ou reabrir o devolve ao andamento, e só a nova aprovação libera o envio, com o valor dela; o envio põe o pedido em execução na mesma transação, e editar ou cancelar depois é recusado; toda ação trava pedido, saída e complemento, nesta ordem | Implementada (A10) | `test_complemento_cancelado.py`, `test_complemento_reaberto.py`, `test_complemento_em_execucao.py`, `test_complemento_simultaneo.py` |
| A mesma diferença paga duas vezes, ou mais enviado do que aprovado | Um complemento de cada vez até o envio, só com a diferença entre o gasto e o enviado, conferida no pedido, na edição, na reabertura, na aprovação e no envio; o envio não usa o saldo de outro complemento | Implementada (A10) | `test_um_complemento_por_vez.py`, `test_complemento_so_da_diferenca.py`, `test_saldo_do_complemento.py` |
| O mesmo excesso pago por um gasto que diz ser complemento | Só o pedido com registro `Complemento` declara `saida_origem_id`, e só com a saída dele; por qualquer outra entrada o campo é recusado sem gravar nada e sem dizer se a saída existe; um pedido antigo assim não é aprovado, e nenhuma saída nasce | Implementada (A10) | `RF-079`; `test_origem_do_complemento.py` |
| Autoliquidação ou ação fora do solicitante | `avaliar_saida` centraliza segregação (`SO_O_SOLICITANTE`, `SOLICITANTE_NAO_LIQUIDA`), inclusive com `acesso.total`, com teste de paridade | Implementada (M7) | `CA-12`, `CA-25`; `test_parte10_saidas_http.py` |
| Estorno duplo, retroativo inconsistente ou alteração de saldo final | Modelo imutável `Estorno` (`OneToOneField` + `CheckConstraint`), bloqueio de devolução de saída liquidada e remoção de recibo estornado | Implementada (M7) | `ADR-013`, `INV-SAI-09`; `test_parte9_estornos_e_caixa.py` |
| Devolução estornada enquanto a saída é liquidada | O estorno da devolução trava a saída antes da entrada e só então confere; a liquidação trava a mesma saída | Implementada (A10) | `RF-083`, `ADR-013`; `test_estorno_de_devolucao_e_liquidacao.py` |
| Estorno por quem pediu o gasto ou registrou a entrada | Recusado no domínio e no serviço, também para o admin; o botão não aparece, porque `acoes` usa a mesma função | No código (`v1.3.0`) | `RF-083`, `RN-012`; `test_estorno_por_outra_pessoa.py` |
| Acesso a anexos de gasto por diretor sem cargo | `LeGestao` nas rotas de cotação, envio e prestação + `nosniff` e `private, no-store` | Implementada (M7) | `P6`; `test_parte10_saidas_http.py` e E2E |
| Notificações repetidas de atraso em reexecução | `lembrete_5_dias_em` / `aviso_7_dias_em` gravados sob `select_for_update()` + chave idempotente | Implementada (M7) | `RF-126`, `CA-14`; `test_parte9_estornos_e_caixa.py` |

### M8: eventos

Elementos novos: o módulo `eventos` (aggregate `Evento`, `Presenca`, `CategoriaDeEvento`), o tipo
`eventos.evento` no motor, conduzido só pelo módulo dono, os comandos do módulo dono no motor
(`nova_versao_pelo_dono`, `cancelar_pelo_dono`), o vínculo `OrcamentoDeEvento` no financeiro, a rotina diária
de eventos e as telas do calendário, do histórico e do detalhe.

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Solicitação do evento no motor | — | **Contorno pelo motor:** o tipo é "só pelo módulo dono"; as rotas genéricas recusam enviar, retirar, reenviar, editar, reabrir e cancelar com `COMANDO_DO_MODULO_DONO`; o `preparar` monta o retrato a partir do evento gravado, e nenhuma versão diverge dele | Toda transição auditada pelo motor; a edição de terceiro grava o autor da versão | — | — | **Comando do dono sem conferência:** `nova_versao_pelo_dono` e `cancelar_pelo_dono` não têm rota; `eventos` confere quem age antes, com a mesma função das rotas e do `acoes` |
| Orçamento do evento | — | **Vínculo forjado:** o `evento_id` saiu do conteúdo e da rota de gasto; o vínculo só nasce em `abrir_solicitacao_orcamentaria`, e o tratador de `eventos` confere que a solicitação avisada é a vinculada | Cancelamento com recurso enviado auditado na saída (`ORCAMENTO_DE_EVENTO_CANCELADO`) | — | — | Só quem tem `eventos.aprovar` abre o orçamento (rota e serviço) |
| Evento (editar, realizar, cancelar) | Agir em nome de outro → o ator vem da sessão | Alterar ou apagar evento encerrado → métodos, `CheckConstraint` e gatilho no banco; presença e categoria também não são apagadas | Cada ação audita, inclusive as do sistema (ator nulo) | Diretor sem cargo recebe 403 antes da existência; notificações sem valores | Cancelar e decidir ao mesmo tempo podem dar impasse: o banco desfaz uma das duas e o estado continua coerente (risco 11, aceito) | **Edição por terceiro:** só o proponente ou `eventos.aprovar`; quem edita pode decidir a versão que escreveu, como na reabertura por terceiros (decisão Q2 do dono, auditada) |
| Presença | Responder por outro → o ator vem da sessão | Duas respostas ao mesmo tempo → bloqueio da linha do evento e único por evento, ciclo e diretor | Respostas auditadas | Quadro só para quem lê gestão | — | Admin sem cargo não responde; só em evento publicado |
| Rotina diária | — | Cancelar evento publicado por engano → só `EM_APROVACAO` e `RECUSADO` com a data local passada | Cancelamento pelo sistema auditado com ator nulo e `pelo_sistema` | Aviso de cancelamento pela data só ao proponente | Rodar duas vezes → marcas no evento e chaves de notificação; cada evento na própria transação | — |
| Site (calendário, detalhe, formulários) | — | XSS em título, descrição, local e motivos → React renderiza como texto (teste) | — | — | Calendário limitado a 200 eventos por mês; histórico paginado até 50 | Botões só do que vem em `acoes`; cada rota confere de novo (teste de paridade) |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Abrir, mudar ou cancelar a solicitação do evento pela rota do motor | Tipo só pelo módulo dono; `COMANDO_DO_MODULO_DONO` | Implementada (M8) | `aprovacoes/tests/test_pelo_dono.py`, `eventos/tests/test_parte1_proposta_e_publicacao.py` |
| Ligar um gasto a qualquer evento | Vínculo fora do conteúdo (`OrcamentoDeEvento`) | Implementada (M8) | `financeiro/tests/test_parte11_orcamento_de_evento.py` |
| Agir sobre evento de outra pessoa | `avaliar` única para rota, serviço e `acoes`; teste de paridade por papel e situação | Implementada (M8) | `eventos/tests/test_parte6_http.py` |
| Alterar evento encerrado ou apagar registro de eventos | Métodos, `CheckConstraint` e gatilhos | Implementada (M8) | `eventos/tests/test_modelos.py` |
| Impasse entre cancelar e decidir | Estado final coerente; quem perdeu tenta de novo | Aceita (Q3) | Risco 11 em [02-plan](02-plan.md); `eventos/tests/test_parte5_concorrencia.py` |
| Recurso enviado antes da publicação | A saída segue a prestação de contas; quem liquida é avisado | Aceita (Q4) | Risco 12 em [02-plan](02-plan.md) |

### M9: feed e documentos

Elementos novos: o módulo `comunicacao` (comunicado e suas versões, vínculo com documento, reação, comentário
e suas versões, documento e suas versões, categoria de documento), o download de arquivo por rota autenticada,
a generalização de `kernel/anexos.py` (rótulo e campo da mensagem), as duas notificações do módulo e as telas
do feed, dos documentos e das categorias.

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Comunicado (publicar, editar, despublicar, fixar) | Agir em nome de outro → o ator vem da sessão | Alterar ou apagar comunicado → versões imutáveis (`VersaoDeComunicado`), `CheckConstraint`, `PROTECT` e gatilho de `DELETE` no banco; editar bloqueia a linha e guarda o antes e o depois | Cada ação audita com `dados` só de IDs e números de versão; o texto fica nas tabelas de versão, nunca na auditoria | Despublicado que o ator não vê responde 404, como se não existisse; a leitura de gestão vem antes da existência | Texto limitado (120 e 5000 caracteres) e validado no domínio | Editar ou despublicar o de outro → `avaliar` única para rota, serviço e `acoes`; fixar só com `comunicacao.gerenciar` |
| Reação | Reagir por outro → o ator vem da sessão | Duas reações do mesmo diretor → único `(comunicado, diretor)` e bloqueio do comunicado; retirar marca a data, não apaga | Registrar, trocar e retirar auditados | Quem reagiu só para quem lê gestão | Quatro tipos fixos | Só quem lê gestão reage; só em comunicado publicado |
| Comentário e moderação | Editar como outro → só o autor edita, nem a gerência | Texto com HTML ou script → guardado como veio e mostrado como texto; editar guarda a versão; ocultar não apaga | Ocultar e reexibir auditados, com o motivo em `justificativa`; trilha de quem ocultou | Oculto só para o autor, quem gerencia e o admin; a notificação não leva o texto do comentário | Texto limitado a 2000 caracteres; lista paginada | Autor não reexibe o que a gerência ocultou (P16); moderação por quem tem `comunicacao.gerenciar` |
| Documento, ata e versões | Enviar como outro → o ator vem da sessão | Trocar o arquivo → versão nova, a anterior intacta e imutável (gatilho de `UPDATE` no banco); chave opaca `documentos/<uuid>.<ext>` | Envio, versão e arquivamento auditados com a referência do arquivo, nunca o conteúdo | **Dado pessoal em documento:** risco aceito pelo dono (R1, R2); aviso na tela de envio; nada é apagado | Limite de 5 MB e tipos fixos; versões acumulam disco (R6, gatilho de 70%) | Nova versão e arquivar só de quem enviou ou de `comunicacao.gerenciar`; versão e vínculo com documento arquivado recusados (P23) |
| Download de arquivo | — | Chave de outro contexto adulterada no banco → recusada (`documentos/` apenas) | Leitura e download não são auditados (P13, adendo 1) | **Sem URL pública:** só pela rota autenticada, com leitura de gestão, `nosniff`, `no-store` e nome de arquivo sanitizado; sem cargo ou sem sessão, negado | Arquivo lido pela chave do banco, não pelo cliente | Versão antiga também exige a permissão; o arquivado continua baixável por quem lê |
| Categoria de documento | — | Renomear ou apagar categoria usada → só desativa; o nome do documento guarda o do envio | Criar, renomear, desativar e reativar auditados | — | — | Só o admin mantém |
| Notificação de comunicado e de comentário | — | — | Chave por fato (`comunicado-publicado:<id>`, `comentario-novo:<id>`) impede duplicata | Título e nome de quem agiu, nunca o texto; no HTML do e-mail, os dois vão escapados | — | Destinatários: diretores com cargo menos o autor; o autor do comunicado |
| Site (feed, documentos, categorias) | — | XSS em título, texto, comentário, descrição e motivos → React renderiza como texto, com `white-space: pre-wrap` (testes) | — | Aviso de dado pessoal acima do campo de arquivo; o comentário oculto só aparece a quem a API o entrega | Listas paginadas até 50 | Botões só do que vem em `acoes`; cada rota confere de novo (teste de paridade) |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Baixar arquivo sem permissão ou sem sessão | Rota autenticada com leitura de gestão; sem URL pública; `nosniff` e `no-store` | Implementada (M9) | `comunicacao/tests/test_parte4_categorias_e_download.py`, `test_parte6_http.py` |
| Texto com script ou HTML no comunicado, no comentário, na descrição | Guardado como veio, mostrado como texto; no HTML do e-mail, escapado | Implementada (M9) | `test_parte6_http.py`, `frontend/src/feed.test.tsx`, `frontend/src/documentos.test.tsx` |
| Moderação indevida ou sem rastro | Ocultar é por quem gerencia, com motivo; o autor não reexibe o ocultado pela gerência; tudo auditado | Implementada (M9) | `test_parte2_reacoes_e_comentarios.py` |
| Documento errado sem poder apagar | Nova versão com motivo, versão anterior consultável, arquivar | Implementada (M9) | `test_parte3_documentos_e_atas.py` |
| Descobrir comunicado despublicado de outro | Responde 404; a leitura de gestão vem antes da existência | Implementada (M9) | `test_parte6_http.py` |
| Agir sobre item de outra pessoa | `avaliar` única; paridade `acoes` ↔ rotas por papel e situação | Implementada (M9) | `test_parte6_http.py` |
| Alterar versão ou apagar registro do módulo | `CheckConstraint`, `PROTECT` e gatilhos no banco | Implementada (M9) | `test_modelos.py`, `test_migracoes.py` |
| Comandos simultâneos no mesmo item | Bloqueio da linha (comunicado, comentário, documento) e únicos no banco | Implementada (M9) | `test_parte5_concorrencia.py` |
| Dado pessoal em documento ou ata visível a todos os diretores | Aviso na tela de envio; nada é apagado | Aceita (Q3, R1 e R2) | Spec funcional do feed |
| Disco cheio por versões de documento | Limite de 5 MB e gatilho de 70% da ADR-014 | Aceita (R6) | [02-plan](02-plan.md) § 6 |

### M9: perfil do usuário

Elementos novos: as rotas do perfil em `relatorios` (só leitura, sem modelo), as consultas por usuário nas
APIs públicas de `acesso`, `financeiro`, `eventos` e `notificacoes`, a rota do telefone próprio e as telas do
perfil.

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Rotas do perfil | O ator vem da sessão ativa | Não há rota de escrita em `relatorios` | Consulta do admin ao perfil de outro auditada por seção, inclusive cada página (D2), sem dado pessoal | **Perfil alheio:** só dono ou admin, conferido antes de qualquer consulta; leitura de gestão e acesso total não bastam; o 403 vale até para ID inexistente (sem enumerar) | Limite de 1 a 50 por página | A regra é uma função pura chamada pelo serviço; a rota só exige sessão ativa |
| Funções públicas novas dos módulos donos | — | Só leitura | — | **Vazamento por função pública:** devolvem dataclasses sem hash de senha, identificador do Google nem comprovante; o telefone só sai por `dados_do_perfil`, e não por `UsuarioInfo` | Pagamentos buscados em lote, sem N+1 | Nenhuma tem rota própria nem confere quem pergunta |
| Notificações no perfil | — | — | — | A caixa de outra pessoa nunca é consultada: para o admin vendo outro, a seção não existe e o serviço nem chama `notificacoes` | — | O admin também não vê a caixa alheia |
| Telefone próprio | O alvo é sempre o ator, e a rota não tem `usuario_id` | **Campo indevido:** o serializer recusa qualquer chave além de `telefone`, então nome, e-mail e admin não mudam por aqui; nome e e-mail têm rotas próprias, do administrador (`v1.3.0`) | `TELEFONE_ALTERADO` auditado sem o número, antigo ou novo | O número não vai para log nem para auditoria | — | Só o próprio usuário ativo |
| Site (perfil) | — | XSS em nome e descrições → React renderiza como texto (teste) | — | O formulário e a caixa só aparecem no próprio; o admin vê o aviso de consulta registrada | — | A rota do admin é `soAdmin`; a API confere de novo |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Ler o perfil de outra pessoa | `pode_ver_perfil` antes de tudo; 403 até para ID inexistente | Implementada (M9) | `relatorios/tests/test_dominio.py`, `test_parte1_perfil.py`, `test_parte2_http.py` |
| Admin consultar sem rastro | `PERFIL_CONSULTADO` por seção, sem dado pessoal | Implementada (M9) | `test_parte1_perfil.py`, `test_parte2_http.py` |
| Ver a caixa de notificações de outro | Seção inexistente fora do próprio; `notificacoes` não é chamado | Implementada (M9) | `test_parte1_perfil.py` |
| Vazar campo do modelo por função pública | Dataclasses com campos fixos | Implementada (M9) | `acesso/tests/test_perfil_info.py`, `financeiro/tests/test_parte12_cobrancas_do_devedor.py` |
| Mudar nome, e-mail ou admin pelo telefone | Serializer de uma chave só | Implementada (M9) | `acesso/tests/test_telefone.py` |
| Número do telefone em auditoria ou log | Auditoria com `dados` vazios | Implementada (M9) | `acesso/tests/test_telefone.py`; percurso nos contêineres |
| Dependência entre módulos fora da ordem | Contrato `layers` e teste por nome | Implementada (M9) | `relatorios/tests/test_fronteiras.py`; `lint-imports` |

### M10: dashboard e lançamentos

Elementos novos: a rota do dashboard em `relatorios` (só leitura, sem modelo), a lista de lançamentos no
`financeiro`, as consultas públicas só de leitura em `financeiro`, `aprovacoes`, `eventos` e `comunicacao`, a
correção da visão do caixa (D-23) e as telas do dashboard, da lista e do detalhe da entrada.

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Rota do dashboard | O ator vem da sessão ativa | Só `GET`; outro método é `405` | Leitura não auditada (P13) | **Dado do clube no básico:** o serviço monta o básico sem chamar nenhuma consulta do clube (D8), e o teste confere as quatro chaves; nenhum e-mail, telefone ou comprovante na resposta | Número de consultas fixo, que não cresce com os lançamentos (CA-20) | A escolha entre completo e básico é do serviço, por `le_gestao` |
| Lista de lançamentos | O ator vem da sessão | Só leitura | — | Só para quem lê gestão; nomes de devedor e solicitante, como nas listas que já existem; sem comprovante, e-mail ou telefone | Paginação por cursor, limite de 1 a 50, uma consulta por página | `LeGestao` na rota e `exigir_leitura_gestao` no serviço; o sem cargo recebe `403` antes de qualquer validação do cursor (sem enumerar) |
| Números (totais, saldo, caixa) | — | **Número errado por fuso:** filtro por intervalo de instantes no fuso do clube, com teste da validação às 23h30 do último dia | — | — | — | — |
| Consultas públicas novas | — | Só leitura | — | Devolvem dataclasses com campos fixos; nenhuma tem rota nem confere quem pergunta | Agregações no banco | O módulo que chama confere quem vê |
| Site (dashboard, lista, detalhe da entrada) | — | XSS em descrição, origem e nomes → React renderiza como texto | — | O link do comprovante só aparece quando a API diz que ele está disponível | — | As rotas `/lancamentos` e `/entradas/:id` exigem cargo; a API confere de novo |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Diretor sem cargo ver números do clube | Básico montado sem consultar o clube; quatro chaves só | Implementada (M10) | `relatorios/tests/test_parte3_dashboard.py`, `test_parte4_dashboard_http.py` |
| Sem cargo listar lançamentos ou enumerar pelo cursor | `403` antes da entrada | Implementada (M10) | `financeiro/tests/test_parte14_lancamentos.py` |
| Valor no mês errado pelo fuso | Intervalo de instantes local | Implementada (M10) | `financeiro/tests/test_parte13_totais.py` |
| Número diferente entre o dashboard e a aprovação de gasto | Cálculo único do realizado (D-23) | Implementada (M10) | `test_parte13_visao_do_caixa_com_cobrancas.py` |
| Vazar contato ou comprovante no dashboard ou na lista | Campos declarados; teste procura e-mail, telefone e comprovante | Implementada (M10) | `test_parte4_dashboard_http.py`, `test_parte14_lancamentos.py` |
| Dependência entre módulos fora da ordem | Contrato `layers`; testes de fronteira exigem só `.public` | Implementada (M10) | `relatorios/tests/test_fronteiras.py`, `comunicacao/tests/test_fronteiras.py`; `lint-imports` |

### M10: relatórios em PDF e CSV

Elementos novos: o pedido de relatório (tabela em `relatorios`), a geração no worker, os escritores de PDF
(ReportLab) e de CSV, o armazenamento dos arquivos em `relatorios/` com expiração em 7 dias, as rotas de
tipos, pedidos e download, as consultas públicas só de leitura em `financeiro`, `eventos` e `aprovacoes`, e a
tela "Relatórios".

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Pedir | O ator vem da sessão ativa | Parâmetros validados e normalizados antes da fila; chave desconhecida é `400` | Pedido auditado (`RELATORIO_PEDIDO`) com tipo, formato e parâmetros, sem conteúdo | — | Até três pedidos em andamento por usuário; geração só no worker | Quem gera cada tipo é do catálogo: `le_gestao` nos seis do clube, todo ativo em "Meus dados" |
| Download | O ator vem da sessão | Só `GET` | Download não auditado (P20) | **Arquivo alheio:** só quem pediu; outro ou inexistente é `403`, até para o admin; a permissão do tipo é conferida de novo; chave opaca, nunca na resposta | — | Quem perdeu o cargo não baixa mais o do clube |
| Conteúdo | — | **Injeção no CSV:** texto que começa com `=`, `+`, `-`, `@`, tabulação ou retorno ganha apóstrofo; números nunca. **Marcação no PDF:** texto de pessoa entra escapado, ou como texto simples na célula | — | **Exfiltração:** nenhum e-mail, telefone, comprovante ou texto livre de pessoa, exceto em "Meus dados", que é da própria pessoa; a inadimplência sai sem justificativa nem questionamento | — | — |
| Worker | — | Tarefa recebe só o ID do pedido | Log com o ID e a classe do erro, nunca a mensagem | — | **Esgotamento:** sem `retry` automático; o pedido parado há mais de uma hora vira falha; medido: até 1,1 s e ~41 MiB por geração | A tarefa só chama o serviço de `relatorios` |
| Expiração | — | **Apagar o que não é derivado:** só chaves `relatorios/<uuid>.<ext>` saem; anexos e registros nunca | Expiração auditada (`RELATORIO_EXPIRADO`, ator nulo) | — | Idempotente | — |
| Site | — | XSS nos nomes e parâmetros → React renderiza como texto | — | O link de baixar só aparece para o pedido disponível; a API confere de novo | Consulta a cada 3 s só com pedido em andamento | O sem cargo só vê "Meus dados", pela lista que a API devolve |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Baixar o relatório de outra pessoa | `403` para outro e inexistente, até para o admin | Implementada (M10) | `relatorios/tests/test_parte9_relatorios_http.py` |
| Gerar relatório do clube sem cargo | Catálogo por tipo; `403` | Implementada (M10) | `test_parte5_pedidos.py`, `test_parte9_relatorios_http.py`; percurso |
| Injeção de fórmula no CSV | `escapar_celula` nas colunas de texto | Implementada (M10) | `test_dominio_relatorios.py`, `test_escritores.py` |
| Marcação no PDF (`<img src=...>`, `<font>`) | Texto escapado; números como texto simples | Implementada (M10) | `test_escritores.py`, `test_parte8_conteudo.py` |
| Contato ou texto livre no arquivo | Consultas com campos fixos; teste procura e-mail, telefone, justificativa e questionamento | Implementada (M10) | `test_parte8_conteudo.py`, `financeiro/tests/test_parte15_relatorios.py` |
| Esgotar o worker | Três por usuário, sem `retry`, parado vira falha; medição dentro do limite | Implementada (M10) | `test_parte7_rotina_diaria.py`; medição nos contêineres |
| A expiração apagar anexo ou registro | Só chaves de relatório | Implementada (M10) | `test_parte7_rotina_diaria.py`; percurso |
| Pedido perdido na fila prender o limite da pessoa | De hora em hora, o pedido que entrou na fila mais de uma hora antes da tarefa e continua nela vira falha, com aviso, e libera o limite; o que ainda espera a vez não é tocado, e a tarefa que chega depois não o revive | Implementada (A10) | `test_pedido_perdido_na_fila.py`, `test_pedidos_presos_de_hora_em_hora.py` |
| Arquivo de relatório, inclusive "Meus dados", que sobra quando o worker morre antes de concluir | A rotina diária apaga de `relatorios/` o arquivo cujo pedido falhou; nenhum outro sai | Implementada (A10) | `test_arquivo_sem_dono.py` |

### M11: personalização de marca e design system

Elementos novos: módulo `marca` em camadas (`AtivoDeMarca` imutável e `ConfiguracaoDeMarca` singleton), rotas
`/api/v1/marca/` (leitura pública da identidade vigente e dos ativos vinculados; escrita, restauração e
histórico protegidos por `marca.gerenciar`), comando CLI `carregar_marca`, cabeçalho dos PDFs de `relatorios`
com escudo e cor da marca, `ProvedorDeMarca`, `src/ui/` e `Icones.tsx` no site, `Moldura.tsx` responsiva
(`D-21`) e tela administrativa `/admin/marca`.

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Upload e entrega de ativos (`/marca/ativos/`) | Ator vem da sessão ativa; CLI registra `ator_id=None` | **SVG/HTML/script disfarçado ou bombardeio de pixels:** conferência de magic bytes, extensão/MIME declarado e decodificação real com Pillow (`verify()`, `MAX_IMAGE_PIXELS`); SVG proibido (`ADR-021`); registro e arquivo imutáveis com gatilho no banco (`UPDATE`/`DELETE`) | `ATIVO_DE_MARCA_ENVIADO` auditado na transação apenas com `tipo`, `mime` e `tamanho` (sem binários nem caminhos em disco) | Ativo substituído ou desvinculado passa a responder `404` em `GET /marca/ativos/{id}/`; cabeçalhos `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox` e `Cache-Control: public, max-age=300` | Limites rígidos por tipo (`2 MB` e `2048×2048 px` para escudo/símbolo; `512 KB` e `512×512 px` para ícones) e `MAX_IMAGE_PIXELS` de 16 MP | Upload exige `PodeGerenciarMarca` na rota e `permissoes.public.pode(..., "marca.gerenciar")` no serviço |
| Configuração vigente e restauração (`/marca/`, `/restaurar/`, `/historico/`) | Ator vem da sessão ativa | Validação estrita de `#RRGGBB`, nome `1..80` chars, tema válido e compatibilidade entre slot e `tipo` do ativo; singleton garantido por `CheckConstraint` e gatilho contra `DELETE`; restauração desvincula sem apagar ativos (`RN-014`) | `MARCA_ATUALIZADA` e `MARCA_RESTAURADA` auditados na mesma transação sem dados pessoais nem binários | `GET /marca/` é público e entrega apenas identidade visual, URLs de ativos vinculados e tokens derivados, e os estilos ativos do clube (nunca histórico nem dados de usuário); `GET /historico/` é restrito | Bloqueio de linha no singleton (`select_for_update`) e cálculo determinístico de três temas em memória | Escrita, restauração e leitura do histórico exigem admin ou `marca.gerenciar`, sem concessão automática a setores |
| Derivação de temas e contraste WCAG AA | — | Entrada arbitrária de cores claras/escuras que inviabilizaria leitura → calibração automática em HSL até contraste `>= 4.5:1`; adaptação do `escuro` e dessaturação do `neutro` são derivações normais e `avisos_contraste` sai apenas nos temas `claro` e `neutro` (`2b-A`) | Ajustes aplicados saem na resposta e na auditoria de atualização | — | Busca binária limitada a 32 iterações por papel | — |
| CLI `carregar_marca` e PDFs de `relatorios` | — | Mesma validação de cores e Pillow da API; `relatorios` usa `ImageReader` em PNG RGBA em memória e mantém `escape()` em textos de pessoa; recibo do M6 inalterado | Alterações via CLI auditadas com `ator_id=None`; reexecução com mesmo SHA-256 é idempotente sem auditoria espúria | `marca.public` expõe apenas dataclasses imutáveis sem chaves de armazenamento | Medido dentro do limite de `10 s` e `150 MB` para ~800 lançamentos com escudo | Fronteira verificada por `lint-imports` e `relatorios/tests/test_fronteiras.py` |
| Site (`ProvedorDeMarca`, `Icones.tsx`, `Moldura.tsx`, `/admin/marca`) | — | **XSS em nome do clube, avisos ou ícones:** nenhum `dangerouslySetInnerHTML`, sem SVG enviado por usuário, textos livres/títulos renderizados como texto React | — | `GET /marca/` chamado uma vez na montagem com fallback neutro silencioso em 404/erro; zero dados sensíveis em `localStorage` (apenas `cm_tema`: o tema, ou o estilo escolhido, como `estilo:<id>:<fundo>`) | Gaveta responsiva e `Tabela` com `overflow-x: auto` eliminam estouro horizontal a `375 px` (`D-21`); painel do `Sino` contido na viewport | Rota `/admin/marca` protegida por `ProtegidaDeMarca` e menu `<nav aria-label="Personalização">` oculto sem permissão; API revalida tudo |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| XSS via SVG ou HTML disfarçado no upload de ativos | Bloqueio total de SVG (`ADR-021`); validação por magic bytes, extensão/MIME e `Image.verify()` com Pillow; entrega com `nosniff` e `CSP sandbox` | Implementada (M11) | `CA-05`, `CA-12`; `marca/tests/test_dominio_ativos.py`, `test_modelos_e_servicos.py`, `test_rotas_e_seguranca.py` |
| Decompression bomb / exaustão de memória no Pillow | `MAX_IMAGE_PIXELS` (16 MP) e limites de `2 MB`/`2048 px` e `512 KB`/`512 px` antes da decodificação completa | Implementada (M11) | `CA-06`; `marca/tests/test_modelos_e_servicos.py` |
| Acesso público a ativos antigos substituídos ou removidos | Rota pública verifica vínculo atual na `ConfiguracaoDeMarca`; ativos antigos preservados (`RN-014`) respondem `404` | Implementada (M11) | `CA-13`; `marca/tests/test_rotas_e_seguranca.py` |
| Alteração não autorizada da identidade do clube | Permissão `marca.gerenciar` (sem concessão automática a setores) checada na rota (`PodeGerenciarMarca`) e no serviço; auditoria transacional | Implementada (M11) | `CA-02`, `CA-09`, `CA-14`; `marca/tests/test_rotas_e_seguranca.py`, `frontend/src/marcaAdmin.test.tsx` |
| Perda de legibilidade por combinação de cores do clube | Calibração automática WCAG AA (`>= 4.5:1`) em `marca/domain/cores.py`; pelo `2b-A`, `avisos_contraste` sai apenas nos temas `claro` e `neutro` | Implementada (M11) | `CA-03`; `marca/tests/test_dominio_cores.py` |
| XSS ou injeção no site por dados da marca ou ícones | Renderização declarativa sem `dangerouslySetInnerHTML`, favicon restrito à URL da API e `Icones.tsx` com fallback SVG interno | Implementada (M11) | `CA-21`, `CA-23`; `frontend/src/marca.test.tsx` |

#### Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify
```

### M11b: acabamento visual do site

Elementos novos: fontes tipográficas servidas localmente (`Plus Jakarta Sans` e `Inter` em `.woff2` com
licenças SIL OFL individuais em `frontend/src/assets/fontes/`), calibração adicional de contraste em
`backend/marca/domain/cores.py` (`--marca-texto-destaque`, `--texto-sobre-erro`, `--borda-campo` e ajustes
semânticos), novos componentes em `frontend/src/ui/` (`BarraDeFiltros`, `SecaoRecolhivel`,
`ListaDeDetalhes`, `BarraProporcional`) e aplicação uniforme do Design System nas páginas do site. Sem novas
rotas HTTP, modelos, migrações, permissões ou dependências em `pyproject.toml` e `package.json`.

| Elemento | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Fontes locais (`.woff2`) e proxy `web` (`Caddyfile`) | — | Dependência de CDN externa ou rastreamento de terceiros → fontes servidas do próprio site, com zero requisições externas | — | Vazamento de IP/referenciador para CDNs de fontes → eliminado por ativos locais | — | — |
| `marca/domain/cores.py` | — | Cores arbitrárias quebrando legibilidade ou injeção de valor CSS → validação estrita `#RRGGBB` mantida; busca binária limitada a 32 iterações por papel | — | — | — | — |
| Componentes `src/ui/` e páginas do site | — | XSS em textos livres, rótulos ou dados de marca → zero uso de `dangerouslySetInnerHTML` ou `innerHTML`; SVG enviado por usuário segue proibido (`ADR-021`); sem `<img>` de marca no corpo do feed | — | — | — | Nenhuma regra de permissão ou autorização alterada |

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Carregamento de fontes via CDN externa e quebra de futura CSP | Arquivos `.woff2` e licenças OFL servidos localmente pelo próprio site; o `frontend/Caddyfile` envia a CSP, com `font-src 'self'` e sem script embutido, além de `nosniff`, `X-Frame-Options: DENY` e `Referrer-Policy` | Implementada (M11b); CSP no código (M12) | `RNF-15`; `frontend/Caddyfile`, `frontend/src/assets/fontes/` |
| XSS por marcação nova em componentes de apresentação | Renderização declarativa em React sem `dangerouslySetInnerHTML`, preservando sanitização de `TextoLivre` e validação hexadecimal em `cores.py` | Implementada (M11b) | `frontend/src/*.test.tsx`, `backend/marca/tests/test_dominio_cores.py` |
| Perda de contraste em paletas extremas nos três temas | Calibração de `--marca-texto-destaque`, `--texto-sobre-erro`, `--borda-campo` e tokens semânticos em `marca/domain/cores.py` com testes parametrizados | Implementada (M11b) | `RNF-15`; `backend/marca/tests/test_dominio_cores.py` |

### A1: sessão do aplicativo

Elementos novos: o modelo `SessaoDoAplicativo` (hash SHA-256 do token, ID de instalação, plataforma, modelo do
aparelho, datas e motivo do encerramento), a autenticação `AutenticacaoPorToken` (`Authorization: Bearer`,
antes da sessão do site), as rotas abertas do app sob `acesso/app/`, o middleware `CookiesForaDasRotasDoApp`,
as rotas de "minhas sessões do aplicativo" e as do admin, e a tarefa diária
`acesso.encerrar_sessoes_vencidas`. As linhas "Sessão do aplicativo" e "Rotas abertas do app" da tabela STRIDE
da seção 1 e três ações novas cobrem as ameaças; abaixo, o que a implementação conferiu.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| CSRF ou login forjado pelas rotas do app | `authentication_classes = ()` em toda view de `acesso/app/` (teste estrutural); middleware tira os cookies de sessão e de CSRF antes do `SessionMiddleware`; nenhuma resposta de `acesso/app/` traz `Set-Cookie`, com ou sem o cookie do site | Implementada (A1) | `test_rotas_abertas_do_app.py` (CA-12 a CA-14); prova de mutação: sem o middleware, 23 testes falham |
| Token com cookie: qual sessão vale | Com `Bearer`, só o token decide; inválido responde 401 mesmo com cookie válido; `GET` e `DELETE acesso/app/sessao/` só aceitam o token | Implementada (A1) | `test_autenticacao_por_token.py` (CA-09), `test_rotas_abertas_do_app.py` |
| Token em log, banco, erro ou listagem | Só o hash no banco; auditoria só com `sessao_id`, `plataforma`, `modo` e `motivo`; listagem sem token, hash nem instalação; `Cache-Control: no-store` na resposta com token | Implementada (A1) | CA-29, CA-30 (`caplog` e corpo das respostas) |
| Enumeração de sessões de outro usuário | A rota própria responde 404 igual para a sessão de outro e para a inexistente; as do admin exigem admin na rota e no serviço | Implementada (A1) | CA-17, CA-19 |
| Sessão que continua valendo depois de redefinir a senha ou desativar | Encerramento explícito na mesma transação (uma falha forçada desfaz a troca de senha) | Implementada (A1) | CA-20, CA-21 |
| Sessões órfãs e acúmulo | Limite de 5 sessões válidas, com a mais antiga encerrada; uma por instalação, garantida por índice parcial no banco; tarefa diária idempotente, uma transação por sessão | Implementada (A1) | CA-22 a CA-24 |
| 401 sem `WWW-Authenticate` | Igual ao da sessão do site (o tratador do `kernel` não envia o cabeçalho); o status 401 e o código são os do contrato | Aceito; mantido em 2026-12-22. Rever se a API ganhar um cliente externo (D-26) | `test_autenticacao_por_token.py` |
| Log de acesso do proxy com o cabeçalho `Authorization` | Hoje o Caddy não grava log de acesso; se o M12 ligar, o cabeçalho fica fora | Planejada (M12) | Técnica da sessão do aplicativo, "Segurança" |

### A1: contrato da API

Elementos novos: o contrato OpenAPI versionado em `backend/openapi.yaml`, gerado pelo comando `contrato` do
`kernel` e conferido byte a byte no `verify` (`contrato-check`), com as extensões que declaram a sessão do
site e o token do app, o gancho que declara o envelope e as respostas de erro, e o plugin do pytest que
confere cada resposta dos testes contra o contrato. Nenhuma rota, permissão ou resposta da API muda.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| O contrato no repositório público revela a superfície da API | O código das rotas já é público no mesmo repositório; o arquivo não traz endereço de ambiente, segredo nem exemplo com dado real (teste do CA-10). A rota `schema/` e a página `docs/` continuam só para o admin (D-01) | Aceita (sem exposição nova); mantida em 2026-12-22. Rever se o contrato passar a trazer endereço ou dado real | `tests/test_contrato_da_api.py`; `acesso/tests/test_documentacao.py` |
| O app trata como sucesso um erro que o contrato não descrevia | Toda operação declara o envelope `Erro` nas respostas de erro; o teste de contrato falha quando uma resposta real tem situação HTTP ou corpo fora do contrato | Implementada (A1) | `tests/conferencia_do_contrato.py` na suíte inteira |
| Download declarado como JSON | Os downloads declaram o tipo real (anexos em PDF, PNG, JPEG ou WebP; recibo em PDF; relatório em PDF, CSV ou ZIP), conferido pelo teste de contrato | Implementada (A1) | `tests/test_contrato_da_api.py` (CA-09) |
| Dependência nova | `jsonschema` só no grupo de desenvolvimento, na versão do `uv.lock`; não entra na imagem da API | Implementada (A1) | `uv run poe audit` |

### A2: fundação do app

Elementos novos: o app em `mobile/` (Expo SDK 58, React Native 0.88.1) com o token de acesso e o ID de
instalação no armazenamento seguro do aparelho, o tema escolhido no mesmo armazenamento, os dados da API só em
memória (TanStack Query), o cliente tipado pelo contrato com duas instâncias (rotas abertas sem token, rotas
logadas com `Bearer`), o login por senha e pelo Google (biblioteca gratuita, adendo 1 da ADR-022), a trava de
`http://` fora do pacote de desenvolvimento e o workflow `mobile.yml`. A linha "App no aparelho" da tabela
STRIDE da seção 1 cobre as ameaças; abaixo, o que a implementação conferiu.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Token no aparelho ou em backup | Token e ID de instalação só no armazenamento seguro; `android:allowBackup="false"` no manifesto mesclado da release; leitura que falha vale como sem sessão | Implementada (A2) | `src/sessao/armazenamento.test.ts`, `app.config.test.ts`, manifesto mesclado da release |
| Dado da pessoa que sobrevive à troca de usuário | Limpeza ao sair e em qualquer 401: cancela as consultas, remove tudo menos a marca e a configuração públicas, descarta resposta de pedido feito com outro token | Implementada (A2) | `src/sessao/sessao.test.tsx` (resposta em voo de A depois da saída) |
| Senha ou credencial do Google em memória | Login por chamada direta, fora do cache de mutações; nenhuma das duas guardada | Implementada (A2) | `src/sessao/sessao.test.tsx` |
| Token, senha ou credencial em log ou URL | `no-console` como erro no lint; nenhum `console` no código do app; token só no cabeçalho | Implementada (A2) | `src/telas/seguranca.test.tsx`, `src/api/cliente.test.ts` |
| Token mandado a uma rota aberta | Cliente das rotas abertas nunca manda o cabeçalho de autorização | Implementada (A2) | `src/api/cliente.test.ts`, `src/marca/marca.test.tsx` |
| Tráfego sem TLS | Só o manifesto de debug libera HTTP; o manifesto mesclado da release não tem `usesCleartextTraffic` nem `networkSecurityConfig`; fora do pacote de desenvolvimento, `http://` leva a "Configuração inválida" sem nenhuma requisição | Implementada (A2) / release real no A11 | `src/config/configuracao.test.ts`, `src/telas/raiz.test.tsx` |
| Permissões além do necessário | A release pede só `INTERNET`, `ACCESS_NETWORK_STATE` e `ACCESS_WIFI_STATE` (detecção de rede); armazenamento externo, sobreposição de tela, vibração e biometria bloqueados no `app.config.ts`; nenhuma de localização ou contas. Desde a proteção do aparelho (A10), entram só `USE_BIOMETRIC`, `USE_FINGERPRINT` (a que vale no Android 7 e 8) e `DETECT_SCREEN_CAPTURE`, permissões normais, sem pedido à pessoa; `READ_MEDIA_IMAGES` fica bloqueada | Implementada (A2; revista no A10) | `app.config.test.ts`, manifesto mesclado da release |
| Imagem carregada de outro servidor | Escudo só por URL relativa à API; absoluta ou de outro esquema vale o escudo padrão | Implementada (A2) | `src/marca/marca.test.tsx` |
| Chave de debug pública e o login do Google | Cliente OAuth Android da chave de debug só no projeto Google de desenvolvimento; produção com outro client id web e a chave de release | Aceita por decisão do dono: cliente da chave de debug só no projeto de desenvolvimento / produção no A11 | README, "O aplicativo (Android)"; tarefa do A11 no `03-tasks.md` |
| Biblioteca do Google sobre o SDK legado do Google | Gatilho de troca na ADR-022; alternativa: módulo próprio sobre o Credential Manager | Aceita: biblioteca gratuita, com o gatilho de troca da ADR-022 | ADR-022, adendo 1 |
| Arquivo de chave ou do Google no repositório público | `mobile/.gitignore` com `google-services.json`, `GoogleService-Info.plist`, `*.keystore`, `*.jks` e `.env*`; nenhum client id nem segredo no código | Implementada (A2) | `git check-ignore`, busca no repositório |

### A3: push e canais

Elementos novos: o aparelho de push (`AparelhoDePush`, ligado à sessão do aplicativo, com o token de push
apagado ao desativar), o envio de push (`EnvioDePush`, um por notificação e aparelho, com situação e motivo),
a rota de registro `notificacoes/aparelhos/` (só com o token de acesso), o port `ProvedorDePush` com o
adaptador do FCM HTTP v1 pelo `google-auth` e a conta de serviço em `FCM_CONTA_DE_SERVICO`, a preferência
`push`, o texto fixo do push em cada tipo de notificação, `item_tipo` e `item_id` na caixa, a trava de linha
no envio do e-mail e do push, e a varredura agendada dos envios pendentes. As linhas "Registro do aparelho de
push", "Envio de push", "Tratador de `SessaoDoAplicativoEncerrada`" e "Varredura dos envios pendentes" da
tabela STRIDE e as ações novas cobrem as ameaças; abaixo, o que a implementação conferiu.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Push no aparelho em que outro usuário está logado | O token de push é único entre os aparelhos ativos (índice parcial no banco); uma sessão tem um aparelho ativo; o fim da sessão do aplicativo, por qualquer motivo, desativa o aparelho na mesma transação; o envio confere a sessão e desativa o aparelho se ela não vale | Implementada (A3) | `test_registro_do_aparelho.py`, `tests/test_push_ao_encerrar_sessoes.py`, `test_envio_de_push.py` |
| Registro pela sessão do site | 403: o aparelho só existe ligado a uma sessão do aplicativo | Implementada (A3) | `test_registro_do_aparelho.py` |
| Conteúdo da caixa no push | O pedido ao provedor leva só o título e o texto fixos do tipo, o canal e o ID da notificação; nunca o título e o texto da caixa, o item, o caminho, nome, e-mail ou valor | Implementada (A3) | `test_envio_de_push.py`, `test_fcm.py` |
| Tipo novo sem texto do push, ou texto com parte variável | O catálogo dos 52 tipos é conferido por teste, inteiro; texto com chave de formatação é recusado no registro do tipo | Implementada (A3) | `test_catalogo_do_push.py`, `test_tipos_com_push.py` |
| Token de push, texto ou credencial em log | O adaptador não loga nada do pedido; a falha passageira leva só o status HTTP e o código do provedor; a configuração inválida não repete o conteúdo | Implementada (A3) | `test_fcm.py` (`caplog`), `tests/test_configuracao_do_push.py` |
| Envio em dobro | Trava de linha no push e no e-mail; a varredura só repõe na fila | Implementada (A3) | `test_envio_de_push.py`, `test_trava_do_email.py`, `test_varredura.py` |
| Testes falando com o Google | Sem a variável, `PROVEDOR_DE_PUSH` é nulo; o adaptador é testado com sessão falsa | Implementada (A3) | `tests/test_configuracao_do_push.py`, `test_fcm.py` |
| O 400 do FCM tratado como token recusado | O provedor avisa que o 400 também pode ser defeito do corpo; o corpo é montado pelo sistema com texto fixo e testado, e o efeito é desativar o aparelho até o próximo registro | Aceita; mantida em 2026-12-22. Rever se um aparelho for desativado sem motivo aparente | `test_fcm.py` |

### A3: caixa e push no app

Elementos novos no app: a caixa de notificações e a notificação aberta, o cartão de permissão, o registro do
token de push, os canais do sistema, o toque no push, as preferências em "Mais", a limpeza da bandeja e do
token de push na saída e o encerramento pendente, gravado em toda saída e apagado com a confirmação da API (a
quarta chave do armazenamento seguro, `cm.encerramento`). A dependência nova é o `expo-notifications` 58.1.11;
a fronteira com ele é um arquivo só (`src/notificacoes/sistema.ts`), que não carrega a biblioteca sem o
arquivo do Firebase no build. A linha "Push no aparelho" da tabela STRIDE cobre as ameaças; abaixo, o que a
implementação conferiu.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Toque com o ID de outra pessoa ou com dados alterados | O app lê do push só o ID, aceito só como UUID, e busca a notificação pela API com a própria sessão; o 404 de um toque abre a caixa sem texto | Implementada (A3) | `src/notificacoes/sistema.test.ts`, `src/telas/toque.test.tsx` |
| Toque que abre a notificação depois de outra pessoa entrar | O toque espera em memória só enquanto a sessão é conferida ou sem rede; sem sessão, é descartado, e o login seguinte não o abre | Implementada (A3) | `src/telas/toque.test.tsx` |
| Aviso de uma pessoa na bandeja ou no aparelho da seguinte | Ao sair e em qualquer 401, a bandeja é limpa e o token de push é apagado no provedor; quem entra registra o próprio token para a própria sessão | Implementada (A3) | `src/telas/saidaComPush.test.tsx` |
| Saída sem rede | Em toda saída, o token de acesso sai da sessão e é gravado só como encerramento pendente, usado só no pedido de encerramento, pela instância aberta (o 401 dele não encerra a sessão de quem entrou depois); a confirmação, o 401 e o login seguinte o apagam | Implementada (A3) | `src/sessao/encerramentoPendente.test.tsx`, `src/telas/saidaComPush.test.tsx` |
| Saída com a rede travada, em que o pedido não responde | "Sair" tira o token da memória, guarda o encerramento pendente, limpa o aparelho e mostra a entrada sem esperar a rede; a falha ao guardar ou numa etapa da limpeza não prende a saída; a resposta só apaga o pendente se ele ainda for o mesmo token | Implementada (A10) | `src/sessao/saidaSemEspera.test.tsx`, `src/telas/saidaSemEsperaNaTela.test.tsx` |
| App fechado no meio da saída voltar a abrir com a sessão | Na abertura, um token igual ao pendente é uma saída já decidida: ele sai do armazenamento antes do pedido, e o que a conta deixou é limpo, como na abertura sem sessão | Implementada (A10) | `src/sessao/saidaSemEspera.test.tsx` |
| Esquecimento do push de quem saiu alcançar a conta seguinte | O token de quem saiu é esquecido na hora, sem esperar registro nenhum; o registro seguinte espera o esquecimento por até 10 segundos; cada sessão tem a própria fila de registro, e o token obtido para uma não é registrado em outra; se o esquecimento terminar depois do limite, quem estiver dentro é registrado de novo | Implementada (A10) | `src/telas/pushDaContaSeguinte.test.tsx` |
| Avisos guardados pelo provedor durante a saída sem rede | A prova no emulador mostrou que, sem rede, o apagamento do token não chega ao provedor e que os avisos aceitos nesse período aparecem cerca de 2 segundos depois de a rede voltar, ou quando o aparelho é ligado de novo, dentro da validade de 24 horas do aviso; cada repetição do encerramento apaga de novo o token e limpa a bandeja com o app aberto | Aceita pelo dono (2026-12-07) | Seção 1, ações |
| Token de push ou token pendente em log, URL ou armazenamento | O token de push só vai no corpo do registro; o app guarda em memória só qual registrou; nenhum `console` no código; só quatro chaves no armazenamento seguro | Implementada (A3) | `src/notificacoes/seguranca.test.tsx` |
| Permissões além das do push | Bloqueadas as 20 permissões de selo no ícone de fabricantes e a de origem da instalação, que as bibliotecas das notificações acrescentam; `VIBRATE` continua bloqueada, e os canais funcionam sem ela. O `RECEIVE_BOOT_COMPLETED` da biblioteca fica, sem uso pelo app (ela o usa para avisos locais agendados) | Implementada (A3); o `RECEIVE_BOOT_COMPLETED` aceito e mantido em 2026-12-22. Rever se o app usar aviso local agendado ou trocar a biblioteca | `app.config.test.ts`, manifesto mesclado da release |
| Arquivo do Firebase no repositório | Fora do repositório, lido de `GOOGLE_SERVICES_JSON` em `mobile/.env.local`; `google-services.json` e `.env*` no `mobile/.gitignore` | Implementada (A3) | `src/notificacoes/configuracao.test.ts`, `git check-ignore` |
| Build sem o Firebase | Nenhum token pedido nem registrado, sem cartão, a frase de indisponível em "Mais"; a biblioteca nem é carregada | Implementada (A3) | `src/notificacoes/semFirebase.test.tsx` |

### A4: acesso pelo app

Elementos novos no app: "Abrir um link", que reconhece o link colado de convite, verificação ou redefinição;
o cadastro com senha e pelo Google; a verificação do e-mail e o reenvio; a recuperação e a redefinição da
senha; e o telefone em "Mais". O token do link vive só no estado do fluxo, em memória, montado no grupo de
telas de fora da sessão. Nenhuma dependência nova, nenhuma mudança na API, no site, no `app.config.ts` ou no
manifesto, e nenhuma chave nova no armazenamento seguro. A linha "Links de uso único no app" da tabela STRIDE
cobre as ameaças; abaixo, o que a implementação conferiu.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Token do link vindo de fora do app | Nenhuma tela de `(acesso)` lê parâmetro de rota; as telas de token sem o link colado em memória voltam a "Abrir um link" antes de qualquer pedido; com um link colado, a tela usa só ele; `+not-found.tsx` substitui a tela padrão do Expo Router, que mostraria o endereço recebido com o token | Implementada (A4) | `src/telas/esquema.test.tsx` |
| Token do link, senha ou credencial do Google em cache, log, armazenamento, URL ou rota | Chamadas diretas às rotas abertas, fora do cache de consultas e de mutações; nenhum `console` no código; o armazenamento continua com as mesmas chaves; espiões no cache, no log, no armazenamento, nas URLs e na rota da tela durante os fluxos inteiros | Implementada (A4) | `src/telas/segurancaDoAcesso.test.tsx` |
| Token do link esquecido em memória | Descartado no fim de cada fluxo, ao voltar a "Abrir um link", ao sair das telas do fluxo (o grupo é desmontado) e ao abrir a sessão pelo Google | Implementada (A4) | `src/telas/abrirLink.test.tsx`, `cadastro.test.tsx`, `verificacao.test.tsx`, `recuperacao.test.tsx` |
| Cabeçalho de autorização numa rota aberta | As chamadas usam a instância aberta, que nunca manda o token de acesso, mesmo com um token no cliente | Implementada (A4) | `src/telas/segurancaDoAcesso.test.tsx` |
| Endereço colado aberto ou pedido | O reconhecimento é uma função de texto, sem rede; só `http` e `https`, pela forma do caminho; o token vai só à API do build | Implementada (A4) | `src/acesso/link.test.ts`, `src/telas/abrirLink.test.tsx` |
| Enumeração de contas pelo reenvio e pela recuperação | A mesma frase em toda resposta da API; só a falta de rede, o limite e o erro do servidor mostram outro texto, que não fala da conta (RN-025) | Implementada (A4) | `src/telas/reenvio.test.tsx`, `src/telas/recuperacao.test.tsx` |
| Teclado aprendendo o token | Campo do link sem correção, sem preenchimento (`importantForAutofill="no"`) e com a variação de senha visível; senhas escondidas, como senha nova | Implementada (A4); conferido no emulador: o teclado do sistema não sugeriu palavras no campo do link | `src/telas/camposDoAcesso.test.tsx` |
| Telas do fluxo dentro da sessão | O grupo `(acesso)` fica no mesmo guarda de fora da sessão que a entrada; com a sessão confirmada, as rotas dele levam a "Início" | Implementada (A4) | `src/telas/esquema.test.tsx` |
| Histórico da área de transferência; miniatura de apps recentes | Seção 1, ações | Risco aceito pelo dono em 2026-12-08 | — |

O cadastro pelo app mostra o mesmo aviso de privacidade do site (seção 2), conferido palavra por palavra
contra o `AvisoDePrivacidade` do site. A LGPD não muda: nenhum dado pessoal novo nem gravado; o telefone lido
do perfil fica só em memória e sai com a sessão.

### A5: aprovações no app

Elementos novos: na API, a rota de leitura das ações gerais de `aprovacoes` (`GET aprovacoes/acoes/`,
ADR-026); no app, a aba "Aprovações", condicionada a essa rota, a fila e a lista de solicitações, o detalhe
(versões, conteúdo do gasto, visão do caixa, histórico), os comandos (aprovar, contestar, recusar, retirar,
reabrir, cancelar) e a cotação do gasto aberta pelo visualizador do sistema. A dependência declarada é o
`expo-file-system` 58.0.16, que o `expo` já trazia no build. A linha "Aprovações e anexos no app" da tabela
STRIDE cobre as ameaças; abaixo, o que a implementação conferiu.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Rota de ações gerais revelando mais que o necessário | Só leitura, todo usuário ativo, sem dado pessoal; devolve só códigos de ação, calculados pela mesma leitura de gestão das rotas do motor; quem não vê a gestão recebe a lista vazia, o que o `403` das rotas já revelava; nenhuma auditoria | Implementada (A5) | `aprovacoes/tests/test_acoes_gerais.py` |
| Decisão de permissão no app | A aba segue só a rota de ações gerais e os botões só o campo `acoes`; um `403` numa rota da área faz o app consultar as ações gerais de novo; o teste de código do app continua sem cargo, admin ou código de permissão | Implementada (A5) | `src/telas/abaAprovacoes.test.tsx`, `src/telas/comandosDaSolicitacao.test.tsx`, `src/telas/codigo.test.js` |
| Anexo deixado no aparelho | Cache privado, pasta própria, nome opaco (UUID), arquivo só do app (`-rw-------` no emulador); apagado ao sair, em qualquer 401 e na abertura seguinte | Implementada (A5); conferido no emulador | `src/telas/segurancaDasAprovacoes.test.tsx`, `src/telas/cotacao.test.tsx` |
| Endereço, ID ou nome do anexo em log | Nenhum `console` no código; espião do log no download | Implementada (A5) | `src/telas/segurancaDasAprovacoes.test.tsx` |
| Respostas da API no cache HTTP em disco | `Cache-Control: no-store` em todo pedido do app | Implementada (A5) | Seção 1, ações |
| Anexo copiado pelo visualizador | Seção 1, ações | Risco aceito pelo dono em 2026-12-09; revisão no A10 | — |
| Texto da API interpretado como marcação | Todo texto da API em componente de texto; marcação aparece como texto | Implementada (A5) | `src/telas/detalheDaSolicitacao.test.tsx` |
| Dinheiro alterado por conversão | Formatação e troca de forma por texto, sem ponto flutuante; o total do gasto é o da API | Implementada (A5) | `src/formatos/dinheiro.test.ts`, `src/aprovacoes/conteudo.test.ts` |

A LGPD não muda: nenhum dado pessoal novo; os dados das telas ficam só em memória e saem com a sessão, e o
anexo baixado sai do cache nos mesmos momentos.

### A5: cobranças no app

Elementos novos: na API, as rotas de leitura `GET financeiro/acoes/` (ADR-026) e
`GET financeiro/pessoas/?finalidade=devedor|recebedor`, além da consulta pública `acesso.usuarios_ativos()`;
no app, a aba "Financeiro" ("Minhas cobranças" para todo usuário ativo e "Cobranças" condicionada às ações
gerais), detalhe da cobrança com QR Code Pix desenhado localmente sem HTML/WebView, cópia sensível do código
Pix, envio de comprovante por foto/galeria/arquivo (RF-170) e em mão, decisões da gestão com motivos da API
(RN-011), criação avulsa e em lote, abertura de comprovante/recibo pelo cache privado e destino `cobranca` na
caixa e no push (RF-160). Dependências nativas novas: `expo-image-picker`, `expo-document-picker`,
`expo-clipboard` e `expo-image-manipulator` (versões exatas do Expo SDK 58).

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Enumeração de usuários pela rota de pessoas | `finalidade` obrigatória (`devedor` ou `recebedor`); só `id` e `nome` (sem e-mail, telefone ou nome de usuário); `devedor` só para quem pode criar cobrança; `recebedor` só para quem tem cobrança própria pagável e lista apenas gestão e admins ativos excluindo o próprio ator; lista vazia fora do escopo; sem auditoria (RNF-12) | Implementada (A5) | `financeiro/tests/test_acoes_gerais_e_pessoas.py` |
| Rota de ações gerais revelando além das rotas | Só leitura, usuário ativo, sem dado pessoal; mesma função pura de autorização das rotas de leitura e criação de cobranças; lista vazia a quem não vê ou cria; sem auditoria (ADR-026) | Implementada (A5) | `financeiro/tests/test_acoes_gerais_e_pessoas.py` |
| Decisão de permissão no app ou uso indevido de códigos `modulo.acao` | Aba, opções e botões seguem só `GET financeiro/acoes/` e `detalhe.acoes`; `403` invalida ações gerais; tipos de decisão do financeiro isolados em `src/financeiro/tiposDeDecisao.ts` vigiado por teste próprio que bloqueia imports, funções e qualquer literal fora dos 8 tipos (os das cobranças e os das entradas) (RN-011, RNF-16) | Implementada (A5) | `src/telas/codigo.test.js`, `src/financeiro/tiposDeDecisao.test.js`, `src/telas/abaFinanceiro.test.tsx`, `src/telas/acoesDaCobranca.test.tsx` |
| Foto ou arquivo de comprovante deixado no aparelho | Cópia temporária só em `Paths.cache/envios/` com nome opaco (UUID), apagada após envio aceito, ao trocar/remover, ao fechar ou sair da tela, ao sair da sessão, em qualquer `401` e na abertura seguinte; nada vai para a galeria nem para log (RF-170, RNF-17, ADR-025) | Implementada (A5); conferida no emulador | `src/telas/pagamentoDaCobranca.test.tsx`, `src/telas/segurancaDasCobrancas.test.tsx` |
| Permissão excessiva no Android (microfone ou armazenamento) | `CAMERA` pedida só no toque em "Tirar foto"; `microphonePermission: false` remove `RECORD_AUDIO`; armazenamento externo continua bloqueado; galeria e arquivo usam os seletores do sistema (RNF-07, RNF-17) | Implementada (A5); manifesto da release conferido | `mobile/app.config.ts`, `mobile/app.config.test.ts` |
| Exposição do código Pix na área de transferência ou leitura indevida | Gravação com `android: { isSensitive: true }` (sem prévia no Android 13+); o app não contém nenhuma chamada de leitura da área de transferência (RNF-17) | Implementada (A5) | `src/arquivos/areaDeTransferencia.ts`, `src/telas/detalheDaCobranca.test.tsx`, `src/telas/segurancaDasCobrancas.test.tsx` |
| Injeção em QR Code, textos da API ou erro de ponto flutuante em dinheiro | Parser puro do SVG de QR Code desenhando apenas `<View>` nativos (sem HTML/WebView); textos em componente de texto; valores e datas convertidos por texto sem ponto flutuante nem soma de parcelas (RNF-16, RNF-17) | Implementada (A5) | `src/financeiro/qrcode.test.ts`, `src/formatos/data.test.ts`, `src/telas/segurancaDasCobrancas.test.tsx` |
| Comprovante ou recibo copiado pelo visualizador do sistema | Reaproveita `abrirAnexo` (`Paths.cache/anexos/`, nome opaco, `Cache-Control: no-store`); risco já aceito pelo dono em 2026-12-09 | Risco aceito pelo dono; revisão no A10 | Seção 1, ações |

A LGPD não ganha dado pessoal novo persistido; a rota de pessoas para escolha expõe apenas `id` e `nome` sob
escopo estrito por finalidade, e comprovantes em envio ficam somente no cache privado temporário até o envio
ou encerramento.

### A5: entradas, recorrências e suspensões no app

Elementos novos: na API, a ampliação aditiva de `GET financeiro/acoes/` (ver e registrar entradas, ver e criar
recorrências, ver e criar suspensões), a finalidade `suspensao` em `GET financeiro/pessoas/` e o campo `acoes`
nos itens de recorrência e suspensão, calculados por funções puras do domínio sem consultas repetidas por item
(ADR-026); no app, a aba "Financeiro" com até cinco opções, entradas sem devedor (resumo pronto da API, lista,
detalhe, validar, rejeitar, estornar e registro com foto, galeria ou arquivo), entrada aberta pela notificação e
pelo push (RF-160), recorrências (criar, editar, desativar e histórico) e suspensões (criar, encerrar e
histórico). Nenhuma dependência nova nem mudança no manifesto do Android.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Ampliação do escopo da lista de pessoas com a finalidade de suspensão | Só quem pode criar suspensão (admin ou gestão com `cobrancas.suspender`) recebe os usuários ativos, com apenas `id` e `nome` e ordem por nome; os demais recebem lista vazia; sem auditoria (RNF-12) | Implementada (A5) | `financeiro/tests/test_acoes_gerais_e_pessoas.py` |
| Botões de recorrência e suspensão decididos no app | `acoes` de cada item vêm das mesmas funções puras de autorização dos comandos, calculadas uma vez por listagem; o app só mostra o que vem no item e as ações gerais; `403` reconsulta as ações gerais e tira a área sem acesso (ADR-026, RNF-16) | Implementada (A5) | `financeiro/tests/test_acoes_gerais_e_pessoas.py`, `src/telas/navegacaoFinanceiro.test.tsx`, `src/telas/recorrenciasLista.test.tsx`, `src/telas/suspensoesLista.test.tsx` |
| Uso indevido de códigos `modulo.acao` no app | Os tipos de decisão de validar e rejeitar entrada entram na lista fechada de `src/financeiro/tiposDeDecisao.ts`, agora com 8 literais, vigiada por teste próprio; nenhum outro arquivo do app tem código de permissão ou cargo (RN-011) | Implementada (A5) | `src/financeiro/tiposDeDecisao.test.js`, `src/telas/codigo.test.js` |
| Comprovante de entrada deixado no aparelho | Reaproveita `cache/envios/` e `cache/anexos/` com nome opaco, apagados depois do envio, ao trocar, remover ou sair da tela, ao sair da sessão, em qualquer `401` e na abertura seguinte; nada vai para a galeria nem para log (RF-170, RNF-17, ADR-025) | Implementada (A5); conferida no emulador | `src/telas/novaEntrada.test.tsx`, `src/telas/segurancaDasEntradas.test.tsx` |
| Resposta da API guardada em cache de disco | Todo pedido das telas novas leva `Cache-Control: no-store` e o token, como o cliente já fazia (ADR-025) | Implementada (A5) | `src/telas/segurancaDasEntradas.test.tsx` |
| Injeção em textos da API ou erro de ponto flutuante em dinheiro | Origem, evidência, justificativa e nomes como texto; resumo de entradas pronto da API; valores convertidos por texto, inclusive o pré-preenchimento da edição de recorrência (RNF-16) | Implementada (A5) | `src/telas/segurancaDasEntradas.test.tsx`, `src/formatos/valorParaEdicao.test.ts` |
| Comprovante de entrada copiado pelo visualizador do sistema | Mesmo `abrirAnexo` das cobranças; risco já aceito pelo dono em 2026-12-09 | Risco aceito pelo dono; revisão no A10 | Seção 1, ações |

### A6: saídas e lançamentos no app

Elementos novos: na API, a ampliação aditiva de `GET financeiro/acoes/` (`ver_saidas` e `ver_lancamentos`,
pela mesma conferência das rotas de saídas, estornos e lançamentos) e o campo `complemento_a_enviar` (`id` e
`valor`) no detalhe da saída, o mesmo que o envio aceita (ADR-026); no app, as opções "Saídas" e "Lançamentos"
na aba "Financeiro", a lista e o detalhe da saída com caixa, filas e filtros, o envio do recurso, a prestação
de contas e a devolução da sobra com foto, galeria ou arquivo, a devolução da prestação, a liquidação e o
estorno, os estornos registrados, os lançamentos e a saída aberta pela notificação e pelo push (RF-160).
Nenhuma dependência nova nem mudança no manifesto do Android.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Áreas de saídas e lançamentos decididas no app | `ver_saidas` e `ver_lancamentos` vêm da mesma regra de leitura da gestão que as rotas, sem auditoria, com paridade conferida contra `GET saidas/` e `GET lancamentos/`; o app só mostra o que a API devolve e um `403` reconsulta as ações gerais (ADR-026, RNF-16) | Implementada (A6) | `financeiro/tests/test_acoes_gerais_e_pessoas.py`, `src/telas/navegacaoSaidasELancamentos.test.tsx` |
| Complemento escolhido no aparelho | `complemento_a_enviar` vem pronto da API (o mais antigo aprovado sem envio), igual ao que o envio aceita e só com `id` e `valor`; o app não compara nem soma | Implementada (A6) | `financeiro/tests/test_complemento_a_enviar.py`, `src/telas/enviarRecurso.test.tsx` |
| Uso indevido de códigos `modulo.acao` no app | O tipo de decisão de devolver a prestação entra na lista fechada de `src/financeiro/tiposDeDecisao.ts`, agora com 9 literais, vigiada por teste próprio (RN-011) | Implementada (A6) | `src/financeiro/tiposDeDecisao.test.js`, `src/telas/codigo.test.js` |
| Comprovante de envio, de prestação ou de devolução deixado no aparelho | Reaproveita `cache/envios/` e `cache/anexos/` com as limpezas do A5 (envio, troca, remoção, fechar o formulário, sair da tela, `401`, sair da sessão e abertura seguinte); a foto recuperada abre só o formulário da primeira ação com comprovante, sem nada gravado para lembrar (RF-170, RNF-17, ADR-025) | Implementada (A6); conferida no emulador | `src/telas/segurancaDasSaidas.test.tsx`, `src/telas/devolverSobra.test.tsx` |
| Resposta da API guardada em cache de disco | Todo pedido das telas novas leva `Cache-Control: no-store` e o token; listas e detalhes só em memória (ADR-025) | Implementada (A6) | `src/telas/segurancaDasSaidas.test.tsx` |
| Erro de ponto flutuante ou troca de sinal em dinheiro | Caixa, totais da saída e valores dos lançamentos prontos da API; o estorno chega negativo e só é formatado; valores digitados convertidos por texto (RNF-16) | Implementada (A6) | `src/telas/lancamentos.test.tsx`, `src/telas/saidasLista.test.tsx` |
| Comprovante de saída copiado pelo visualizador do sistema | Mesmo `abrirAnexo` das cobranças e das entradas; risco já aceito pelo dono em 2026-12-09 | Risco aceito pelo dono; revisão no A10 | Seção 1, ações |

### A6: formulário do gasto no app

Elementos novos: no motor, a função pública `indicacao_de_aprovador`, que diz se quem vai enviar um pedido
precisa indicar aprovador e quem o motor aceitaria, pelos mesmos fatos do envio; no financeiro, `pedir_gasto`
em `GET financeiro/acoes/` e `precisa_indicar_aprovador` e `aprovadores_elegiveis` em `GET
financeiro/referencias-gastos/` (ADR-026), sem mudar o campo que o site usa; no app, o pedido de gasto com
itens, cotação por foto, galeria ou arquivo e aprovador indicado quando exigido, o pedido de complemento no
detalhe da saída e o reenviar e o editar da solicitação de gasto. Nenhuma dependência nova nem mudança no
manifesto do Android.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Botão de pedir gasto e exigência do aprovador decididos no app | `pedir_gasto` vem da mesma leitura de gestão da rota de gastos, sem auditoria; a exigência e a lista dos elegíveis vêm da regra do motor num lugar só, com paridade conferida contra o envio real; o app só mostra o campo quando a API diz (RF-035, RNF-16) | Implementada (A6) | `aprovacoes/tests/test_indicacao_de_aprovador.py`, `financeiro/tests/test_formulario_do_gasto_api.py`, `src/telas/aprovadorIndicado.test.tsx` |
| Exposição da lista de aprovadores | `aprovadores_elegiveis` só com `id` e `nome`, sem o próprio usuário, entregue só a quem lê a gestão, o mesmo público das outras referências do gasto. A lista `aprovadores_gastos`, sem uso, saiu em 26/12/2026 (RNF-12) | Implementada (A6) | `financeiro/tests/test_formulario_do_gasto_api.py` |
| Cotação deixada no aparelho ou enviada em duplicidade | A cotação usa o componente de comprovante: cópia só em `cache/envios/`, apagada depois do envio, ao trocar, remover, fechar ou sair da tela, em qualquer `401` e ao sair da sessão; a cotação aceita é reaproveitada na nova tentativa com o mesmo arquivo, o que evita cotações órfãs e registros repetidos (RF-170, RNF-17, ADR-025) | Implementada (A6); conferida no emulador | `src/telas/cotacaoDoGasto.test.tsx`, `src/telas/pedirComplemento.test.tsx`, `src/telas/cotacaoAoReenviar.test.tsx` |
| Total do gasto calculado no aparelho | O formulário não soma itens; o total é o da API na solicitação criada; valores digitados convertidos por texto (RNF-16) | Implementada (A6) | `src/telas/pedirGasto.test.tsx` |
| Editar uma solicitação aprovada cancela a saída aberta | Comportamento da API desde o M7, igual ao site; o app reconsulta as saídas e não decide nada | Comportamento mantido; aviso previsto (D-43) | `src/telas/reenviarEEditarGasto.test.tsx` |
| Cotação copiada pelo visualizador do sistema | Mesmo `abrirAnexo` dos comprovantes; risco já aceito pelo dono em 2026-12-09 | Risco aceito pelo dono; revisão no A10 | Seção 1, ações |

### A7: eventos e calendário no app

Elementos novos: na API, `GET eventos/acoes/` (`ver_eventos` e `propor_evento`, pelas mesmas conferências das
rotas, com a lista vazia a quem não lê a gestão) e, em `GET eventos/referencias/`, a exigência do aprovador
indicado vinda da regra do motor (`aprovacoes.public.indicacao_de_aprovador`) com a lista
`aprovadores_elegiveis`, sem mudar `aprovadores_eventos`, que o site usa (ADR-026, ADR-003); no app, a seção
"Clube" no "Início", a agenda do mês, todos os eventos, o detalhe com as solicitações ligadas e a saída do
orçamento, a presença, propor, editar, reabrir, confirmar a realização, cancelar, o orçamento com o formulário
do gasto e a cotação por foto, galeria ou arquivo, o evento aberto pela notificação e pelo push (RF-160) e o
conteúdo do evento na solicitação. Nenhuma dependência nova nem mudança no manifesto do Android.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Área de eventos e botão de propor decididos no app | `ver_eventos` e `propor_evento` vêm das mesmas conferências de `GET eventos/` e `POST eventos/`, sem auditoria, com paridade conferida; o app só mostra o que a API devolve, e um `403` reconsulta as ações gerais e fecha a área sem acesso (ADR-026, RNF-16) | Implementada (A7) | `eventos/tests/test_acoes_gerais_e_indicacao.py`, `src/telas/areaDeEventos.test.tsx` |
| Regra da auto-aprovação repetida em `eventos` | A exigência e os elegíveis vêm do motor, iguais ao envio real para o admin, para quem só propõe e para quem aprova com e sem auto-aprovação; `eventos` deixou de citar a permissão de auto-aprovação (RF-035) | Implementada (A7) | `eventos/tests/test_acoes_gerais_e_indicacao.py` |
| Exposição de nomes | `aprovadores_elegiveis` só com `id` e `nome`, sem o próprio usuário; os nomes das presenças, do proponente e de quem decidiu aparecem só a quem lê a gestão, como no site (RNF-12) | Implementada (A7) | `eventos/tests/test_acoes_gerais_e_indicacao.py`, `src/telas/presencaNoEvento.test.tsx` |
| Auditoria repetida pela mesma presença | O app não envia a resposta de presença que já é a do usuário | Implementada (A7) | `src/telas/presencaNoEvento.test.tsx` |
| Data e hora deslocadas no aparelho | O dia e a hora são recortados do texto da API e enviados sem fuso; o dia da semana é calculado em UTC só com ano, mês e dia (RNF-16) | Implementada (A7) | `src/formatos/dataDoEvento.test.ts`, `src/eventos/agenda.test.ts`, `src/telas/calendarioDeEventos.test.tsx` |
| Cotação do orçamento deixada no aparelho ou enviada em duplicidade | O orçamento usa o formulário do gasto: cópia só em `cache/envios/`, apagada depois do envio, ao trocar, remover, fechar ou sair, em qualquer `401` e ao sair da sessão; a cotação aceita é reaproveitada na nova tentativa com o mesmo arquivo (RF-170, RNF-17, ADR-025) | Implementada (A7) | `src/telas/orcamentoDoEvento.test.tsx` |
| Resposta da API guardada em cache de disco | Todo pedido das telas novas leva `Cache-Control: no-store` e o token; agenda, listas e detalhes só em memória (ADR-025) | Implementada (A7) | `src/telas/orcamentoDoEvento.test.tsx` |
| Cotação copiada pelo visualizador do sistema | Mesmo `abrirAnexo` dos comprovantes; risco já aceito pelo dono em 2026-12-09 | Risco aceito pelo dono; revisão no A10 | Seção 1, ações |

### A7: documentos e atas no app

Elementos novos: na API, `GET comunicacao/acoes/` (`ver_documentos`, `enviar_documento` e `registrar_ata`,
pelas mesmas conferências das rotas, com a lista vazia a quem não lê a gestão, ADR-026); no app, a entrada
"Documentos" na seção "Clube", a lista com filtros, o detalhe com as versões e os comunicados que indexam, a
abertura de qualquer versão no visualizador do sistema, enviar documento e registrar ata com foto, galeria ou
arquivo, nova versão com motivo, arquivar e desarquivar. Nenhuma dependência nova nem mudança no manifesto do
Android.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Entrada e botões de documentos decididos no app | `ver_documentos`, `enviar_documento` e `registrar_ata` vêm das mesmas conferências de `GET documentos/`, `POST documentos/` e `POST documentos/atas/`, sem auditoria, com paridade conferida; os botões de cada documento vêm só do `acoes` dele; um `403` reconsulta as ações gerais e fecha a área sem acesso (ADR-026, RNF-16) | Implementada (A7) | `comunicacao/tests/test_acoes_gerais.py`, `src/telas/areaDeDocumentos.test.tsx`, `src/telas/detalheDoDocumento.test.tsx` |
| Documento visível a quem não deveria | A API só serve a quem lê a gestão (`403` aos demais); o app só mostra o que ela devolve, e o aviso de dado pessoal do site aparece antes do arquivo nas duas telas de envio (RNF-07) | Implementada (A7) | `src/telas/enviarDocumento.test.tsx`, `src/telas/registrarAta.test.tsx` |
| Arquivo enviado deixado no aparelho | A foto ou o arquivo escolhido fica só em `cache/envios/`, apagado depois do envio, ao trocar, remover, fechar o formulário e sair da tela, em qualquer `401` e ao sair da sessão (RF-170, RNF-17, ADR-025) | Implementada (A7) | `src/telas/segurancaDosDocumentos.test.tsx`; inspeção `adb` |
| Arquivo aberto fora do cache privado | O arquivo vai com o token para `cache/anexos/` com nome opaco e abre no visualizador do sistema; nada vai para os downloads nem para a galeria | Implementada (A7) | `src/telas/abrirVersaoDoDocumento.test.tsx`, `src/telas/segurancaDosDocumentos.test.tsx` |
| Tipo ou tamanho de arquivo conferido no aparelho | O app não confere: PDF, PNG, JPEG ou WebP até 5 MB são conferidos só pela API, e o app mostra a mensagem do código abaixo do campo (RNF-16) | Implementada (A7) | `src/telas/enviarDocumento.test.tsx` |
| Resposta da API guardada em cache de disco | Todo pedido da comunicação leva `Cache-Control: no-store` e o token; lista, referências e detalhes só em memória (ADR-025) | Implementada (A7) | `src/telas/segurancaDosDocumentos.test.tsx` |
| Arquivo copiado pelo visualizador do sistema | Mesmo `abrirAnexo` dos comprovantes e das cotações; risco já aceito pelo dono em 2026-12-09 | Risco aceito pelo dono; revisão no A10 | Seção 1, ações |
| Nome da foto da câmera aparece como nome do arquivo da versão | O nome opaco é gerado pelo aparelho, como nas cobranças e nas saídas; não carrega dado pessoal | Débito já registrado (família do D-42); correção no A10 | D-42, no `02-plan.md` |

### A7: feed e comunicados no app

Elementos novos: na API, os códigos `ver_feed`, `publicar_comunicado` e `ver_despublicados` em
`GET comunicacao/acoes/` (pelas mesmas conferências das rotas, sem auditoria, ADR-026); no app, a entrada
"Feed" na seção "Clube", o feed com os fixados e a paginação, o detalhe do comunicado com os documentos
vinculados, as reações e quem reagiu, os comentários, publicar e editar com documentos da aba, fixar,
desafixar, despublicar, republicar, os despublicados, o destino `comunicado` das notificações e os títulos de
"Comunicados que indexam" abrindo o comunicado. Nenhuma dependência nova, nenhum arquivo no aparelho e
nenhuma mudança no manifesto do Android.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Entrada e botões do feed decididos no app | `ver_feed`, `publicar_comunicado` e `ver_despublicados` vêm das mesmas conferências de `GET comunicados/` e `POST comunicados/`, sem auditoria, com paridade conferida; os botões de cada comunicado e de cada comentário vêm só do `acoes` dele; um `403` reconsulta as ações gerais e fecha a área sem acesso (ADR-026, RNF-16) | Implementada (A7) | `comunicacao/tests/test_acoes_gerais_do_feed.py`, `src/telas/areaDoFeed.test.tsx`, `src/telas/detalheDoComunicado.test.tsx` |
| Comparação do autor do comentário virar decisão de acesso | O app compara o autor com o usuário da sessão só para escolher a forma do botão "Ocultar" (na hora, sem motivo, ou com o campo do motivo), e só quando `acoes` já traz `ocultar_comentario`; o botão nunca nasce nem some por essa comparação, e a API decide de novo (RF-137, RNF-16) | Implementada (A7) | `src/telas/moderacaoDeComentarios.test.tsx` |
| Texto de comunicado ou de comentário interpretado como marcação | Título, texto, comentário, motivo e nomes aparecem só como texto, com as quebras de linha; o app não tem HTML nem formatação (RNF-07) | Implementada (A7) | `src/telas/segurancaDoFeed.test.tsx` |
| Nomes de quem reagiu e comentou a quem não deveria | A API só serve a quem lê a gestão (`403` aos demais) e só manda `quem` no detalhe; o app mostra o que ela devolve (RNF-12) | Implementada (A7) | `src/telas/reacoesDoComunicado.test.tsx` |
| Comunicado ou comentário no log ou em cache de disco | Todo pedido da comunicação leva `Cache-Control: no-store` e o token; feed, detalhe e comentários só em memória; nenhum `console` chamado com título, texto, comentário ou nome; nenhum arquivo gravado (ADR-025) | Implementada (A7) | `src/telas/segurancaDoFeed.test.tsx` |
| Reação decidida no app | O toque envia só o tipo; reagir, trocar ou retirar é decisão da API, e a tela mostra o que ela devolve | Implementada (A7) | `src/telas/reacoesDoComunicado.test.tsx` |
| Despublicar ou ocultar apagar o conteúdo | Nada é apagado: despublicar exige motivo e ocultar mantém o comentário, e a gerência reexibe e republica; o app não tem ação de apagar (RN-014) | Implementada (A7) | `src/telas/acoesDoComunicado.test.tsx`, `src/telas/moderacaoDeComentarios.test.tsx` |

### A8: dashboard e perfil no app

Elementos novos: na API, `do_mes.proporcao` e `hoje.proporcao` em `GET relatorios/dashboard/` e o nome certo
do `tipo` no contrato; no app, o painel completo e o básico no "Início", os atalhos com filtro e "Meu perfil".
Uma dependência nova (`react-native-svg`), sem permissão nova no manifesto e sem arquivo no aparelho.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Painel completo entregue a quem não lê a gestão | Quem decide é o serviço, pelo tipo da resposta; o app desenha o que recebeu e não lê cargo nem permissão (RF-100, RNF-16) | Implementada (M10 e A8) | `relatorios/tests/test_contrato_e_proporcao_do_painel.py`, `src/telas/painelBasico.test.tsx`, `src/telas/codigo.test.js` |
| Perfil de outro usuário | O app só chama as rotas do próprio perfil e "minhas permissões", nunca uma rota com o ID de outra pessoa | Implementada (A8) | `src/telas/segurancaDoPainelEDoPerfil.test.tsx` |
| Atalho do painel dar acesso a uma área | O atalho só existe com o código vindo das ações gerais; a área confere de novo, e parâmetro desconhecido é ignorado | Implementada (A8) | `src/telas/atalhosDoPainel.test.tsx` |
| Valor, nome ou permissão no log ou em cache de disco | Todo pedido leva `Cache-Control: no-store` e o token; painel e perfil só em memória; nada no `console` (ADR-025) | Implementada (A8) | `src/telas/segurancaDoPainelEDoPerfil.test.tsx`; inspeção `adb` |
| Conta com dinheiro no aparelho mostrar número errado | A proporção vem da API, e o app não converte nem soma valores | Implementada (A8) | `src/telas/codigoDoPainel.test.js` |
| Dependência nova de desenho | `react-native-svg` com versão exata, MIT, sem permissão; recebe só larguras calculadas | Implementada (A8) | Seção 28 |

### A9: usuários e convites no app

Elementos novos: na API, as ações gerais e as ações de cada usuário e convite, e o destino do aviso de novo
diretor; no app, a seção "Administração" (usuários e convites), "Meus aparelhos" e o perfil de outro usuário;
no site, as sessões do aplicativo. Sem dependência nova, sem permissão nova no manifesto e sem arquivo no
aparelho.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Elevação de privilégio por um botão que o app não deveria mostrar | A API confere na rota e no serviço; o app desenha só o `acoes` de cada item (ADR-026) | Implementada (A9) | `acesso/tests/test_acoes_dos_itens.py`, `acesso/tests/test_acoes_gerais.py` |
| **Celular do admin desbloqueado vira painel de controle** (desativar usuário, dar o papel de admin, conceder permissão) | Confirmação em diálogo e do aparelho (ADR-027), sessões revogáveis e auditoria de cada ação | Implementada (A10); conferida no emulador ao dar e tirar o papel de admin e ao conceder permissão | `src/telas/acoesDoUsuario.test.tsx`, `src/telas/confirmacaoForteNasAcoes.test.tsx` |
| Link de convite vaza pela área de transferência ou pelo compartilhamento | Uso único, 24 h, revogável, cadastro sem cargo; cópia marcada como sensível; fora de cache, log, rota e armazenamento | Implementada (A9) | `src/telas/linkDoConvite.test.tsx` |
| Dado de outra pessoa no aparelho | Só em memória; apagado ao sair e em `401`; `no-store` | Implementada (A9) | `src/telas/segurancaDeUsuariosEConvites.test.tsx`; `adb run-as` |
| Consulta de perfil sem intenção infla ou falseia a auditoria | Aviso antes do pedido; sem releitura automática | Implementada (A9) | `src/telas/perfilDeOutroUsuario.test.tsx` |
| Aviso antigo ou de outro tipo levando à tela do admin | Só `cadastro_de_usuario` tem destino; quem não é mais admin recebe a recusa da API | Implementada (A9) | `src/telas/destinoDoAvisoDeUsuario.test.tsx` |
| Aparelho perdido continua com acesso | O admin e o próprio usuário encerram uma sessão ou todas, no app e no site; desativar encerra as sessões (RN-028) | Implementada (A1 e A9) | `src/telas/aparelhosDoUsuario.test.tsx`, `src/telas/meusAparelhos.test.tsx`, `frontend/src/aparelhos.test.tsx` |

### A9: classificação e permissões no app

Elementos novos: na API, as ações gerais de permissões, as referências para classificar e conceder, o acesso
total de um usuário e as `acoes` de cargos, setores, concessões e detalhe; no app, "Cargos", "Setores",
"Permissões" e as seções de classificação e permissões do usuário. Sem dependência nova, sem permissão nova no
manifesto e sem arquivo no aparelho.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Elevação de acesso por quem tem acesso total | Só o admin nas rotas de escrita, nas referências e no acesso total, na rota e no serviço; `acoes` vazia para os demais | Implementada (A9) | `permissoes/tests/test_acoes_e_acesso_total.py`, `permissoes/tests/test_referencias.py` |
| **Celular do admin desbloqueado concede acesso total ou classifica contas** | Confirmação em diálogo e do aparelho (ADR-027), sessões revogáveis e auditoria na mesma transação | Implementada (A10); conferida no emulador ao conceder e revogar permissão; o resto, só por teste | `src/telas/permissoesNoUsuario.test.tsx`, `src/telas/confirmacaoForteNasAcoes.test.tsx` |
| Dados de outros usuários na rota de referências | Só admin ativo; só `id` e `nome` | Implementada (A9) | `permissoes/tests/test_referencias.py` |
| Concessão duplicada ou corrida no acesso total | Unicidade no banco, concessão idempotente e um pedido por vez no app | Implementada (A9) | `permissoes/tests/test_acoes_e_acesso_total.py`, `src/telas/permissoesDoAdmin.test.tsx` |
| Classificação e permissões guardadas no aparelho | Só em memória, `no-store`, apagado ao sair e em `401` | Implementada (A9) | `src/telas/segurancaDePermissoes.test.tsx` |
| Botão diferente da regra do servidor | Funções puras de autorização e testes de paridade; o app não lê papel nem código de permissão | Implementada (A9) | `permissoes/tests/test_acoes_e_acesso_total.py`, `src/telas/codigo.test.js` |

### A9: catálogos do clube no app

Elementos novos: na API, os códigos de gestão dos catálogos nas quatro rotas de ações gerais e as `acoes` de
motivos, categorias e chaves Pix; no app, "Motivos de decisão", "Categorias financeiras", "Categorias de
evento", "Categorias de documento" e "Chaves Pix". Sem dependência nova, sem migração, sem permissão nova no
manifesto e sem arquivo no aparelho.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Quem tem cargo ou acesso total tentando manter motivos, categorias ou chaves Pix | Só o admin nas rotas de escrita, na rota e no serviço; `acoes` vazia para os demais | Implementada (A9) | `aprovacoes/tests/test_acoes_motivos.py`, `financeiro/tests/test_acoes_catalogos.py`, `eventos/tests/test_acoes_categorias.py`, `comunicacao/tests/test_acoes_categorias.py` |
| **Celular do admin desbloqueado desativa catálogos, cadastra, edita ou reativa uma chave Pix ou troca a padrão do clube** | Confirmação em diálogo e do aparelho (ADR-027) antes de desativar, de cadastrar uma chave, de salvar a edição, de reativá-la e de trocar a padrão, sessões revogáveis e auditoria na mesma transação | Implementada (A10); cadastrar e reativar uma chave, conferidos no emulador com PIN; as demais, só por teste | `src/telas/chavesPix.test.tsx`, `src/telas/confirmacaoForteNasAcoes.test.tsx` |
| CPF pessoal exposto como chave Pix | O aviso de LGPD do site aparece ao escolher CPF, no cadastro e na edição; testes e prova só com chaves inventadas (RN-003) | Implementada (A9) | `src/telas/chavesPix.test.tsx`; no emulador |
| Dados dos catálogos e chaves Pix no aparelho | Só em memória, `no-store`, apagados ao sair e em `401`, sem log | Implementada (A9) | `src/telas/segurancaDeCatalogos.test.tsx`; `adb run-as` |
| Botão diferente da regra do servidor | Funções puras de autorização e testes de paridade; o app não lê papel nem código de permissão | Implementada (A9) | Testes de paridade dos quatro módulos, `src/telas/codigo.test.js` |

### A9: marca no app

Elementos novos: na API, `GET /api/v1/marca/acoes/` calculada por função pura em `marca.domain.autorizacao`
sobre `permissoes.pode(ator_id, "marca.gerenciar")`; no app, "Marca" em "Administração" de "Mais", a tela
"Personalização da marca" (nome, cores `#RRGGBB` com amostra, tema padrão, avisos de contraste, envio de
escudo, símbolo secundário e seis ícones em PNG/WebP via seletor de arquivos sem recompressão, remoção,
restauração ao padrão neutro com diálogo e histórico sob demanda). Sem dependência nova, sem migração e sem
permissão nova no manifesto.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Usuário sem `marca.gerenciar` tentando alterar marca, enviar ativos, restaurar ou ler histórico | `PodeGerenciarMarca` na rota e `exigir_permissao_gerenciar` no serviço em todas as rotas protegidas; `GET marca/acoes/` devolve `gerenciar_marca` só quando `permissoes.pode` libera (admin, acesso total ou `marca.gerenciar`), com teste de paridade | Implementada (A9) | `marca/tests/test_acoes_gerais.py`, `src/telas/marcaEmMais.test.tsx` |
| Envio de SVG, script disfarçado, bomba de descompressão ou imagem acima dos limites pelo celular | Validação integral no servidor (ADR-021): magic bytes PNG/WebP, conferência de extensão e `Content-Type`, decodificação Pillow com limite de pixels, teto de 2 MB / 2048×2048 px (escudo e símbolo) e 512 KB / 512×512 px (ícones); gravação sob chave opaca e entrega com `nosniff` e `CSP: default-src 'none'; sandbox` | Implementada (A9) | `marca/tests/test_modelos_e_servicos.py`, `src/telas/marcaAtivos.test.tsx`; no emulador |
| Arquivo selecionado no aparelho permanecer em cache ou expor caminho/nome em log | Cópia temporária com nome UUID opaco só em `Paths.cache/envios/`, apagada imediatamente no `finally` do envio (sucesso ou falha), além de `apagarEnvios()` na abertura, ao sair e em `401`; sem log de conteúdo ou caminho | Implementada (A9) | `src/arquivos/ativosDaMarca.test.ts`, `src/telas/segurancaDaMarca.test.tsx`; `adb run-as` |
| URL de ativo manipulada apontando para servidor externo | `escudoNaApi` aceita só caminhos relativos iniciados por `/` (sem `//`), bloqueando URLs externas nas miniaturas e no escudo | Implementada (A9) | `src/telas/segurancaDaMarca.test.tsx`, `src/marca/marca.test.tsx` |
| Consultas autenticadas de marca (`acoes/`, `historico/`) sobreviverem ao logout ou `401` por dividirem prefixo com a marca pública | Chave de cache autenticada sob prefixo `'marca-admin'`, fora de `CONSULTAS_PUBLICAS`, garantindo remoção automática ao sair e em `401` sem quebrar a marca pública | Implementada (A9) | `src/telas/segurancaDaMarca.test.tsx`; no emulador |
| **Celular desbloqueado de quem gerencia marca desfigura a identidade do clube** | Confirmação em diálogo e do aparelho (ADR-027) antes de restaurar o padrão neutro, histórico e ativos imutáveis na auditoria (RN-014) e sessões revogáveis à distância | Implementada (A10); esta ação, só por teste (o mecanismo foi conferido no emulador em outras) | `src/telas/marcaRestaurarEHistorico.test.tsx`, `src/telas/confirmacaoForteNasAcoes.test.tsx` |
| Botão diferente da regra do servidor | Função pura `acoes_gerais` e teste de paridade; o app não lê papel, cargo nem código de permissão | Implementada (A9) | `marca/tests/test_acoes_gerais.py`, `src/telas/codigo.test.js` |

### A10: proteção do aparelho no app

Elementos novos no app: a confirmação forte antes das ações sensíveis do admin e da marca, o bloqueio de captura
de tela e a limpeza do que é baixado, fotografado ou escolhido. Duas dependências nativas
(`expo-local-authentication` e `expo-screen-capture`), sem backend, site ou contrato.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Confirmação antiga valendo depois de sair ou de o aparelho ficar guardado | Janela curta só em memória, descartada ao sair, em `401`, depois de 30 s em segundo plano e quando o bloqueio do aparelho muda | Implementada (A10); conferidos no emulador a saída, o segundo plano e o fim da janela; o `401` e a mudança do bloqueio, só por teste | `src/seguranca/confirmacaoForte.test.ts`, `src/telas/confirmacaoForteSessao.test.tsx` |
| Arquivo baixado gravado ou aberto depois do fim da sessão | O download confere se a sessão é a mesma antes de gravar e de abrir | Implementada (A10) | `src/telas/anexoEmVooNoFimDaSessao.test.tsx` |
| Foto ou arquivo escolhido sobrando depois de sair da tela ou da conta | O que fica pronto depois é apagado e não é aplicado nem enviado | Implementada (A10) | `src/arquivos/selecaoNoFimDaSessao.test.ts`, `src/telas/envioEmPreparoNoFimDaSessao.test.tsx` |
| Temporários da câmera, do seletor e da redução, e a foto ainda não entregue, alcançarem a conta seguinte | Saída e `401` apagam as três pastas das bibliotecas no cache e consomem a foto pendente quando o módulo nativo a entrega (quando ela fica presa na biblioteca, o arquivo é apagado com as pastas); a abertura com sessão não toca nisso, para a foto ser recuperada por quem segue com ela; a abertura sem sessão apaga as fotos, a pendente, os avisos da bandeja e o token de push | Implementada (A10); a abertura sem sessão, só por teste; limpeza das pastas e troca de conta conferidas no emulador; o consumo da pendente, só por teste | `src/telas/limpezaDasFotosNoFimDaSessao.test.tsx`, `src/telas/aberturaSemSessao.test.tsx` |
| Temporário da câmera sobrar quando o sistema encerra o app com a câmera aberta | O arquivo fica no cache privado do app até a próxima saída ou `401` | Risco aceito pelo dono em 2026-12-22 | Rever junto com o débito D-68 |

### A10: ponta a ponta do app

Elementos novos: uma semente de desenvolvimento, fluxos do Maestro e um workflow que sobe a API, o banco e um
emulador num runner. Sem segredo do repositório, sem ambiente de produção e sem dependência nova no app.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Senha, PIN ou token do teste em log ou artefato público | Sorteados a cada execução e mascarados; banco descartado com o runner; só o relatório JUnit e, na falha, as capturas viram artefato, com retenção de 3 dias | Implementada (A10) | `.github/workflows/mobile-e2e.yml` |
| Semente rodar num banco com dados | Flag explícita, recusa com qualquer usuário, sem senha padrão, fora da imagem de produção | Implementada (A10) | `backend/tests/test_semente_e2e.py` |
| Instalador ou ação de terceiro adulterado no CI | Maestro pelo pacote da versão fixada com SHA-256 conferido; ação do emulador presa ao commit; `contents: read` | Implementada (A10); `actions/*` e `gradle/*` seguem por versão maior | `.github/workflows/mobile-e2e.yml` |
| Proteção do app afrouxada para o teste passar | Sem build de release com `http://`; o bloqueio de captura fica ligado, e o app só ganhou identificadores de elemento | Implementada (A10) | `mobile/e2e/` |
| Roteiro deixar PIN num aparelho de desenvolvimento | O PIN é posto só durante o fluxo e tirado mesmo em falha; um aparelho que já tem bloqueio não é mexido | Implementada (A10) | `mobile/e2e/rodar.sh` |

### A10: envio repetido

Elementos novos: o cabeçalho `Idempotency-Key` em 25 rotas de criação e de edição, a tabela das chaves no
`kernel` e a tarefa que apaga as vencidas (ADR-030). O caminho repetido pode ser o da rede, que reenvia
sozinha, ou o da pessoa, que não viu a resposta e tenta de novo.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Dinheiro lançado em dobro quando a resposta se perde | A mesma chave devolve a resposta original, sem criar, auditar nem avisar de novo. O site e o app mandam a chave já no primeiro envio, o que cobre também o reenvio feito pelo navegador | Implementada (A10); conferida com a conexão cortada depois de gravar, no navegador e no emulador: um registro e uma auditoria. Em aparelho físico, não | RNF-23; `tests/test_idempotencia.py`, `frontend/src/rotasComChave.test.ts`, `mobile/src/envio/rotasComChave.test.tsx` |
| Dois envios iguais ao mesmo tempo | A linha da chave é a primeira gravação da transação, com índice único por pessoa e chave: o segundo espera e recebe a resposta do primeiro, ou cria, se o primeiro foi desfeito | Implementada (A10) | `tests/test_idempotencia_corridas.py` |
| Chave trocada por uma recusa que não diz nada sobre o primeiro envio | 401, 403 e 429 respondem antes de a API olhar a chave; por isso não a soltam | Implementada (A10) | `frontend/src/api/chaveDeEnvio.test.ts` |
| Tela mostrar uma mudança que o servidor não tem | Nas rotas que mudam algo que já existe, só o último envio sem resposta guarda a chave | Implementada (A10) | `frontend/src/rotasComChave.test.ts` |
| Resposta de uma pessoa devolvida a outra | A chave vale por pessoa autenticada, e a permissão da rota é conferida antes dela. A regra que só o serviço confere não é refeita na repetição: quem a perdeu ainda recebe, por até 48 horas, a própria resposta | Implementada (A10); o que só o serviço confere, aceito na ADR-030 | `tests/test_idempotencia.py` |
| Chave reaproveitada para gravar outro conteúdo | A rota e o resumo SHA-256 dos campos e do arquivo são comparados; se algo muda, 409 sem gravar | Implementada (A10) | `tests/test_idempotencia.py`, `kernel/tests/test_idempotencia_resumo.py` |
| Link do convite guardado na tabela | A resposta dessa rota não é guardada; a repetição recebe 409 e a lista mostra o convite | Implementada (A10) | `acesso/tests/test_idempotencia_do_convite.py` |
| Dado pessoal acumulado nas respostas guardadas | Apagadas de hora em hora depois de 48 horas; o corpo não vai para log nem auditoria, e a limpeza registra só a quantidade | Implementada (A10) | `kernel/tests/test_idempotencia_limpeza.py`, `tests/test_idempotencia.py` |
| Rota nova de criação sem proteção | Um teste percorre todas as rotas `POST` e falha se uma não estiver classificada | Implementada (A10) | `tests/test_idempotencia_rotas.py` |

A chave fica só em memória: fechar o formulário ou mudar um campo depois da queda é outro envio, e os dois
podem existir.

### A10: busca nas listas

Elementos novos: o parâmetro `busca` em oito listas, os filtros de situação nos usuários, de tipo no feed e de
não lidas na caixa, e a extensão `unaccent` do PostgreSQL (RF-172).

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Descobrir pela busca um item, uma contagem ou um e-mail que a pessoa não vê | A permissão da lista é conferida antes de ler a busca, e a recusa é igual com qualquer texto. A busca só recorta o que a lista mostra: por e-mail, só em Usuários, que é do admin; o telefone não é buscado; nos lançamentos, a pessoa só é achada pelo nome; o despublicado não aparece no feed | Implementada | `backend/tests/test_busca_nas_listas.py`, `backend/acesso/tests/test_busca.py`, `backend/financeiro/tests/test_busca.py`, `backend/comunicacao/tests/test_busca.py` |
| Nome ou e-mail digitado na busca parar no log | O log de acesso do `gunicorn` grava só o caminho, sem a consulta da URL e sem a página de origem; o log do sistema também só leva o caminho; o proxy não grava log de acesso, e o PostgreSQL de produção não registra comandos | Implementada | `backend/tests/test_busca_nas_listas.py`; conferido na imagem da API, com e sem a configuração |
| Injeção de SQL ou de curinga | O texto vai como parâmetro do ORM; `%`, `_` e a barra são texto | Implementada | `backend/aprovacoes/tests/test_busca.py` |
| Busca cara, repetida para prender a API | Só com sessão; de 2 a 100 caracteres; página de até 50, menos em Usuários, que não tem página e é só do admin. Com 5 mil linhas por tabela, a busca acrescenta até 65 ms à lista, menos no feed (até 265 ms, quando acha pouco ou nada) | Aceita: o índice do feed fica proposto, para quando houver milhares de comunicados | Medição local, 2026-12-24 |

### A10: dinheiro, sessão e rede na conferência final

Correções de 2026-12-25 e 2026-12-26, achadas na leitura final do código e nas provas com o sistema no ar.
As do login estão nas ações gerais desta seção ("Bloqueio de conta por terceiro") e na do M12. Os caminhos da
API são relativos a `backend/`.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Comprovante, questionamento ou prestação trocados com a tela de quem decide aberta | A decisão leva o item que a pessoa leu; se o atual já é outro, a API responde `409`, sem efeito, e o site e o app recarregam e pedem a conferência. Na API o campo é opcional; os dois clientes o mandam | Implementada (A10); conferida no navegador e no emulador | RF-057, RF-058, RF-062, RF-080, RF-081; `financeiro/tests/test_decisao_sobre_o_que_foi_lido.py`, `frontend/src/decisaoSobreOLido.test.tsx`, `mobile/src/telas/contratoNovo.test.tsx` |
| Quem pediu o gasto validar a devolução da própria sobra, registrada por outra pessoa | Recusado na ação oferecida, no serviço e no modelo, também para o admin | Implementada (A10); conferida com o sistema no ar | RN-012, RF-078; `financeiro/tests/test_devolucao_da_propria_sobra.py` |
| Devolução validada no meio da liquidação, e a saída fechar sem contar o dinheiro que voltou | Validar a devolução trava a mesma saída que a liquidação trava | Implementada (A10) | RF-078, RF-081; `financeiro/tests/test_validar_devolucao_e_liquidar.py` |
| Dinheiro preso com quem foi desativado, ou o acerto feito e conferido pela mesma pessoa | Só com o solicitante desativado, quem liquida presta contas e devolve a sobra por ele, com registro de quem fez e em nome de quem; quem prestou não confere nem liquida | Implementada (A10); a ADR-031 está proposta, à espera do dono | RF-012, RF-076, RF-078, RF-081; `financeiro/tests/test_saida_de_solicitante_desativado.py` |
| Duas abas do site: a que ficou com a pessoa anterior gravar no nome de quem entrou depois | As abas se avisam na entrada e na saída, e cada uma confere a sessão ao voltar; o envio leva o cookie da pessoa da tela e, se outra entrou, não sai do navegador ou é recusado pela API | Implementada (A10) | `frontend/src/contaEmOutraAba.test.tsx` |
| "Voltar" do navegador mostrar a página de quem saiu | A página guardada sai escondida e é carregada de novo; o proxy manda não guardá-la | Implementada (A10); conferida no navegador, depois de sair e de trocar de conta | `frontend/src/paginaGuardada.test.ts` |
| Pedido preso sem fim, e a pessoa repetir uma escrita que já valeu | O site desiste em 60 segundos, ou 150 com arquivo; o app, em 15 para conectar e 60 parado. A escrita sem resposta diz que pode ter sido gravada; com chave de envio, a nova tentativa leva a mesma. No app, isso vale também para a conexão desfeita, a resposta cortada e o erro do proxy | Implementada (A10); no app, conferida no emulador com a rede presa e com a resposta perdida depois de gravar; no site, por teste | RNF-23; `frontend/src/prazoDosPedidos.test.tsx`, `mobile/src/api/prazoEstourado.test.tsx`, `mobile/src/api/escritaDesconhecida.test.tsx` |
| Link de senha, de convite ou de item já usado abrir de novo quando o app volta pelos recentes ou pelo ícone | A tela recriada apaga o endereço e os dados do aviso antes de alguém os ler; um link novo chega por outro caminho e continua abrindo | Implementada (A10); conferida no emulador e, com o ícone, no celular | `mobile/plugins/avisoJaAberto.test.ts` |

### A10: revisão da fase do app

Leitura dos controles da fase do aplicativo (A1 a A10), um a um, contra o código e os testes. Os caminhos do
app são relativos a `mobile/`; os da API, a `backend/`. "Conferido no emulador" é o ensaio de 2026-12-23, com
o app compilado da `dev`. Num celular com Android 14, em 2026-12-24, foram conferidos o push de cobrança, a
câmera, a galeria, a abertura de arquivos, a digital e o PIN; em 2026-12-26, a vibração do aviso e a
navegação. A letra a 200% e o leitor de tela não foram conferidos nele (seção 39).

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Token de acesso lido no aparelho | Só no armazenamento seguro e em memória; backup do Android desligado; apagado ao sair e em qualquer `401`; no servidor, só o hash | Implementada (A1, A2) | `src/sessao/armazenamento.test.ts`, `src/sessao/sessao.test.tsx`, `app.config.test.ts`; `acesso/tests/test_login_do_app.py` |
| Token em log ou URL | Só no cabeçalho; `console` barrado no lint; token na URL não autentica | Implementada (A1, A2); `logcat` do app sem token, conta ou senha no emulador | `src/telas/seguranca.test.tsx`, `src/notificacoes/seguranca.test.tsx`; `acesso/tests/test_autenticacao_por_token.py` |
| Saída sem rede, ou com a rede travada, deixar a sessão aberta | "Sair" limpa o aparelho sem esperar a rede; o token fica só como encerramento pendente, repetido na abertura e na volta da rede | Implementada (A3, A10); rede travada conferida no emulador | `src/sessao/encerramentoPendente.test.tsx`, `src/sessao/saidaSemEspera.test.tsx`, `src/telas/saidaSemEsperaNaTela.test.tsx` |
| Push continuar depois de a sessão ser encerrada | Encerrar uma ou todas as sessões, pelo usuário, pelo admin ou pelo sistema, desativa o aparelho na mesma transação | Implementada (A3, A10) | `tests/test_push_ao_encerrar_sessoes.py`, `tests/test_push_ao_encerrar_uma_sessao.py` |
| Token de push em log | O registro, aceito ou recusado, e o envio não o escrevem | Implementada (A3, A10) | `notificacoes/tests/test_log_do_registro_do_aparelho.py`, `notificacoes/tests/test_fcm.py` |
| Anexo ou foto ficar no aparelho | Só no cache privado, com nome opaco; `anexos/` e `envios/` apagados ao sair, em `401` e na abertura; os temporários das bibliotecas, ao sair, em `401` e na abertura sem sessão | Implementada (A5, A10); conferida no emulador | `src/telas/segurancaDasCobrancas.test.tsx`, `src/telas/limpezaDasFotosNoFimDaSessao.test.tsx`, `src/telas/aberturaSemSessao.test.tsx` |
| Download terminar depois do fim da sessão | O app confere se a sessão é a mesma antes de gravar e de abrir | Implementada (A10); conferida no emulador: nada abriu; que nada foi gravado, só por teste | `src/telas/anexoEmVooNoFimDaSessao.test.tsx` |
| Arquivo ir para a galeria ou abrir fora do controle da sessão | Nenhuma biblioteca de mídia; só o módulo de anexos chama o visualizador | Implementada (A10) | `src/telas/codigoDosArquivos.test.js` |
| Aparelho perdido | O usuário e o admin encerram uma ou todas as sessões, no app e no site; o pedido seguinte recebe `401`, e o app limpa tudo e volta à entrada | Implementada (A1, A9); conferida de ponta a ponta no emulador, uma e todas, pelos dois | `acesso/tests/test_encerrar_sessoes_do_aplicativo.py`, `src/telas/meusAparelhos.test.tsx`, `src/telas/aparelhosDoUsuario.test.tsx`, `frontend/src/aparelhos.test.tsx` |
| Dados de outras pessoas vistos pelo admin | Só em memória, com `no-store`; a consulta de perfil avisa antes e é auditada por seção; a API recusa quem não é admin (nos convites, quem não tem a permissão) | Implementada (A9) | `src/telas/segurancaDeUsuariosEConvites.test.tsx`, `src/telas/segurancaDePermissoes.test.tsx`, `src/telas/perfilDeOutroUsuario.test.tsx`; `relatorios/tests/test_parte1_perfil.py`, `acesso/tests/test_usuarios_admin.py`, `acesso/tests/test_convites.py` |
| Troca do destino dos recebimentos com o celular desbloqueado | Cadastrar, editar e reativar uma chave Pix e trocar a padrão pedem o diálogo e a confirmação do aparelho. Escolher outra chave já cadastrada numa cobrança ou recorrência não pede: fica na auditoria | Implementada (A10); cadastro e reativação conferidos no emulador com PIN; a edição, só por teste | `src/telas/confirmacaoForteNasAcoes.test.tsx`, `src/telas/chavesPix.test.tsx`; `financeiro/tests/test_auditoria_do_destino_da_cobranca.py`, `financeiro/tests/test_auditoria_da_recorrencia.py` |
| Diálogo aberto agir depois do fim da sessão | O toque no diálogo confere se a sessão é a mesma; se não for, nada pede nem envia | Implementada (A10) | `src/telas/confirmacaoAbertaNoFimDaSessao.test.tsx` |
| Valor errado, envio repetido ou envio tardio | O ponto decimal não multiplica o valor; a API recusa texto com mais de duas casas; sem rede, a escrita falha na hora; o toque duplo envia uma vez; a nova tentativa com o mesmo conteúdo repete a chave de envio ("A10: envio repetido") | Implementada (A10); valor, toque duplo e queda da rede entre a cotação e o pedido conferidos no emulador | `src/formatos/dinheiroComPonto.test.ts`, `src/telas/escritaDepoisDeDesistir.test.tsx`, `src/telas/toqueDuploNosEnvios.test.tsx`, `src/telas/toqueDuploNosRegistros.test.tsx`, `src/telas/toqueDuploNasEdicoes.test.tsx`, `src/envio/useChaveDeEnvio.test.ts`, `src/telas/envioSemResposta.test.tsx`; `kernel/tests/test_dinheiro_digitado.py` |
| Link aberto por outro app ou por engano | O app só recebe o próprio esquema; sem sessão, vai à entrada; o segredo de um link não aparece na tela, em pedido, no console nem no armazenamento; endereço sem tela leva ao início, e o mapa de rotas está desligado | Implementada (A10); o link do site, desde o RF-203, só vale no endereço do build | `src/telas/linkDepoisDoPush.test.tsx`, `src/telas/rotasAutomaticas.test.tsx` |
| Push da conta anterior reaberto na conta seguinte | A API nega o item de outra pessoa, e nada é mostrado | Corrigida em 2026-12-26 para a volta pelos recentes. O segundo push tocado durante a abertura foi corrigido em 2026-12-28, sem prova em aparelho (D-70) | `plugins/avisoJaAberto.test.ts`, `plugins/ultimoAvisoTocado.test.ts`; prova no emulador |

Fora da fase: build de release assinado e App Links (A11), HTTPS (M12), iOS e verificação em duas etapas.

### A10: riscos aceitos da fase do app

O dono reviu os riscos aceitos em 2026-12-22. Os que já têm linha acima levam ali a data da revisão; os que
faltavam estão aqui. "Por delegação" é a decisão tomada em nome do dono, que a revê no fechamento do marco.

| Risco | Por que fica | Decisão | Rever quando |
| --- | --- | --- | --- |
| Encerrar a sessão de outra pessoa quem souber o ID de instalação dela | O ID é aleatório, fica no armazenamento seguro e não sai em nenhuma resposta (`acesso/tests/test_encerrar_sessoes_do_aplicativo.py`); o efeito é só encerrar | Aceito pelo dono em 2026-12-22; gatilho por delegação em 2026-12-23 | O ID passar a sair em alguma resposta |
| Digital acrescentada ao aparelho sem mudar o nível do bloqueio | Só a mudança de nível descarta a janela da confirmação (`src/seguranca/confirmacaoForte.test.ts`); quem cadastra uma digital já sabe o PIN | Aceito pelo dono em 2026-12-22 | Exigir vínculo com uma chave do hardware |
| Aparelho encerrado à distância e sem rede | O que está em memória segue visível até o próximo pedido; reaberto sem rede, o app não mostra dado (conferido no emulador) | Aceito pelo dono em 2026-12-22 | Sem gatilho: o corte vale no pedido seguinte |
| Avisos da conta anterior depois de uma abertura com o token ilegível e sem rede | A falha ao apagar o token de push não é repetida; o próximo login no aparelho desativa o registro antigo, e o aviso não traz valor nem nome | Aceito por delegação em 2026-12-23 | Mudança na abertura sem sessão |
| Token que sobra quando o armazenamento seguro falha ao apagá-lo | Com o encerramento confirmado, a sessão já acabou na API, e a abertura seguinte recebe `401` | Aceito por delegação em 2026-12-23 | Mudança no armazenamento da sessão |
| Encerramento pendente perdido quando a leitura dele falha | Se o app também foi fechado no meio da saída, a conta reabre com a sessão; exige duas falhas juntas, e a sessão pode ser encerrada à distância | Aceito por delegação em 2026-12-23 | Mudança no armazenamento da sessão |
| Registro do push sem resposta segurar os seguintes da mesma sessão | O pedido agora tem prazo (15 s para conectar, 60 s parado): ele termina, a fila segue, e a volta ao primeiro plano tenta de novo. Enquanto isso, a caixa continua completa | Revisto em 2026-12-26: reduzido à espera do prazo | Mudança no prazo dos pedidos ou na fila do registro |
| Conta que entrou ficar sem push quando o login não apaga o pendente da anterior | Exige falha do armazenamento seguro. Com prazo nos pedidos, a repetição do encerramento sempre termina, e o registro é refeito depois dela e na volta ao primeiro plano | Aceito por delegação em 2026-12-23; revisto em 2026-12-26 e mantido | Mudança no apagamento do pendente |

Os cinco últimos foram vistos por leitura do código e não têm teste do caso.

### M12: infraestrutura de produção (código)

Elementos novos: os modelos e roteiros de `infra/`, o `compose.prod.yaml`, o workflow `deploy` e os cabeçalhos
e limites do proxy. "No código" quer dizer escrito e conferido por teste ou leitura; a prova no servidor fica
para o fechamento do M12.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Publicação por quem não deve | Só uma tag `vX.Y.Z` num commit da `main` publica, com duas aprovações no ambiente protegido, cujas travas o fluxo confere antes de começar; o disparo manual só volta a uma versão que já esteve no servidor; credencial temporária (OIDC), sem chave guardada, aceita só da `main` e das tags `v*`; o servidor só aceita um commit da `main` | No código (M12) | `tests/test_infraestrutura.py`, `tests/test_roteiros_da_publicacao.py`, `.github/workflows/deploy.yml` |
| Imagem trocada no registro depois de aprovada | Todas as imagens, inclusive PostgreSQL e Redis, são fixadas pelo resumo (`sha256`), e não pela etiqueta | No código (M12) | `tests/test_infraestrutura.py` |
| Porta de administração ou do banco aberta à internet | Só 80 e 443; administração por sessão da nuvem, sem SSH; banco, Redis e API sem porta publicada | No código (M12) | `tests/test_infraestrutura.py` |
| Contêiner invadido obter a credencial do servidor | Metadados só com sessão e um salto, que o contêiner não alcança | No código (M12) | `tests/test_infraestrutura.py` |
| Segredo em arquivo, argumento ou log | Cifrado no serviço de parâmetros; os roteiros não o mostram; o repositório não traz conta, IP nem e-mail | No código (M12) | `infra/segredos.sh`; `tests/test_infraestrutura.py` |
| Corpo enorme ou envio lento numa rota aberta derrubar a API | O proxy recusa mais de 6 MB em `/api`. Nas rotas de `acesso/`, onde ficam todas as escritas abertas, recusa mais de 64 KB e só chama a API com o corpo inteiro; nas outras, o formulário comum também espera no proxy, e a API atende oito pedidos ao mesmo tempo. Resta o envio de anexo por quem já entrou, com prazo de 2 minutos | No código (M12) | `frontend/Caddyfile`, `backend/gunicorn.conf.py`, `infra/testes/corpo.sh`, `backend/tests/test_infraestrutura.py` |
| Script de fora ou site dentro de outro | CSP sem script embutido e com `frame-ancestors 'none'`; só o botão do Google é liberado | No código (M12) | `frontend/src/politicaDeConteudo.test.ts` |
| Navegador cair em HTTP | HSTS de 30 dias, só sobre HTTPS e sem subdomínios, porque o domínio de cima não é do projeto | No código (M12) | `frontend/src/politicaDeConteudo.test.ts` |
| Dado pessoal no log do PostgreSQL | O banco não escreve o detalhe nem o comando do erro | No código (M12) | `tests/test_infraestrutura.py` |
| Cópia parar de ser feita sem ninguém notar | Aviso por e-mail quando falha; a publicação termina em erro se a última passou de 48 horas | No código (M12) | `tests/test_infraestrutura.py`, `infra/servidor/publicar.sh` |
| Cópia vazada ou apagada com o servidor | Disco e cópias cifrados; depósito privado, com versões, mantido quando a pilha sai | No código (M12) | `tests/test_infraestrutura.py` |
| Roteiro rodado na conta errada | A conta esperada fica no arquivo do perfil, e o roteiro para se for outra | No código (M12) | `infra/comum.sh` |
| Conta do admin bloqueada de fora, com cinco senhas erradas a cada 15 minutos | O bloqueio vale só para o lugar de onde vieram os erros, com teto por conta | No código (ADR-032); o dono revê | `acesso/tests/test_bloqueio_por_lugar.py` |
| Senhas erradas enviadas ao mesmo tempo passarem do limite | A tentativa conta antes de a senha ser conferida, numa operação só do Redis; o acerto zera o lugar e não conta no teto da conta | No código (ADR-032) | `acesso/tests/test_senhas_simultaneas.py` |

### v1.2.0: cadastro, avisos e release do app

Elementos mudados: o telefone opcional, o aviso do cadastro e o do comprovante; a página pública `/privacidade`;
e o comando que cria a chave e monta a release do app. Nenhuma permissão nova, na API ou nas telas.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Telefone apagado por engano, com texto só de separadores ou sem o perfil carregado | Só o vazio apaga: `--` e `null` são recusados na API; no app, sem o número carregado, salvar em branco fica desabilitado | No código (`v1.2.0`) | `acesso/tests/test_telefone_opcional.py`; `mobile/src/telas/telefoneOpcional.test.tsx` |
| Número do telefone na auditoria ao apagar | `TELEFONE_ALTERADO` sem o número; repetir não registra de novo | No código (`v1.2.0`) | `acesso/tests/test_telefone_opcional.py` |
| CPF, agência e conta à vista no comprovante | Aviso antes de escolher o arquivo. O sistema não cobre nem confere, e a tarja de um PDF editado pode ser retirada | No código (`v1.2.0`), só como orientação | `frontend/src/avisoDoComprovante.test.tsx`; `mobile/src/telas/avisoDoComprovante.test.tsx` |
| Aviso que promete o que o sistema não faz | O texto novo não promete anonimização e diz quem vê as cobranças, as dívidas e os comprovantes | No código (`v1.2.0`) | `frontend/src/avisoDePrivacidade.test.tsx`; `mobile/src/acesso/textos.test.ts` |
| Página pública expondo dado do clube | Só o texto fixo do aviso e o nome do clube, que a marca já entrega sem sessão | Em implementação (`v1.2.0`) | `frontend/src/paginaDePrivacidade.test.tsx` |
| App de release falando sem TLS, com permissão a mais ou com a chave pública de depuração | O comando recusa endereço sem `https://` e só entrega o arquivo depois de conferir manifesto, permissões, endereço e assinatura; sem a chave, a release sai sem assinatura | No código (ADR-029, proposta); conferido com chave descartável, sem abrir o app num aparelho | `mobile/scripts/release/manifesto.test.js`, `mobile/scripts/release/assinatura.test.js`, `mobile/plugins/assinaturaDeRelease.test.ts` |
| Chave ou senha da release no repositório ou no log | A chave e a configuração ficam fora do repositório; a senha é pedida sem ser mostrada | No código (ADR-029, proposta) | `mobile/scripts/release/chave.test.js`, `mobile/scripts/release/senha.test.js` |

### v1.3.0: estilos do clube, regras do financeiro e correção de conta

Elementos novos: os estilos do clube e as rotas deles; o nome de quem fez no histórico da marca; o aviso ao devedor
na isenção e no cancelamento; o estorno só por outra pessoa; a correção do nome; a troca do e-mail, com link, duas
rotas abertas, comando do servidor e tarefa de hora em hora; e o roteiro que recomeça o sistema sem os lançamentos do
teste. Nenhuma permissão nova.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Outro administrador tomar a conta de alguém pela troca do e-mail | Pedir não muda nada. Só conclui quem tem o link enviado ao endereço novo **e** a senha da conta; a regra não olha o papel de ninguém, e tirar antes o papel de admin da pessoa não abre atalho | No código (`v1.3.0`) | RN-041; `acesso/tests/test_troca_de_email.py` |
| Administrador pôr o próprio endereço e convencer a pessoa a digitar a senha | A tela mostra o endereço novo antes do campo da senha, e o endereço antigo é avisado do pedido e da conclusão. **Reduz, não elimina** | No código (`v1.3.0`) | `acesso/tests/test_troca_de_email.py`; `frontend/src/confirmarEmail.test.tsx` |
| Adivinhar a senha com o link na mão | A mesma contagem do login (ADR-032), 3 pedidos por hora em cada conta e limite por IP; link inválido não gasta tentativa | No código (`v1.3.0`) | `acesso/tests/test_troca_de_email.py` |
| Acesso antigo continuar valendo depois da troca | Terminam todas as sessões, do site e do app; o vínculo com o Google e os links de senha enviados antes deixam de valer. A sessão só nasce com a conta travada e conferida de novo | No código (`v1.3.0`) | RF-183; `acesso/tests/test_troca_de_email.py`, `acesso/tests/test_corridas_da_troca_de_email.py` |
| Dono da conta não saber da troca | Aviso ao endereço antigo no pedido e na conclusão; o da conclusão é reposto de hora em hora, por até 24 horas, e o endereço é apagado em seguida. O do pedido não é reposto se o envio falhar | No código (`v1.3.0`), com esse limite | `acesso/tests/test_troca_de_email.py` |
| Descobrir contas pelas rotas abertas da troca | Link vencido, usado, cancelado, inexistente ou de conta desativada: a mesma resposta | No código (`v1.3.0`) | `acesso/tests/test_troca_de_email.py` |
| Link usado duas vezes, ou contra uma desativação, um pedido novo ou um cadastro | A conta é travada antes da troca, e o índice único decide quem fica com o endereço | No código (`v1.3.0`) | `acesso/tests/test_corridas_da_troca_de_email.py` |
| Nome, endereço ou token na auditoria, no log ou na fila | As tarefas e a auditoria levam só IDs; do erro de envio fica só o tipo (nos demais e-mails do sistema, com o RF-195). O endereço novo sai do banco quando o pedido termina | No código (`v1.3.0`) | RNF-26; `acesso/tests/test_troca_de_email.py`, `acesso/tests/test_correcao_do_nome.py`, `kernel/tests/test_correio.py` |
| Trocar o nome de alguém para confundir os outros | Só o admin corrige; a pessoa é avisada por e-mail, a auditoria registra, e o nome de usuário não muda | No código (`v1.3.0`) | RF-181; `acesso/tests/test_correcao_do_nome.py` |
| Nome antigo continuar nos avisos da caixa | O aviso que cita o nome corrigido perde o texto. O nome cortado no limite de tamanho do aviso pode deixar um pedaço, e o aviso sobre um homônimo também perde o texto | No código (`v1.3.0`), com esses limites | RN-042; `notificacoes/tests/test_texto_retirado.py` |
| Quem opera o servidor trocar o e-mail de qualquer conta | O acesso ao servidor já é a raiz de confiança. O comando pede o endereço na tela, duas vezes, audita e avisa o endereço antigo | No código (`v1.3.0`); o risco espera o aceite do dono | `acesso/tests/test_comando_trocar_email.py` |
| Estorno por quem pediu o gasto ou registrou a entrada | Recusado no domínio e no serviço (`SOLICITANTE_NAO_ESTORNA`, `REGISTRADOR_NAO_ESTORNA`), também para o admin; `acoes` usa a mesma função, e o botão não aparece. Na devolução da sobra, a recusa vale para quem a registrou e para quem pediu o gasto | No código (`v1.3.0`) | RN-012, RF-083; `financeiro/tests/test_estorno_por_outra_pessoa.py` |
| Cobrança encerrada sem a pessoa saber | Um aviso só ao devedor, na mesma transação, que também diz se o questionamento dele foi encerrado. No celular, o texto neutro da área | No código (`v1.3.0`) | RF-063, RF-065, RN-030; `financeiro/tests/test_aviso_de_isencao_e_cancelamento.py`, `tests/test_push_da_isencao_e_do_cancelamento.py` |
| Anonimizar por engano, por outra pessoa ou para esconder uma dívida | Só o admin, com a própria senha e o nome de usuário da conta digitado; só conta desativada e sem nada em andamento, nunca a de quem pede; a auditoria guarda quem fez e a data do pedido | No código | RF-180, RN-039; `acesso/tests/test_anonimizacao.py` |
| Dado da pessoa ficar em alguma tabela, no log ou na fila depois da anonimização | A prova procura no banco inteiro, tabela por tabela. Fica o que alguém escreveu ou anexou, e a tela diz isso antes | No código, com esse limite | RNF-26; `tests/test_privacidade_sem_vazamento.py` |
| Uma cópia restaurada trazer a pessoa de volta | O roteiro junta as listas do banco e de todas as cópias, só com IDs e datas, e refaz antes da troca; erro na lista para tudo. **Limite:** a cópia baixada à mão e os bancos `antes_…` guardam os dados até serem apagados | No código, com esse limite | RF-184; `tests/test_roteiro_da_restauracao.py`, `infra/testes/restauracao.sh` |
| Nome de estilo lido sem entrar no sistema | A leitura pública da marca traz o nome, o fundo e as cores dos estilos ativos, e mais nada; o site e o app pedem para não usar nome de pessoa. O nome sai como texto em JSON, e o site o mostra como texto | No código (`v1.3.0`) | `marca/tests/test_estilos_rotas.py`; `frontend/src/estilosDoClube.test.tsx`; `mobile/src/telas/estilosDoClube.test.tsx` |
| Estilo alterado por quem não gerencia a marca | `marca.gerenciar` conferida na rota e no serviço, também na lista e na prévia; auditoria na mesma transação. No app, desativar pede a confirmação do aparelho | No código (`v1.3.0`) | `marca/tests/test_estilos_servicos.py`, `marca/tests/test_estilos_rotas.py`; `mobile/src/telas/confirmacaoForteNasAcoes.test.tsx` |
| Três estilos ativos, ou dois com o mesmo nome, por pedidos simultâneos | A escrita trava o registro único da marca; a vaga e o nome têm índice único no banco | No código (`v1.3.0`) | RN-043, RN-044; `marca/tests/test_estilos_concorrencia.py` |
| Estilo que deixa o texto ilegível ou confunde uma situação | A cor é ajustada até o contraste AA, e as cores de situação são as do fundo; a cor parecida com uma situação gera aviso | No código (`v1.3.0`) | RNF-28; `marca/tests/test_estilos_dominio.py` |
| Leitura pública da marca usada para esgotar a API | O cálculo dos estilos fica memorizado, por fundo e cores | No código (`v1.3.0`) | RNF-30; `marca/tests/test_estilos_rotas.py` |
| Nome de quem mudou a marca visto por quem não deve | O histórico só abre para quem gerencia a marca e traz só o ID e o nome, sem contato nem situação da conta | No código (`v1.3.0`) | RF-193; `marca/tests/test_rotas_e_seguranca.py`, `permissoes/tests/test_nomes_de.py` |
| Recomeçar o sistema no lugar errado ou perder o que devia ficar | O padrão é ensaio; só `--valer` grava. O banco anterior fica guardado até ser apagado à mão, e a auditoria registra o recomeço | No código (`v1.3.0`); falta repetir a prova em contêineres com a tabela da troca de e-mail | `tests/test_recomeco.py`, `infra/testes/recomecar.sh` |

### E-mails com a marca do clube (RF-195)

Elementos novos: a versão em HTML de todo e-mail, o escudo embutido e os destaques gravados na notificação. Nenhuma
rota, permissão ou dado pessoal novo: o HTML diz o mesmo que o texto puro.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| HTML ou script escrito por uma pessoa e mostrado no e-mail | Todo texto passa pelo escape automático do template; nenhum trecho é marcado como seguro | No código | `kernel/tests/test_correio.py` |
| Botão que leva a outro site | O HTML só é montado com link do próprio site (`SITE_URL`); com outro, sai só o texto puro | No código | `kernel/tests/test_correio.py` |
| Rastrear quem abriu, ou carregar conteúdo de fora | Nenhum endereço externo no HTML: o escudo vai embutido na mensagem | No código | `kernel/tests/test_correio.py` |
| Token em mais lugares | Só nos e-mails de confirmação, de senha e de troca de e-mail, que já o levam: no botão e no endereço escrito abaixo dele | No código | `acesso/tests/test_emails_de_conta.py`, `notificacoes/tests/test_email_em_html.py` |
| Marca com erro impedindo o e-mail de senha ou de aviso | Visual neutro se a leitura da marca falha; HTML sem a imagem se o escudo falha, inclusive na hora de enviar; só texto puro se o HTML falha; o log leva só o tipo do erro | No código | `kernel/tests/test_correio.py`, `marca/tests/test_marca_para_email.py` |
| Endereço da pessoa no log quando o servidor de e-mail recusa o envio | A falha sobe só com o tipo do erro, sem o erro original no rastro. Um só arquivo envia e-mail, conferido por teste | No código | `kernel/tests/test_correio.py`, `acesso/tests/test_emails_de_conta.py`, `notificacoes/tests/test_falha_do_email_no_log.py`, `tests/test_envio_de_email_num_lugar_so.py` |
| Aviso de segurança da conta usado para ensinar a tocar em links | O aviso de nome alterado e os dois ao endereço antigo da troca saem sem botão nem link | No código | `acesso/tests/test_emails_de_conta.py` |
| Destaque que sobra depois de o texto ser retirado (RN-042) | Os destaques são apagados junto com o texto | No código | `notificacoes/tests/test_texto_retirado.py` |
| Valor errado em destaque | O valor vem de quem criou o aviso, e não de uma busca no texto, que pode citar outro valor | No código | `financeiro/tests/test_destaques_dos_avisos.py` |

### Versões do aplicativo (RF-196 a RF-203)

Elementos novos: o módulo `aplicativo`, com seis rotas; a leitura de um arquivo de até 60 MB; o volume dos APKs e a
entrega deles pelo proxy; a impressão digital da chave no ambiente; e o aviso no app. Nenhuma permissão nova, na API
ou no Android, e nenhum dado pessoal novo: não há registro de quem baixou.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Quem tomou a conta do admin publicar um aplicativo falso | Só entra o que a chave do clube assinou, e ela não está no servidor nem no repositório. A recusa pela assinatura gera um alerta no log, só com o código. **Resta** retirar a versão atual ou escrever novidades enganosas: são texto puro, e tudo fica na auditoria | No código | RN-048, RN-052; `aplicativo/tests/test_assinatura.py`, `aplicativo/tests/test_publicacao.py` |
| Arquivo assinado, com conteúdo mudado ou acrescentado depois | O resumo cobre o arquivo inteiro. Do que a assinatura não cobre, só passam blocos de tipo conhecido, sem repetição, e o enchimento tem de ser zero. Um só assinante, um só certificado, um só algoritmo; a v3, que o Android lê antes, não pode ser de outra chave | No código | `aplicativo/tests/test_assinatura.py` |
| Arquivo que o servidor lê de um jeito e o Android de outro | Nome repetido no ZIP, entrada que diverge do diretório, código por referência ou de 64 bits: tudo recusado | No código | `aplicativo/tests/test_leitura_do_apk.py` |
| Trocar a impressão esperada | Vem de variável de ambiente; não há rota nem tela que a mude. Ela é pública, e o `assetlinks.json` a mostra. Quem controla a conta da AWS controla tudo, como antes | No código | RN-051; `aplicativo/tests/test_rotas.py`, `tests/test_infraestrutura_do_aplicativo.py` |
| Outro app se declarar o do clube | O `assetlinks.json` sai da mesma impressão que confere o APK, e só pela rota exata do proxy; sem ela, `404`, e os links seguem no navegador | No código | RF-203; `aplicativo/tests/test_links_do_app.py`, `infra/testes/aplicativo.sh` |
| Voltar a uma versão antiga com falha | O código é maior que o de todas, também das retiradas e com dois envios juntos; o próprio Android recusa voltar | No código | RN-049; `aplicativo/tests/test_corridas.py` |
| Arquivo feito para esgotar a memória ou o disco | Teto no proxy e na API; assinatura antes de descompactar; tetos na descompactação. O arquivo recusado não fica no disco. **Resta** quem entrou, admin ou não, ocupar uma thread da API por até 2 minutos com um envio lento, como já podia com um anexo | No código | RNF-33; `aplicativo/tests/test_leitura_do_apk.py`, `infra/testes/aplicativo.sh` |
| Baixar sem entrar | A API confere a sessão, e o caminho do arquivo não abre por fora nem sai na resposta. Um diretor pode repassar o arquivo, que não traz dado de ninguém | No código | `aplicativo/tests/test_rotas.py`, `infra/testes/aplicativo.sh` |
| Downloads lentos parando o sistema | Quem entrega é o proxy; a API só atende a conferência de cada um | No código | RNF-32; `infra/testes/aplicativo.sh` |
| Aviso do app levando a outro site | O app só abre o endereço do build, e nada da resposta decide para onde ele vai | No código | `mobile/src/versao/aviso.test.tsx` |
| Servidor invadido trocar o APK guardado | O volume é só leitura para o proxy, e o Android recusa atualizar com outra assinatura. Quem instala pela primeira vez **não** tem essa proteção | No código, com esse limite | `tests/test_infraestrutura_do_aplicativo.py` |

### v1.5.0: cadastro pendente e relatório na tela (RF-205 a RF-207)

Elementos novos: duas rotas do admin sobre quem ainda não verificou o e-mail e uma rota de leitura em `relatorios`.
Nenhum dado pessoal novo, nenhuma permissão nova e nenhuma tabela nova.

| Ameaça | Mitigação | Status | Registro |
| --- | --- | --- | --- |
| Excluir uma conta de verdade pela rota do cadastro pendente | A situação é conferida com a linha travada; ativa, desativada ou anonimizada é recusada, e `Usuario.delete` continua recusando | No código | RN-004, RN-056; `acesso/tests/test_cadastro_pendente.py` |
| Excluir enquanto a pessoa verifica o e-mail | A mesma trava de linha: quem chega depois encontra a situação nova, ou nenhuma linha, e é recusado | No código | RN-056; `acesso/tests/test_cadastro_pendente.py` |
| Usar o reenvio para encher a caixa de alguém | O limite é o mesmo do reenvio público, somado, e há outro por quem pede | No código | RN-057; `acesso/tests/test_cadastro_pendente.py` |
| Admin ativar uma conta com um e-mail que ninguém provou | Não há rota para isso: quem controla o e-mail redefine a senha | Fora de propósito | RN-041 |
| Apagar o rastro de quem se cadastrou | A exclusão entra na auditoria com quem fez, no usuário e no convite, sem nome nem e-mail | No código | RN-056; `acesso/tests/test_cadastro_pendente.py` |
| Ver na tela um relatório que a pessoa não poderia pedir | A mesma função decide o pedido e a tela, e `403` vem antes de validar os parâmetros | No código | RN-022; `relatorios/tests/test_em_tela.py` |
| Prender a API com relatórios pesados | Até 12 meses, só leitura e 100 linhas por tabela em cada resposta. **Resta** quem lê a gestão repetir o pedido, como já pode fazer em Lançamentos | No código | RN-058, RNF-37; `relatorios/tests/test_em_tela.py` |
| Relatório do clube guardado no aparelho | Só em memória, sem cache no disco, e limpo ao sair e em `401` (ADR-025) | No código | ADR-025; `mobile/src/sessao/sessao.test.tsx` (a memória sai com a sessão) |

## 2. Avaliação de LGPD

| Campo | Valor |
| --- | --- |
| Atualizado em | 2026-12-27 |
| Decisão | Esta seção; a correção de nome e e-mail entrou na `v1.3.0`, e a anonimização a pedido, depois dela |
| Escopo | Etapa 1: diretores de um clube |

> Isto é uma avaliação técnica, não um parecer jurídico. Antes de o sistema ir para
> produção com dados reais, vale o dono conferir os pontos marcados como "a confirmar" com alguém que entenda de
> proteção de dados.

### Quem é quem

| Papel na LGPD | Quem |
| --- | --- |
| Controlador | O clube que usa o sistema (hoje, o time do dono) |
| Titulares | Os diretores cadastrados |
| Operador | Quem hospeda e mantém o sistema para o clube (hoje, o próprio dono) |
| Suboperadores | O Google: valida o login com o Google (M2) e entrega o push no celular pelo FCM (A3), recebendo o token de push, o título e o texto fixos do tipo e o ID da notificação. O provedor de e-mail, quando escolhido (M12) |

### Dados pessoais tratados

| Dado | Para quê | Marco |
| --- | --- | --- |
| Nome, nome de usuário | Identificar o diretor nas decisões e nos registros | M2 |
| E-mail | Login, verificação, recuperação de senha e notificações. O e-mail da notificação leva o texto do aviso, que pode ter nome, valor e descrição da cobrança, por decisão do dono de 2026-12-26, com o risco aceito | M2 |
| Endereço novo e endereço antigo durante a troca do e-mail | Enviar o link ao novo e avisar o antigo. O novo sai do banco quando o pedido termina; o antigo, depois do aviso ou em até 24 horas | `v1.3.0` |
| Telefone | Opcional (`v1.2.0`): contato do administrador com o diretor. Nas telas, só a própria pessoa e o administrador o veem; quem informou pode apagar | M2 |
| Hash da senha, identificador do Google | Autenticação | M2 |
| Registros de auditoria (quem fez o quê) | Rastreabilidade das decisões do clube | M2 em diante |
| Cobranças, pagamentos e comprovantes do diretor | Controle financeiro do clube. Quem tem cargo e o administrador veem as cobranças e as dívidas de todos, com questionamentos e justificativas; o comprovante de uma cobrança, só o devedor, quem valida pagamentos e o administrador; no app, a lista de pessoas para escolha por finalidade expõe só `id` e `nome`, sem dados de contato, e a foto/arquivo de comprovante fica só no cache privado temporário até o envio ou encerramento | M6, M7, A5 |
| Entradas sem devedor, recorrências e suspensões | Controle financeiro do clube; no app, a lista de pessoas para suspensão expõe só `id` e `nome` a quem pode suspender, o filtro "Pessoa" usa só os nomes da lista já carregada e os rótulos próprios do app não usam "diretor"; o comprovante de entrada fica só no cache privado temporário | M6, M7, A5 |
| Saídas, prestações de contas, devoluções, estornos e lançamentos | Controle financeiro do clube; no app, só para quem já lê a gestão no site: nomes de solicitante, de quem registrou e das contrapartes, motivos e justificativas aparecem como a API devolve, sem dado de contato; a lista de aprovadores elegíveis do pedido de gasto expõe só `id` e `nome`, sem o próprio usuário; os comprovantes e a cotação ficam só no cache privado temporário | M7, M10, A6 |
| Eventos, presenças e orçamento do evento | Organização dos eventos do clube; no app, só para quem já lê a gestão no site: nomes do proponente, de quem decidiu e das presenças como a API devolve, sem dado de contato; a lista de aprovadores elegíveis do evento expõe só `id` e `nome`, sem o próprio usuário; a cotação do orçamento fica só no cache privado temporário | M8, A7 |
| Comunicados, reações, comentários e documentos (texto livre e arquivos) | Comunicação entre os diretores e acervo do clube; tudo visível a todos os diretores com cargo, com aviso de dado pessoal na tela de envio de documento e de ata; nada é apagado; no app, o arquivo aberto fica só no cache privado temporário e o escolhido para enviar é apagado depois do envio; o texto e os nomes de comunicados e comentários ficam só em memória | M9; app no A7 |
| Painel e perfil próprio no app (números do clube, cadastro, permissões, pagamentos e eventos) | Os mesmos dados que o site já mostra a cada pessoa; no app ficam só em memória, sem dado novo no aparelho | A8 |
| Painel do admin no app: nome, e-mail, telefone, cargo, pagamentos, eventos, modelo do aparelho e histórico de outros usuários, e histórico dos convites | Administrar usuários, convites e aparelhos, como já no site; só para o admin (convites também para quem tem a permissão); no app ficam só em memória, sem dado novo coletado nem gravado no aparelho | A9 |
| Cargo, setores, permissões efetivas com as origens e concessões de outros usuários, no app | Administrar o acesso, como já no site; só para o admin, só em memória, sem dado novo coletado nem gravado no aparelho | A9 |
| Chaves Pix do clube no app (chave, nome do recebedor e cidade, mostrados por inteiro; CPF com o aviso do site) | Receber pagamentos, como já no site; só o admin cadastra e edita; no app ficam só em memória, sem dado novo coletado nem gravado no aparelho | A9 |
| Personalização da marca no app (identidade institucional, ativos PNG/WebP, justificativa e histórico da marca) | Configurar a identidade visual do clube, como já no site; nenhum dado pessoal novo é coletado; o histórico, só para quem gerencia a marca, traz a ação, a justificativa, o horário e, desde a `v1.3.0`, o nome de quem fez, sem e-mail; cópias temporárias de envio ficam só em `cache/envios/` até o fim do envio | A9 |
| Modelo e plataforma do aparelho, ID de instalação, datas de uso e de encerramento das sessões do aplicativo | Mostrar "meus aparelhos" e encerrar o acesso de um aparelho perdido; prazo sem uso. Visto só pelo próprio usuário e pelo admin; sem IP, localização nem identificador de hardware; ficam com o histórico da conta, e a anonimização a pedido tira o modelo e o ID de instalação (D-28) | A1 |
| Token de push, plataforma, datas e motivo da desativação do aparelho de push; situação e motivo de cada envio de push; a preferência de push | Entregar o aviso no celular certo e provar que ele foi tentado. O token fica só enquanto o aparelho está ativo e é apagado ao desativar; ninguém o vê na tela. O Google recebe o token e um texto fixo, sem dado pessoal | A3 |
| Resposta guardada com a chave de envio (o que a API devolveu na criação, que pode trazer nome, valor e texto livre), ID de quem enviou, rota e resumo do conteúdo | Reconhecer um envio repetido e não criar outro registro. Fica até 48 horas e é apagada de hora em hora; só volta para a própria pessoa, não vai para log nem auditoria, e o link do convite nunca é guardado | A10 |

O sistema não trata dado sensível (saúde, biometria, religião). A confirmação do aparelho nas ações sensíveis
é feita pelo Android: o app recebe só o resultado, e nenhuma digital, rosto ou PIN passa por ele (ADR-027).

O sistema não coleta CPF cadastral de usuários (RN-003); a única exceção é a chave Pix do clube tipo CPF
cadastrada pelo admin, com aviso específico na tela.

### Base legal (a confirmar)

| Tratamento | Base provável |
| --- | --- |
| Cadastro, login e contato | Execução do vínculo do diretor com o clube, ou legítimo interesse do clube |
| Registros financeiros e auditoria | Legítimo interesse do clube na prestação de contas; obrigação estatutária, se o clube tiver estatuto |
| Notificações por e-mail | As mesmas: fazem parte da função de diretor, e não de publicidade |

O sistema não pede consentimento porque nenhuma dessas bases depende dele. Se o clube passar a usar os dados para
outro fim (divulgação, por exemplo), isso muda.

### O que o sistema faz

| Princípio ou direito | Como é atendido | Marco |
| --- | --- | --- |
| Necessidade | Só os dados da tabela acima; sem CPF, endereço ou data de nascimento | M2 |
| Transparência | Aviso de privacidade no cadastro e aviso ao anexar comprovante (textos abaixo); página pública `/privacidade`, a que o app também leva (RF-204) | M2, `v1.2.0` |
| Segurança | Senha em Argon2, sessão protegida, acesso negado por padrão, auditoria, logs sem dado pessoal | M2 |
| Acesso aos próprios dados | Perfil do usuário (atendido no M9) | M9 |
| Correção | O usuário corrige ou apaga o próprio telefone pelo perfil. O administrador corrige o nome, com aviso à pessoa, e pede a troca do e-mail, que ela conclui com um link e a senha (`v1.3.0`). **O nome de usuário não é corrigido:** não há tela, rota nem comando | M9 e `v1.3.0`, em parte |
| Eliminação | Em parte: anonimização a pedido da conta desativada (RF-180). Ver a tensão abaixo | No código |
| Portabilidade | "Meus dados": os dados do perfil, as cobranças com os pagamentos e os eventos, em CSV, só da própria pessoa (atendido no M10) | M10 |
| Resposta a incidente | Procedimento de comunicação | M12 |

### Tensão: "nada é apagado" e o direito de eliminação

O enunciado manda nunca apagar (AUD-04, RN-004, RN-014), para preservar o histórico financeiro. A LGPD permite
manter dados quando há base para isso, e a prestação de contas do clube é uma. Mas o nome e o contato de quem saiu
não precisam ficar visíveis para sempre.

Por isso o administrador anonimiza, a pedido, uma conta desativada (RF-180): o nome, o nome de usuário, o e-mail e o
telefone viram marcadores, e os registros financeiros e de auditoria continuam, ligados ao mesmo ID. O aviso do
cadastro diz isso à pessoa (RF-185). Mesmo assim a pessoa pode continuar identificável, pelo cargo, pelas datas, pelos textos
escritos por outros e pelos arquivos anexados.

### Texto do aviso de privacidade (cadastro)

> **Seus dados no Club Manager**
>
> Para você participar da gestão do clube, guardamos seu nome, nome de usuário e e-mail. Eles são usados
> para identificar você nas decisões e nos registros financeiros, para o login e para avisos do sistema. O
> telefone é opcional, serve para contato, e nas telas só você e o administrador o veem. Os avisos por
> e-mail podem levar nomes, valores e textos dos registros.
>
> Se você usar o aplicativo no celular, guardamos também o modelo e o sistema do aparelho e quando ele foi
> usado pela última vez, para você ou o administrador poderem encerrar o acesso de um aparelho perdido.
>
> Se você permitir as notificações do aplicativo, guardamos o endereço de entrega do seu celular enquanto
> você estiver conectado nele. Os avisos passam pelo serviço de notificações do Google, só com um título e
> um texto curtos, sem valores nem nomes.
>
> Os outros diretores veem seu nome nas decisões e nos registros. Quem tem cargo no clube e o administrador
> veem também as cobranças e as dívidas de todos, inclusive as suas: valor, vencimento, atraso,
> questionamentos e justificativas.
>
> O comprovante de uma cobrança sua é visto por você, por quem valida pagamentos e pelo administrador. O de
> um gasto é visto pelo administrador e por todos que têm cargo. Seu perfil completo só é visto por você e
> pelo administrador.
>
> As ações feitas no sistema ficam registradas, porque a rastreabilidade é o propósito dele. Se você deixar
> a diretoria, sua conta é desativada e o histórico é mantido.
>
> Depois que a conta for desativada, e sem nada seu em andamento, você pode pedir ao administrador que ela
> seja anonimizada. Saem do cadastro o seu nome, o nome de usuário, o e-mail, o telefone e o modelo dos
> aparelhos. Os registros financeiros e as decisões continuam, sem o seu nome. O que alguém escreveu ou
> anexou, como um comprovante, fica como está e ainda pode citar você. As cópias de segurança já feitas
> guardam os dados até vencerem.
>
> Para ver seus dados, pedir uma correção ou pedir a anonimização, fale com o administrador do clube.

É o texto final da `v1.2.0`, fixo e igual, palavra por palavra, no site e no aplicativo; há teste nos dois. Ele não
traz nome nem contato do administrador. O pedido de correção é feito ao administrador, por fora do sistema, e ele o
atende em "Usuários", no site: corrige o nome ou pede a troca do e-mail.

Quem anexa um comprovante lê, antes de escolher o arquivo, no pagamento da cobrança, na entrada, no envio do
recurso, na prestação de contas e na devolução da sobra, no site e no aplicativo:

> Antes de anexar, cubra CPF, agência e conta, seus ou de outra pessoa. Deixe à vista a data, o valor, quem
> recebeu e o código da transação. O sistema não cobre nada, e o arquivo enviado não pode ser apagado nem trocado.

O aviso só orienta: não bloqueia o envio nem confere o arquivo. Não aparece na cotação, em Documentos nem no
pagamento em mão.

A página pública `/privacidade` do site (`v1.2.0`) mostra este mesmo aviso, com ou sem sessão, e o nome do clube.
Chega-se a ela pela tela de entrar, pelo cadastro (em outra aba) e por Preferências. Abaixo do aviso, ela diz o que
vem do Google para quem entra com a conta dele: o e-mail, que no cadastro passa a ser o da conta no sistema; o nome,
que só preenche o formulário; e o identificador, que fica guardado para reconhecer a pessoa. A foto, se vier, não é
usada nem guardada, e o sistema não acessa mais nada da conta Google.

### Pendências

| Pendência | Quando |
| --- | --- |
| Confirmar a base legal com alguém qualificado | Antes da produção (M12) |
| Corrigir o nome de usuário: não existe tela, rota nem comando | Sem versão definida |
| Anonimização a pedido de quem saiu: não existe | Sem versão definida |
| Prazo de guarda, e o que fazer com texto ou anexo que cita quem saiu | Clube, com orientação jurídica |
| Procedimento de incidente e contato do encarregado, se o clube precisar de um | M12 |
| Comprovantes (dados bancários de terceiros) | Tratada no M6 (ADR-014; acesso restrito a devedor/registrador, validador e admin; `nosniff`, `no-store`; sem e-mail nem binário em auditoria) |

## 3. Relatório de vulnerabilidades — M1

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Projeto inteiro: esqueleto do backend, do site, imagens, compose e CI |
| Data da execução | 2026-11-12 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: pip-audit 2.10 e `npm audit` (npm 10). SAST: regras `S` do Ruff 0.17. DAST: não executado (ver lacunas). Revisão manual da configuração e dos contêineres em execução |
| Especificação | Rito 7 do método; ADR-004 a ADR-007 |
| Achados aceitos sem correção | TD-001 |

### 1. Contexto e escopo

O sistema ainda não tem função de negócio. A superfície é uma rota aberta de saúde (`/api/v1/health/`), o contrato
da API e a página do site. Não há autenticação, usuário, upload nem dado pessoal: isso entra no M2, junto com o
threat model (STRIDE) previsto em [03-tasks](03-tasks.md).

Foram analisados: dependências do backend e do site, o código do esqueleto, a configuração do Django, as imagens e o
compose em execução. Ficou de fora o DAST, pelo motivo da seção 7.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | pip-audit; `npm audit --audit-level=high` | Vulnerabilidades conhecidas em dependências diretas e transitivas | A06 — Vulnerable and Outdated Components |
| SAST | Regras `S` (Bandit) do Ruff | Padrões inseguros no código Python | A02, A03, A05 |
| Configuração | Revisão manual e inspeção dos contêineres | Segredos, permissões padrão, cabeçalhos, usuário dos processos, portas | A05 — Security Misconfiguration |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# SCA e SAST do backend (em backend/)
uv run pip-audit
uv run ruff check --select S .

# SCA do site (em frontend/)
npm audit --audit-level=high

# Configuração, com o sistema no ar (na raiz)
docker compose up -d --build
docker compose exec -T api id
docker compose exec -T web id
docker compose port db 5432
curl -s -i http://localhost:8080/api/v1/health/
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend | Crítica, alta, média | 0 | 0 | — |
| SCA site | Crítica, alta, média | 0 | 0 | — |
| SAST | Qualquer | 0 | 0 | — |
| Configuração | Média | 1 | 0 | −1 |
| Configuração | Baixa | 2 | 1 (aceita, TD-001) | −1 |

Regra adotada: críticas e altas são corrigidas obrigatoriamente; médias e baixas são avaliadas e registradas.

### 5. Achados corrigidos

#### CFG-01 — Banco, Redis e API de desenvolvimento expostos para a rede

| Campo | Valor |
| --- | --- |
| Ferramenta | Inspeção (`docker compose port`) |
| Componente afetado | `compose.override.yaml` |
| Severidade | Média |
| Impacto e risco | As portas 5433, 6380 e 8000 escutavam em `0.0.0.0`. Numa rede compartilhada, outra máquina alcançaria o Redis, que não tem senha, e o banco |
| Ação realizada | As três portas passaram a escutar só em `127.0.0.1`. O `compose.yaml` de produção nunca as publicou |
| Regressão | `uv run poe verify`: 19 testes passando, com o banco em `127.0.0.1:5433` |
| Evidência | `docker compose port db 5432` → `127.0.0.1:5433`; `docker compose port redis 6379` → `127.0.0.1:6380` |

#### CFG-02 — Contêiner do site rodando como root

| Campo | Valor |
| --- | --- |
| Ferramenta | Inspeção (`docker compose exec web id`) |
| Componente afetado | `frontend/Dockerfile`, `frontend/Caddyfile` |
| Severidade | Baixa |
| Impacto e risco | Uma falha no proxy daria root dentro do contêiner |
| Ação realizada | Usuário próprio (`web`, uid 10001) e porta alta (8080) dentro do contêiner |
| Regressão | Site e `/api/v1/health/` respondem pelo proxy depois da mudança |
| Evidência | `docker compose exec -T web id` → `uid=10001(web)`; a API e o worker já rodavam como `uid=10001(app)` |

### 6. Achados não corrigidos

#### CFG-03 — Contrato e documentação da API abertos, com a página carregando arquivos de uma CDN

| Campo | Valor |
| --- | --- |
| Motivo | Risco aceito por ora: não há rota de negócio nem ambiente de produção |
| Mitigação em vigor | A documentação só lista a rota de saúde; o sistema não está publicado |
| Registro | TD-001 |
| Gatilho de reavaliação | Antes do deploy de produção (M12), ou quando a primeira rota de negócio entrar (M2), o que vier primeiro |

### 7. Lacunas conhecidas

| Lacuna | Por quê | Onde está rastreado |
| --- | --- | --- |
| DAST não executado | A única rota é de leitura, sem entrada e sem autenticação; um scan agora não mediria nada útil | Perfil de stack ("DAST: a definir"); M12 |
| Sem HTTPS nem HSTS | Não há ambiente de produção | ADR-016; M12 |
| Sem limite de requisições | Não há rota que aceite entrada; entra com o login | Especificação do M2 |
| O CI não sobe o compose | Um erro que só aparece na imagem (como a dependência `packaging` que faltava) não é pego pelo CI | ADR-007; M12 |
| O cabeçalho `Server: gunicorn` identifica o servidor | Informativo | M12, com a configuração do proxy de produção |
| Threat model | Previsto para o M2, quando entram dados pessoais e autenticação | [03-tasks](03-tasks.md), desvios do método |

### 8. Evidências

| Evidência | Onde |
| --- | --- |
| CI do backend verde (inclui pip-audit e as regras `S`) | Execução 43185410165 do workflow `backend`, branch `dev` |
| CI do site verde (inclui `npm audit`) | Execução 43185308390 do workflow `frontend`, branch `dev` |
| Negação por padrão | `backend/tests/test_errors.py::test_rota_sem_permissao_explicita_e_negada_por_padrao` |
| Erro sem detalhe interno | `backend/tests/test_errors.py::test_erro_inesperado_nao_expoe_mensagem_interna`, `backend/tests/test_health.py::test_health_responde_503_sem_expor_o_erro_quando_o_banco_cai` |
| ID de correlação recebido é validado | `backend/tests/test_request_id.py::test_request_id_recebido_malformado_e_substituido` |
| Sem segredo no repositório | `.env` ignorado pelo git; `.env.example` só com placeholders; a aplicação não inicia sem `DJANGO_SECRET_KEY` |

## 4. Relatório de vulnerabilidades — M2

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `acesso/identidade-e-acesso`: módulos `acesso` e `auditoria`, base técnica, site |
| Data da execução | 2026-11-12 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: pip-audit 2.10 e `npm audit` (npm 10). SAST: regras `S` do Ruff 0.17. DAST: não executado (ver lacunas). Revisão manual guiada pelo modelo de ameaças |
| Especificação | a feature do marco |
| Achados aceitos sem correção | Nenhum novo; os riscos aceitos estão em a seção 1 deste documento |

### 1. Contexto e escopo

O marco introduz autenticação, sessão, convites, dados pessoais e a trilha de auditoria. O modelo de ameaças
(`threat-model.md`) foi escrito antes da implementação e listou as mitigações planejadas; este relatório confere se
elas existem e têm teste.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | pip-audit; `npm audit --audit-level=high` | Dependências diretas e transitivas | A06 |
| SAST | Regras `S` do Ruff | Padrões inseguros no código Python | A02, A03, A05 |
| Revisão por ameaça | Testes automatizados e inspeção do sistema no ar | Autenticação, sessão, autorização, enumeração, abuso | A01, A04, A05, A07 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run pip-audit
uv run ruff check --select S .
uv run pytest acesso auditoria

# em frontend/
npm audit --audit-level=high

# com o sistema no ar
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/schema/     # 401
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/acesso/usuarios/   # 401
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend e site | Crítica, alta, média | 0 | 0 | — |
| SAST | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Baixa | 1 | 0 | −1 |
| Dívida anterior (TD-001) | Baixa | 1 aberta | 0 | −1 |

### 5. Achados corrigidos

#### ACE-01 — Falha de CSRF respondia fora do envelope de erro

| Campo | Valor |
| --- | --- |
| Ferramenta | Validação final contra o sistema no ar |
| Componente afetado | Configuração do Django (`CSRF_FAILURE_VIEW`) |
| Severidade | Baixa |
| Impacto e risco | A resposta era a página HTML padrão do Django, que identifica o framework e quebrava o cliente da API. Não havia vazamento de dado |
| Ação realizada | `kernel.errors.csrf_failure` devolve o envelope, com o código `CSRF_FAILED` |
| Regressão | `acesso/tests/test_sessao.py::test_falha_de_csrf_responde_no_envelope_de_erro`; suíte com 217 testes |

#### TD-001 — Contrato e documentação da API abertos e dependentes de CDN

Encerrada no checkpoint 9: as rotas exigem admin logado e os arquivos vêm da própria imagem. Evidência: 401 sem
sessão em `/api/v1/schema/` e `/api/v1/docs/`; `acesso/tests/test_documentacao.py`.

### 6. Mitigações do modelo de ameaças: situação

| Ameaça | Mitigação | Evidência |
| --- | --- | --- |
| Adivinhação de senha | 5 erros em 15 minutos por conta; limite por IP; política de senha | `test_ca22…`, `test_dados_invalidos_sao_recusados…` |
| Enumeração de contas | Respostas iguais; hash calculado mesmo sem conta | `test_ca21…`, `test_ca24…`, `test_reenvio_responde_igual…` |
| Convite vazado ou reusado | Uso único com bloqueio da linha, 24 horas, revogação, só o hash guardado | `test_ca05…` a `test_ca07…`, `test_token_do_convite_nao_e_guardado…` |
| CSRF e roubo de cookie | `HttpOnly`, `SameSite=Lax`, `Secure` fora de depuração; CSRF em toda escrita | `test_login_sem_token_csrf_e_recusado`, `test_cookie_de_sessao…` |
| Fixação de sessão | Chave nova no login | `test_login_troca_a_chave_da_sessao` |
| Acesso de usuário desativado | Sessão conferida a cada requisição | `test_ca28…`, `test_usuario_desativado_perde_a_sessao…` |
| Elevação de privilégio | Admin exigido na rota e no serviço; ninguém altera a si mesmo | `test_ca32…`, `test_servico_recusa…`, `test_ca30…` |
| Alteração da auditoria | Modelo e gatilho no banco recusam alterar e apagar | `auditoria/tests/test_registro.py` |
| Token do Google forjado | Assinatura, público-alvo, validade e e-mail verificado | `test_adapter_real_…` |
| Token em fila ou log | Tarefas recebem só IDs | `test_o_token_nunca_passa_pela_fila` |

### 7. Lacunas conhecidas

| Lacuna | Por quê | Onde está rastreado |
| --- | --- | --- |
| DAST não executado | Decidido avaliar no M12, com o sistema completo e autenticado | Perfil de stack; M12 |
| Sem HTTPS, HSTS, SPF e DKIM | Não há ambiente de produção | ADR-015, ADR-016; M12 |
| `TRUNCATE` na tabela de auditoria não é barrado pelo gatilho | Exige ser dono da tabela; depende do usuário de banco de produção | M12 |
| Dados pessoais em claro no banco | Cifragem de disco e de backup é decisão de infraestrutura | Modelo de ameaças; M12 |
| Login com Google não exercitado com uma conta real | Depende do ID de cliente do dono | guia de configuração do Google |
| Roteiro não percorrido pelo navegador | Validação feita pela API | roteiro de teste manual |

### 8. Evidências

| Evidência | Onde |
| --- | --- |
| CI verde no pull request | PR #1, workflows `backend` e `frontend`, em 2026-11-13 |
| Verificação completa | `implementation-plan.md`, checkpoint 11 |
| Revisão de segurança por item | `implementation-plan.md`, seção "Revisão de segurança" |

## 5. Relatório de vulnerabilidades — M6

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `financeiro/cobrancas-e-recebimentos`: `kernel/anexos.py`, `acesso.UsuarioDesativado`, módulo `financeiro`, site |
| Data da execução | 2026-11-14 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: pip-audit e `npm audit --audit-level=high`. SAST: regras `S` do Ruff. DAST: não executado (M12). Revisão por ameaça e inspeção nos contêineres Docker Compose |
| Especificação | RNF-07; [01-spec](01-spec.md) § 1 (M6); modelo de ameaças § 1 (M6) |
| Achados aceitos sem correção | Risco 3 pendente de teste manual do dono em dois aplicativos bancários reais |

### 1. Contexto e escopo

O M6 introduz o fluxo financeiro de entradas e cobranças: cadastros de categorias e chaves Pix (incluindo
chave CPF do clube com aviso LGPD), geração local de BR Code EMV e QR Code SVG, upload e armazenamento de
comprovantes em `STORAGES["default"]` (`media-data`, ADR-014), validação/rejeição segregada, emissão de
recibos PDF 1.4 determinísticos, recorrências, suspensões, inadimplência/renegociação e entradas sem devedor.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit`; `npm audit --audit-level=high` | Dependências Python e Node | A06 |
| SAST | `ruff check --select S .` | Padrões inseguros em Python | A02, A03, A05 |
| Revisão por ameaça e contêineres | 1181 testes backend (94,32%), 173 testes site, fluxo ponta a ponta no Compose | Controle de acesso a anexos, segregação de funções, upload, enumeração, XSS, UIDs e cabeçalhos | A01, A03, A04, A05 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run pip-audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify

# com o sistema no ar (na raiz)
docker compose up -d --build
docker compose exec -T api id
docker compose exec -T web id
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/health/     # 200
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/schema/     # 401
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 0 | 0 | — |
| SCA site (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SAST (`ruff --select S`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Média, baixa | 0 novos abertos | 0 | — |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Acesso a comprovantes (RNF-07, CA-18) | Download com `X-Content-Type-Options: nosniff` e `Cache-Control: private, no-store` para autorizado; `403` para outro diretor sem cargo | Teste nos contêineres + `test_parte2_pagamentos.py`, `test_parte6_entradas_e_public.py` |
| Validação de uploads (CA-20) | Limite de 5 MB e magic bytes (PDF, PNG, JPEG, WebP); chave opaca `<contexto>/<uuid7>.<ext>` | `kernel/tests/test_anexos.py` |
| Segregação de funções (RN-012) | Devedor/registrador impedido de validar/decidir (inclusive acesso total); paridade `acoes` ↔ rotas verde | `test_parte6_entradas_e_public.py` |
| Contêineres e isolamento de dados | `api`/`worker` em `uid=10001(app)`, `web` em `uid=10001(web)`, portas `db`/`redis` em `127.0.0.1`, volume `media-data` em `/app/media` | Execução direta no Compose rebuildado |
| DAST e HTTPS/HSTS | Avaliar e configurar no M12 | `02-plan.md` (D-03, M12) |
| BR Code em aplicativos bancários reais (Risco 3) | Payload EMV + CRC16 conferido nos testes; validação em apps reais pendente do dono | `02-plan.md` § 6, `03-tasks.md` |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação do backend (`1181` testes, cobertura `94.32%`) | `uv run poe verify`, `uv run ruff check --select S .`, `uv run pip-audit` |
| Verificação do site (`173` testes, cobertura global `88.38%` Stmts / `90.37%` Lines) | `npm run verify`, `npm audit --audit-level=high` |
| Exercício nos contêineres e Mailpit | `docker compose up -d --build` (saúde, Pix, recorrência idempotente, e-mail, comprovante e recibo `%PDF-1.4`) |

## 6. Relatório de vulnerabilidades — M7

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `financeiro/gastos-e-prestacao-de-contas`: `permissoes.public`, `aprovacoes.public`, domínio/serviços/rotas M7 de `financeiro`, rotina diária e telas React de gastos/saídas/estorno |
| Data da execução | 2026-11-15 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `pip-audit` e `npm audit --audit-level=high`. SAST: `ruff check --select S .`, `mypy .`, `oxlint --deny-warnings`, `tsc -b`, `lint-imports`. DAST: não executado (M12). Revisão por ameaça e fluxo ponta a ponta HTTP nos contêineres Docker Compose |
| Especificação | RNF-07; [01-spec](01-spec.md) § 1 (M7); `ADR-013`; modelo de ameaças § 1 (M7) |
| Achados aceitos sem correção | Nenhum achado novo em aberto no M7 (mantidos apenas DAST, HTTPS/HSTS, SPF/DKIM e cifragem em disco previstos no M12, além do risco 3 do M6) |

### 1. Contexto e escopo

O M7 entrega o fluxo completo de saídas financeiras e desfazimento controlado: upload de cotações (`Cotacao`),
abertura estruturada de gastos (`financeiro.gasto` no motor `aprovacoes`), visão consolidada do caixa durante a
análise e no painel de saídas, criação única de `Saida` na aprovação, envio de recurso com comprovante e trava
pós-envio (`EM_EXECUCAO`), prestação de contas, devolução de prestação com motivo, devolução de sobra ligada
a `Entrada` (mantendo `INV-ENT-04`), pedido e envio de complemento, liquidação com encerramento no motor,
lembretes idempotentes de 5 e 7 dias e estorno imutável (`Estorno`, `ADR-013`) de saída liquidada, entrada
validada ou cobrança paga.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit`; `npm audit --audit-level=high` | Dependências Python e Node | A06 |
| SAST e arquitetura | `ruff check --select S .`, `mypy .`, `lint-imports`, `oxlint --deny-warnings`, `tsc -b` | Padrões inseguros em Python/TS, tipagem estrita e fronteiras entre contextos | A01, A02, A03, A05 |
| Revisão por ameaça e contêineres | `1202` testes backend (`93,02%`), `186` testes site (`89,51%` Stmts / `83,44%` Branch), fluxo HTTP ponta a ponta sobre Caddy + Gunicorn + PostgreSQL + Redis + Celery Worker | Segregação de funções, sigilo de anexos (`INV-ENT-04`, `P6`), trava pós-envio, unicidade de estorno, cabeçalhos, esquema OpenAPI autenticado (`401`) e UIDs sem privilégio (`10001`) | A01, A03, A04, A05 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify

# com o sistema no ar (na raiz)
docker compose up -d --build --wait
docker compose exec -T api id
docker compose exec -T web id
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/health/     # 200
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/schema/     # 401
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 0 | 0 | — |
| SCA site (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SAST (`ruff --select S`, `mypy`, `oxlint`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça e fluxo E2E | Média, baixa | 0 novos abertos | 0 | — |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Anexos de gasto (`P6`) e sigilo de devolução (`INV-ENT-04`) | Cotação e comprovante de envio com `nosniff` e `private, no-store`; `403` para diretor sem cargo e `403` para titular com `saidas.liquidar` sem `entradas.validar` no comprovante da devolução | E2E nos contêineres + `test_parte10_saidas_http.py` |
| Segregação e paridade `acoes` ↔ rotas (`RN-012`) | `SO_O_SOLICITANTE`, `SOLICITANTE_NAO_LIQUIDA`, `REGISTRADOR_NAO_VALIDA` e restrição inicial de `financeiro.estornar` conferidas no domínio, serviço e rota (inclusive com `acesso.total`) | `test_parte7_saidas_dominio.py`, `test_parte8_saidas_servicos.py`, `test_parte10_saidas_http.py` |
| Imutabilidade pós-liquidação e estorno (`ADR-013`) | `Estorno` com `OneToOneField(PROTECT)`, `CheckConstraint`, bloqueio de alteração/exclusão em modelo e impossibilidade de estornar devolução de saída liquidada | `test_parte9_estornos_e_caixa.py`, `test_migracoes.py` e E2E |
| Contêineres, migração e worker assíncrono | `api` e `worker` em `uid=10001(app)`, `web` em `uid=10001(web)`, migração `0003` aplicada no boot, `/api/v1/schema/` retornando `401` sem sessão e tarefas de e-mail executadas pelo Celery via Mailpit | `docker compose up -d --build --wait`, logs `api`/`worker` |
| DAST, HTTPS/HSTS, SPF/DKIM e cifragem de disco | Previsto para o M12 com ambiente de produção | [02-plan](02-plan.md) § 6 (D-03, M12) |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação do backend (`1202` testes, cobertura `93,02%`, `lint-imports` `1 kept / 0 broken`) | `uv run poe verify`, `uv run ruff check --select S .`, `uv run poe audit` |
| Verificação do site (`186` testes, cobertura global `89,51%` Stmts / `83,44%` Branch / `91,46%` Lines) | `npm run verify`, `npm audit --audit-level=high` |
| Fluxo ponta a ponta real no Compose | `docker compose up -d --build --wait` (web `200`, health `200`, schema `401`, cotação → gasto → aprovação → caixa comprometido → envio → prestação → devolução `INV-ENT-04` `403`/`200` → validação → liquidação → estorno → caixa zerado → worker e-mails `succeeded`) |


## 7. Relatório de vulnerabilidades — M8

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `eventos/eventos-e-calendario`, com os acréscimos ao motor (`aprovacoes.public`) e ao financeiro (`OrcamentoDeEvento`, `cancelar_orcamento_de_evento`, rota de gasto sem `evento_id`) e as telas do site |
| Data da execução | 2026-11-20 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `pip-audit` 2.10.1 e `npm audit --audit-level=high` (npm 10.9.8). SAST: `ruff check --select S .` (ruff 0.17.4), `mypy .` (2.4.1), `oxlint --deny-warnings`, `tsc -b`, `lint-imports`. DAST: não executado (M12). Revisão por ameaça e fluxo ponta a ponta HTTP nos contêineres |
| Especificação | RNF-07; [01-spec](01-spec.md) § 1 (M8); modelo de ameaças § 1 (M8) |
| Achados aceitos sem correção | Nenhum achado novo de vulnerabilidade. Riscos aceitos pelo dono: impasse de bloqueio (risco 11) e recurso enviado antes da publicação (risco 12) |

### 1. Contexto e escopo

O M8 entrega os eventos do clube: proposta, aprovação pelo motor, orçamento como solicitação de gasto ligada
ao evento, publicação no calendário, presença, edição, realização, cancelamento (também pelo sistema, quando a
data passa sem aprovação) e os lembretes de realização. Para isso, o motor ganhou comandos do módulo dono e o
tipo conduzido só pelo dono, e o financeiro passou a guardar o vínculo do orçamento fora do conteúdo da
solicitação.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit`; `npm audit --audit-level=high` | Dependências Python e Node (sem dependência nova no M8) | A06 |
| SAST e arquitetura | `ruff check --select S .`, `mypy .`, `lint-imports`, `oxlint --deny-warnings`, `tsc -b`, teste de fronteira de `eventos` | Padrões inseguros, tipagem estrita e fronteiras entre contextos (CA-28) | A01, A03, A05 |
| Revisão por ameaça e contêineres | `1634` testes backend (`93,76%`), `199` testes site (`89,55%` Stmts), fluxo HTTP nos contêineres | Contorno pelo motor, vínculo forjado, paridade `acoes` ↔ rotas, imutabilidade, concorrência, cancelamento com recurso enviado | A01, A04 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify

# com o sistema no ar (na raiz)
docker compose up -d --build --wait
docker compose exec -T api python manage.py showmigrations eventos financeiro
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/health/     # 200
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/schema/     # 401
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 0 | 0 | — |
| SCA site (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SAST (`ruff --select S`, `mypy`, `oxlint`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça e fluxo E2E | Média, baixa | 2 achados do M7 corrigidos no marco | 0 abertos | −2 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Vínculo forjado de gasto a evento (achado do M7) | `evento_id` recusado no conteúdo e fora da rota de gasto; o vínculo só nasce pelo evento | `test_parte11_orcamento_de_evento.py` |
| Complemento reenviado virando gasto comum (achado do M7) | O tratador decide pelo registro `Complemento`; o site preserva a saída de origem no reenvio | PR #9 (`fix/financeiro-complemento-reenviado`); `frontend/src/complemento.test.tsx` |
| Contorno pela rota do motor | `COMANDO_DO_MODULO_DONO` em envio e comandos do solicitante; decisões continuam | `test_pelo_dono.py` |
| Paridade `acoes` ↔ rotas | Cinco papéis × quatro situações × seis comandos | `test_parte6_http.py` |
| Contêineres e fluxo completo | `api` em `uid=10001`; migrações `eventos/0001` a `0003` e `financeiro/0004` aplicadas; proposta com custo → aprovação → orçamento → aprovação → calendário → presença → realização; cancelamento com recurso enviado avisando quem liquida; tarefa diária registrada e executada pelo worker; e-mails entregues ao Mailpit | `docker compose up -d --build --wait`, percurso HTTP (23 de 23 passos) |
| Teste do M6 que falha às vezes | Sufixo aleatório no apoio `novo_diretor`; não é vulnerabilidade | D-20 em [02-plan](02-plan.md) |
| DAST, HTTPS/HSTS, SPF/DKIM e cifragem de disco | Previsto para o M12 | [02-plan](02-plan.md) § 6 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação do backend (`1634` testes, cobertura `93,76%`, `lint-imports` `1 kept / 0 broken`) | `uv run poe verify`, `uv run ruff check --select S .`, `uv run poe audit` |
| Verificação do site (`199` testes, cobertura `89,55%` Stmts / `82,27%` Branch / `91,25%` Lines) | `npm run verify`, `npm audit --audit-level=high` |
| Fluxo ponta a ponta nos contêineres | `docker compose up -d --build --wait`; health `200`, schema `401`; percurso HTTP com 23 passos conferidos |

## 8. Relatório de vulnerabilidades — M9 (feed e documentos)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `comunicacao/feed-e-documentos`: módulo `comunicacao`, ajuste de `kernel/anexos.py` e as telas do feed, dos documentos e das categorias. A feature do perfil (`relatorios/perfil-do-usuario`) terá o relatório próprio |
| Data da execução | 2026-11-21 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `pip-audit` e `npm audit --audit-level=high`. SAST: `ruff check --select S .`, `mypy .`, `oxlint --deny-warnings`, `tsc -b`, `lint-imports`. DAST: não executado (M12). Revisão por ameaça e percurso HTTP nos contêineres |
| Especificação | RNF-07; [01-spec](01-spec.md) § 1 (M9); modelo de ameaças § 1 (M9) |
| Achados aceitos sem correção | Nenhum achado novo de vulnerabilidade. Riscos aceitos pelo dono: dado pessoal em documento e ata (R1, R2) e disco por versões (R6) |

### 1. Contexto e escopo

O M9 (feed) entrega os comunicados e as pautas, a fixação, a despublicação, as reações, os comentários com
moderação, a aba de documentos com atas, versões e arquivamento, as categorias de documento e as duas
notificações do módulo. O arquivo de documento é entregue só por rota autenticada. O texto livre é guardado
como veio e mostrado como texto.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit`; `npm audit --audit-level=high` | Dependências Python e Node (sem dependência nova no M9) | A06 |
| SAST e arquitetura | `ruff check --select S .`, `mypy .`, `lint-imports`, `oxlint --deny-warnings`, `tsc -b`, teste de fronteira de `comunicacao` | Padrões inseguros, tipagem estrita e fronteiras entre contextos (CA-30) | A01, A03, A05 |
| Revisão por ameaça e contêineres | `2064` testes backend (`94,43%`), `256` testes site (`89,13%` Stmts), percurso HTTP nos contêineres | Download sem permissão, texto com script, moderação, enumeração de despublicado, paridade `acoes` ↔ rotas, imutabilidade, concorrência | A01, A03, A04 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify

# com o sistema no ar (na raiz)
docker compose up -d --build --wait
docker compose exec -T api python manage.py showmigrations comunicacao
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/health/     # 200
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/schema/     # 401
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 0 | 0 | — |
| SCA site (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SAST (`ruff --select S`, `mypy`, `oxlint`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça e percurso HTTP | Média, baixa | 0 | 0 abertos | — |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Download sem permissão | Sem sessão `401`; sem cargo `403`; chave de outro contexto `404`; cabeçalhos `nosniff` e `no-store`; sem URL pública | `test_parte4_categorias_e_download.py`, `test_parte6_http.py`; percurso nos contêineres |
| Texto com HTML e script | Guardado como veio, devolvido em JSON e mostrado como texto; o e-mail leva só o título, em texto | `test_parte6_http.py`, `feed.test.tsx`, `documentos.test.tsx`; título com `<b>` e `<script>` no percurso, conferido na tela e no Mailpit |
| Enumeração | Leitura de gestão antes da existência; despublicado de outro responde `404` | `test_parte6_http.py` |
| Paridade `acoes` ↔ rotas | Comunicado (4 papéis × 3 situações × 8 comandos), documento (5 × 2 × 3) e comentário (4 × 3 × 3) | `test_parte6_http.py` |
| Imutabilidade | `DELETE` em qualquer tabela do módulo e `UPDATE` de versão recusados por gatilho, também no banco dos contêineres | `test_migracoes.py`; `psql` nos contêineres |
| Concorrência | Duas edições, duas versões de documento, duas reações do mesmo diretor, dois ocultamentos e duas despublicações; os testes de edição, reação e despublicação falham sem o bloqueio da linha do comunicado (conferido) | `test_parte5_concorrencia.py` |
| Fronteiras | `comunicacao` importa só `.public` de `permissoes`, `notificacoes`, `auditoria` e `acesso`; ninguém abaixo o conhece; `comunicacao/domain` sem framework | `test_fronteiras.py`; `lint-imports` `1 kept / 0 broken` |
| Contêineres | `api` em `uid=10001`; migrações `comunicacao/0001` a `0003` aplicadas e sem migração pendente; 45 passos HTTP conferidos | Percurso nos contêineres |
| Dado pessoal em documento e ata | Aviso acima do campo de arquivo; risco aceito (R1, R2) | `documentos.test.tsx` |
| Dependência do volume de disco | Versões nunca se apagam; limite de 5 MB; gatilho de 70% | R6 em [02-plan](02-plan.md) |
| DAST, HTTPS/HSTS, SPF/DKIM e cifragem de disco | Previsto para o M12 | [02-plan](02-plan.md) § 6 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação do backend (`2064` testes, cobertura `94,43%`, `lint-imports` `1 kept / 0 broken`) | `uv run poe verify`, `uv run ruff check --select S .`, `uv run poe audit` |
| Verificação do site (`256` testes, cobertura `89,13%` Stmts / `82,37%` Branch / `90,81%` Lines) | `npm run verify`, `npm audit --audit-level=high` |
| Percurso nos contêineres | `docker compose up -d --build --wait`; health `200`, schema `401`; 45 passos HTTP, quatro e-mails no Mailpit (três de novo comunicado e um de comentário) e a tela do feed conferida no navegador |

## 9. Relatório de vulnerabilidades — M9 (perfil do usuário)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `relatorios/perfil-do-usuario`: rotas do perfil, consultas por usuário em `acesso`, `financeiro`, `eventos` e `notificacoes`, rota do telefone próprio e telas do site |
| Data da execução | 2026-11-21 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `pip-audit` e `npm audit --audit-level=high`. SAST: `ruff check --select S .`, `mypy .`, `oxlint --deny-warnings`, `tsc -b`, `lint-imports`. DAST: não executado (M12). Revisão por ameaça e percurso HTTP nos contêineres |
| Especificação | RNF-07; [01-spec](01-spec.md) § 1 (M9); modelo de ameaças § 1 (M9, perfil) |
| Achados aceitos sem correção | Nenhum achado novo de vulnerabilidade |

### 1. Contexto e escopo

O perfil junta, para uma pessoa, telefone, e-mail e histórico financeiro. A feature entrega só leitura: o dono
vê o próprio perfil, o admin vê o de qualquer usuário com registro de auditoria, e ninguém vê a caixa de
notificações de outro. O usuário troca o próprio telefone; o número nunca vai para a auditoria.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit`; `npm audit --audit-level=high` | Dependências (sem dependência nova) | A06 |
| SAST e arquitetura | `ruff --select S`, `mypy`, `lint-imports`, `oxlint`, `tsc -b`, teste de fronteira de `relatorios` | Padrões inseguros, tipagem e fronteiras (CA-08) | A01, A03, A05 |
| Revisão por ameaça e contêineres | `2198` testes backend (`94,62%`), `268` testes site (`89,26%` Stmts), percurso HTTP de 22 passos | Perfil alheio, enumeração, vazamento por função pública, campo indevido no telefone, auditoria sem dado pessoal | A01, A04 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify

# com o sistema no ar (na raiz)
docker compose up -d --build --wait
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/health/                 # 200
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/relatorios/perfil/      # 401
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 0 | 0 | — |
| SCA site (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SAST (`ruff --select S`, `mypy`, `oxlint`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça e percurso HTTP | Média, baixa | 0 | 0 abertos | — |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Perfil de outro | Diretor, inclusive com leitura total e com acesso total, recebe `403`; com ID inexistente também `403`; o admin recebe `200` e, para ID inexistente, `404` | `test_parte2_http.py`; percurso nos contêineres |
| Auditoria da consulta do admin | Três registros para o perfil completo, sem telefone, e-mail ou nome; o próprio perfil não gera registro | `test_parte1_perfil.py`; histórico do usuário nos contêineres |
| Caixa de outra pessoa | A seção não existe para o admin vendo outro, e `notificacoes` não é chamado | `test_parte1_perfil.py`; percurso |
| Telefone | Só o próprio, só o campo `telefone`; chave estranha `400`; auditoria sem o número | `test_telefone.py`; percurso |
| Campos de saída | Sem hash de senha, identificador do Google nem comprovante | `test_parte2_http.py`; percurso |
| Fronteiras | `relatorios` importa só `.public`; ninguém abaixo o conhece; `domain` sem framework | `test_fronteiras.py`; `lint-imports` `1 kept / 0 broken` |
| Cabeçalho e caixa de notificações | A caixa fica dentro da tela a 1366 e a 375 px, para diretor comum e admin, com o link novo `Meu perfil` | Medição com `getBoundingClientRect` nos contêineres |
| DAST, HTTPS/HSTS, SPF/DKIM e cifragem de disco | Previsto para o M12 | [02-plan](02-plan.md) § 6 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação do backend (`2198` testes, cobertura `94,62%`, `lint-imports` `1 kept / 0 broken`) | `uv run poe verify`, `uv run ruff check --select S .`, `uv run poe audit` |
| Verificação do site (`268` testes, cobertura `89,26%` Stmts / `82,3%` Branch / `90,98%` Lines) | `npm run verify`, `npm audit --audit-level=high` |
| Percurso nos contêineres | `docker compose up -d --build --wait`; 22 passos HTTP conferidos |

## 10. Relatório de vulnerabilidades — M10 (dashboard e lançamentos)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `relatorios/dashboard-e-lancamentos`: rota do dashboard, lista de lançamentos, consultas públicas só de leitura, correção da visão do caixa (D-23) e telas do site |
| Data da execução | 2026-11-22 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `pip-audit` e `npm audit --audit-level=high`. SAST: `ruff check --select S .`, `mypy .`, `oxlint --deny-warnings`, `tsc -b`, `lint-imports`. DAST: não executado (M12). Revisão por ameaça e percurso HTTP nos contêineres |
| Especificação | RNF-07; [01-spec](01-spec.md) § 1 (M10); modelo de ameaças § 1 (M10, dashboard e lançamentos) |
| Achados aceitos sem correção | Nenhum achado novo de vulnerabilidade |

### 1. Contexto e escopo

O dashboard junta os números financeiros do clube, e a lista de lançamentos mostra cada registro com o nome de
quem deve ou pediu. As duas são só leitura. O diretor sem cargo vê só as próprias cobranças e a quantidade de
notificações não lidas, sem nenhum número do clube. A visão do caixa da aprovação de gasto passa a usar o
mesmo cálculo do dashboard.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit`; `npm audit --audit-level=high` | Dependências (sem dependência nova) | A06 |
| SAST e arquitetura | `ruff --select S`, `mypy`, `lint-imports`, `oxlint`, `tsc -b`, testes de fronteira | Padrões inseguros, tipagem e fronteiras (CA-19) | A01, A03, A05 |
| Revisão por ameaça e contêineres | `2305` testes backend (`94,82%`), `282` testes site (`89,6%` Stmts), percurso HTTP de 22 passos | Básico sem dado do clube, lista negada ao sem cargo, números iguais entre dashboard, caixa e lista, campos sem contato nem comprovante | A01, A04 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify

# com o sistema no ar (na raiz)
docker compose up -d --build --wait
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/relatorios/dashboard/     # 401
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/financeiro/lancamentos/   # 401
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 0 | 0 | — |
| SCA site (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SAST (`ruff --select S`, `mypy`, `oxlint`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça e percurso HTTP | Média, baixa | 0 | 0 abertos | — |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Básico do sem cargo | Só `tipo`, `classificacao_pendente`, `minhas_cobrancas` e `notificacoes_nao_lidas`; o serviço não chama as consultas do clube | `test_parte3_dashboard.py`, `test_parte4_dashboard_http.py`; percurso |
| Lista de lançamentos | Sem cargo `403`, sem sessão `401`, cursor inexistente `404`, limite fora da faixa `400` | `test_parte14_lancamentos.py`; percurso |
| Detalhe da entrada no site | O sem cargo recebe `403` na API; o comprovante só com a permissão da API | `lancamentos.test.tsx`; percurso |
| Números | Dashboard, visão do caixa e lista com os mesmos valores para o mesmo conjunto | `test_parte13_*`; percurso (entradas `1475.50`, saídas `250.00`, comprometido `1050.00` nos dois) |
| Campos de saída | Sem e-mail, telefone nem comprovante | Testes; percurso |
| Fronteiras | `relatorios` importa só `.public`, agora também de `aprovacoes` e `comunicacao`; `comunicacao` não importa `relatorios` | `test_fronteiras.py`; `lint-imports` `1 kept / 0 broken` |
| Cabeçalho e caixa de notificações a 1366 px | Conferido no CP8 de `relatorios-pdf-e-csv` (ver § 11) | Navegador |
| DAST, HTTPS/HSTS, SPF/DKIM e cifragem de disco | Previsto para o M12 | [02-plan](02-plan.md) § 6 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação do backend (`2305` testes, cobertura `94,82%`, `lint-imports` `1 kept / 0 broken`) | `uv run poe verify`, `uv run ruff check --select S .`, `uv run poe audit` |
| Verificação do site (`282` testes, cobertura `89,6%` Stmts / `82,69%` Branch / `91,19%` Lines) | `npm run verify`, `npm audit --audit-level=high` |
| Percurso nos contêineres | `docker compose up -d --build --wait`; 22 passos HTTP conferidos |

## 11. Relatório de vulnerabilidades — M10 (relatórios em PDF e CSV)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `relatorios/relatorios-pdf-e-csv`: pedido, geração no worker, escritores de PDF e CSV, download, expiração, consultas públicas novas e a tela "Relatórios" |
| Data da execução | 2026-11-27 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `pip-audit` e `npm audit --audit-level=high`. SAST: `ruff check --select S .`, `mypy .`, `oxlint --deny-warnings`, `tsc -b`, `lint-imports`. DAST: não executado (M12). Revisão por ameaça, percurso HTTP e medição nos contêineres |
| Especificação | RNF-07; [01-spec](01-spec.md) § 1 (M10); modelo de ameaças § 1 (M10, relatórios em PDF e CSV) |
| Achados aceitos sem correção | Nenhum de vulnerabilidade; o log sem os campos de `extra` fica como D-24 |

### 1. Contexto e escopo

Os relatórios juntam os números financeiros do clube e, em "Meus dados", os dados da própria pessoa. A geração
é no worker, e o arquivo fica 7 dias no armazenamento, só para quem pediu. A dependência nova é a ReportLab
(com a Pillow), escolhida na ADR-019.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit`; `npm audit --audit-level=high` | Dependências, com a ReportLab 5.1.2 e a Pillow 13.0.0 | A06 |
| SAST e arquitetura | `ruff --select S`, `mypy`, `lint-imports`, `oxlint`, `tsc -b`, testes de fronteira | Padrões inseguros, tipagem, a ReportLab só nos escritores, a tarefa só chama serviço | A03, A05 |
| Revisão por ameaça e contêineres | Testes de backend e site; percurso HTTP; medição de memória e tempo | Download alheio, permissão do tipo, injeção no CSV e no PDF, contato no arquivo, expiração só do derivado, esgotamento | A01, A03, A04 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify

# com o sistema no ar (na raiz)
docker compose up -d --build --wait
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/relatorios/pedidos/   # 401
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 0 | 0 | — |
| SCA site (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SAST (`ruff --select S`, `mypy`, `oxlint`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça e percurso HTTP | Média, baixa | 0 | 0 abertos | — |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Download só de quem pediu | Outro usuário e o sem cargo recebem `403`; o expirado `409` com a situação | Testes; percurso |
| Cabeçalhos do download | `attachment`, `nosniff`, `private, no-store`, tipo do conteúdo do formato | Testes; percurso |
| E-mail de pronto | Sem anexo, sem link do arquivo nem ID; só o link para `/relatorios` | Percurso no Mailpit |
| Expiração | Só a pasta `relatorios/` esvaziou; anexos continuaram; segunda execução sem mudança | Testes; percurso |
| Memória e tempo (risco 6) | Extrato de 20 páginas em até 1,1 s; pico do worker ~41 MiB acima do repouso | Medição nos contêineres |
| Cabeçalho e caixa de notificações a 1366 px | Cabeçalho em duas linhas, "Relatórios" na segunda, sem sobreposição; painel à direita | Navegador |
| Log da geração | Os campos `duracao_ms`, `linhas` e `memoria_max_kb` não chegam ao log JSON | D-24 |
| DAST, HTTPS/HSTS, SPF/DKIM e cifragem de disco | Previsto para o M12 | [02-plan](02-plan.md) § 6 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação do backend e do site | `uv run poe verify`, `npm run verify`, `uv run poe audit`, `npm audit --audit-level=high` |
| Percurso e medição nos contêineres | `docker compose up -d --build`; pedido, aviso, e-mail, download, `403` alheio, "Meus dados", expiração |

## 12. Relatório de vulnerabilidades — M11

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `marca/personalizacao-e-design-system`: módulo `marca`, rotas HTTP, CLI `carregar_marca`, aplicação em PDFs de `relatorios`, `ProvedorDeMarca`, design system (`src/ui/`, `Icones.tsx`), `Moldura` responsiva (`D-21`) e tela `/admin/marca` |
| Data da execução | 2026-11-28 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `pip-audit` (`uv run poe audit`) e `npm audit --audit-level=high`. SAST: `ruff check --select S .`, `mypy .`, `oxlint --deny-warnings`, `tsc -b`, `lint-imports`. DAST: não executado (M12). Revisão por ameaça, percurso HTTP/navegador e medição no worker |
| Especificação | RNF-07, RNF-12; [01-spec](01-spec.md) § 1 (M11); modelo de ameaças § 1 (M11) |
| Achados aceitos sem correção | Nenhum de vulnerabilidade; `historico_da_marca` sem paginação e com consulta por ativo fica como `D-25` |

### 1. Contexto e escopo

O módulo `marca` persiste a configuração singleton do clube e os ativos imutáveis enviados por quem possui
`marca.gerenciar` (`PNG` e `WebP`; `SVG` bloqueado pela ADR-021), entrega a identidade vigente para o site e
fornece dados via `marca.public` para o cabeçalho dos PDFs de `relatorios`. Nenhuma dependência foi
adicionada.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit`; `npm audit --audit-level=high` | Dependências do backend e do site | A06 |
| SAST e arquitetura | `ruff --select S`, `mypy`, `lint-imports`, `oxlint`, `tsc -b`, `test_fronteiras.py` | Padrões inseguros, tipagem, fronteiras `.public`, ausência de `dangerouslySetInnerHTML` | A03, A05 |
| Revisão por ameaça e contêineres | Testes, percurso nos contêineres e navegador (`375x812`), medição de memória e tempo no worker | SVG bloqueado, `nosniff`, `CSP sandbox`, `404` em ativo desvinculado, `403` sem `marca.gerenciar`, contraste nos temas, `D-21` e PDF com escudo | A01, A03, A04 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify

# com o sistema no ar (na raiz)
docker compose up -d --build --wait
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/marca/           # 200
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/marca/historico/ # 401
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 0 | 0 | — |
| SCA site (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SAST (`ruff --select S`, `mypy`, `oxlint`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça e navegador | Média, baixa | 0 | 0 abertos | — |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Bloqueio de SVG e validação de imagens | Magic bytes, extensão/MIME e `Image.verify()` (`MAX_IMAGE_PIXELS`); cabeçalhos `nosniff` e `CSP sandbox` | Testes; percurso HTTP |
| Ativos antigos ou desvinculados | Permanecem preservados (`RN-014`) e respondem `404` na rota pública | Testes; navegador |
| Permissão e auditoria | `marca.gerenciar` (sem concessão a setores) em rota e serviço; ações auditadas na transação | Testes; percurso |
| Contraste nos três temas | `>= 4.5:1` nos três temas; padrão neutro sem avisos; avisos só em `claro` e `neutro` (`2b-A`) | Testes; `/admin/marca` |
| Estouro horizontal a `375 px` (`D-21`) | Gaveta lateral e `Tabela` com `overflow-x: auto`; largura medida `360 px <= 375 px` | Navegador (`375x812`) |
| PDF com escudo e cor no worker | `INADIMPLENCIA` (800 linhas + escudo): `0,963 s` e `+13.108 KB` de RSS; PDF de 4 páginas baixado | Worker; navegador |
| Bombardeio de pixels no serviço | Limite validado no domínio; sem teste unitário específico na camada de serviço | `test_dominio_ativos.py` |
| `naturalWidth` das imagens no DOM | Não lido via `page.evaluate`; validado por HTTP `200`, `boundingBox` não nulo e inspeção visual | Navegador |
| Paginação de `historico_da_marca` | Listagem completa sem paginação e com consulta por ativo vinculado | `D-25` |
| DAST, HTTPS/HSTS, SPF/DKIM e cifragem | Previsto para o M12 | [02-plan](02-plan.md) § 6 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify`, `npm run verify`, `uv run poe audit`, `uv run ruff check --select S .`, `npm audit --audit-level=high` |
| Contêineres, worker e navegador | `docker compose up -d --build --wait`; upload, `/`, `/entrar`, `/admin/marca`, `375x812`, PDF no worker e restauração |

## 13. Relatório de vulnerabilidades — M11b

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `marca/acabamento-visual`: fontes locais `.woff2` (SIL OFL), calibração de contraste em `backend/marca/domain/cores.py` (`--marca-texto-destaque`, `--texto-sobre-erro`, `--borda-campo`), biblioteca `src/ui/` ampliada e aplicação do Design System em todas as telas do site |
| Data da execução | 2026-11-28 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `pip-audit` (`uv run poe audit`) e `npm audit --audit-level=high`. SAST: `ruff check --select S .`, `mypy .`, `oxlint --deny-warnings`, `tsc -b`, `lint-imports`. DAST: não executado (M12). Revisão por ameaça e roteiro no navegador nos contêineres |
| Especificação | RNF-07, RNF-12, RNF-15; [01-spec](01-spec.md) § 1 e § 6 (M11b); modelo de ameaças § 1 (M11b) |
| Achados aceitos sem correção | Nenhum de vulnerabilidade; CSP do site (`font-src 'self'`) planejada para o M12 |

### 1. Contexto e escopo

O marco M11b padroniza a camada visual do site sem alterar regras de negócio, modelos, migrações, permissões
ou rotas HTTP (apenas acrescenta três tokens calculados no dicionário `temas` de `GET /api/v1/marca/`). As
fontes `Plus Jakarta Sans` e `Inter` são servidas localmente em `frontend/src/assets/fontes/` com licenças
SIL OFL individuais, sem CDN externa e sem novas dependências em `pyproject.toml` ou `package.json`.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit`; `npm audit --audit-level=high` | Dependências do backend e do site (zero dependências novas) | A06 |
| SAST e arquitetura | `ruff --select S`, `mypy`, `lint-imports`, `oxlint`, `tsc -b` | Padrões inseguros, tipagem, fronteiras `.public`, ausência de `dangerouslySetInnerHTML` | A03, A05 |
| Revisão por ameaça e contêineres | Testes automatizados, 196 capturas e roteiro no navegador (`375`, `960` e `1366 px`) | Zero requisições externas, contraste WCAG AA em três temas e paletas extremas, sanitização de textos, PDF com marca | A03, A05 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify

# com o sistema no ar (na raiz)
docker compose up -d --build --wait
curl -s -I http://localhost:8080/ | grep -iE 'x-content-type-options|x-frame-options|referrer-policy'
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 0 | 0 | — |
| SCA site (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SAST (`ruff --select S`, `mypy`, `oxlint`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça e navegador | Média, baixa | 0 | 0 abertos | — |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Fontes locais sem CDN externa | `Plus Jakarta Sans` e `Inter` servidas do próprio site com licenças OFL individuais; `0` requisições externas nas 196 capturas | `frontend/src/assets/fontes/`; navegador |
| CSP no proxy do site (`frontend/Caddyfile`) | Hoje o site envia `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` e `Referrer-Policy`, sem cabeçalho CSP; a CSP do M12 precisará incluir `font-src 'self'` | `frontend/Caddyfile`; planejado no M12 |
| Proteção contra XSS e SVG | Nenhum `dangerouslySetInnerHTML` ou `innerHTML`; `TextoLivre` e validação `#RRGGBB` em `cores.py` preservados; SVG enviado por usuário segue bloqueado (`ADR-021`); sem `<img>` de marca no corpo do feed | SAST; testes do site e do backend |
| Contraste WCAG AA em qualquer paleta | `--marca-texto-destaque`, `--texto-sobre-erro`, `--borda-campo`, `--ok`, `--aviso` e `--erro` verificados nos três temas e em quatro paletas extremas | `test_dominio_cores.py`; navegador |
| Regressão de PDF com marca ativa | Relatório `INADIMPLENCIA` em PDF gerado no worker e baixado com HTTP `200`, `application/pdf` e `%PDF-1.4` | Contêineres (`worker`, `api`, `web`) |
| DAST, HTTPS/HSTS, SPF/DKIM e cifragem | Previsto para o M12 | [02-plan](02-plan.md) § 6 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` (`2589` testes, `94,85%`), `npm run verify` (`326` testes, `89,72%` Stmts / `91,35%` Lines), `uv run poe audit`, `uv run ruff check --select S .`, `npm audit --audit-level=high` |
| Contêineres, navegador e CI da `dev` | `docker compose up -d --build --wait`; 196 capturas, roteiro (`375`/`960`/`1366 px`, 3 temas, cliente 0, PDF e restauração) e CI verde na `dev` |

## 14. Relatório de vulnerabilidades — A1 (sessão do aplicativo)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `acesso/sessao-do-aplicativo`: sessão do aplicativo com token opaco guardado como hash, autenticação `Bearer` antes da sessão do site, rotas abertas do app sob `acesso/app/` sem cookie e sem CSRF, rotas de "minhas sessões" e do admin, encerramentos pelo sistema e a tarefa diária; no site, a frase nova do aviso de privacidade e dois rótulos do histórico |
| Data da execução | 2026-12-03 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `pip-audit` (`uv run poe audit`) e `npm audit --audit-level=high`. SAST: `ruff check --select S .`, `mypy .`, `lint-imports`, `oxlint`, `tsc -b`. DAST: não executado (M12). Revisão por ameaça (seção 1, "A1: sessão do aplicativo"), testes de segurança automatizados e conferência das rotas do app com o sistema no ar |
| Especificação | ADR-023; RF-148 a RF-154, RN-028, RNF-07, RNF-13, RNF-17; [01-spec](01-spec.md) § 1 e § 4 |
| Achados aceitos sem correção | 401 sem `WWW-Authenticate`, igual ao da sessão do site (Adendo 1 da técnica); sem vulnerabilidade |

### 1. Contexto e escopo

O marco A1 abre o segundo mecanismo de autenticação previsto na ADR-008: o app recebe um token aleatório de
256 bits, uma única vez, e o servidor guarda só o hash. As rotas abertas do app reaproveitam os serviços do
M2, com as mesmas respostas e os mesmos limites, e não leem nem gravam cookie. Nenhuma dependência nova no
backend nem no site; nenhuma variável de ambiente nova.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit`; `npm audit --audit-level=high` | Dependências do backend e do site (nenhuma nova) | A06 |
| SAST e arquitetura | `ruff --select S`, `mypy`, `lint-imports`, `oxlint`, `tsc -b` | Padrões inseguros, tipagem, fronteiras `.public` (nenhum módulo importa o modelo da sessão) | A03, A05 |
| Testes de segurança | Suíte do backend | CSRF e cookies nas rotas do app (com e sem cookie), token inválido sem cair para o cookie, token na URL, respostas iguais para token que não vale, segredo fora de log, auditoria, erro e listagem, enumeração de sessões, encerramento na senha e na desativação | A01, A02, A07, A09 |
| Revisão por ameaça e sistema no ar | Checklist da feature; contêineres | STRIDE das linhas novas; rotas do app no ar sem `Set-Cookie` | A01, A07 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify

# com o sistema no ar (na raiz): o login do app não grava cookie, nem com o cookie do site junto
docker compose up -d --build --wait
curl -s -i -X POST http://localhost:8080/api/v1/acesso/app/sessao/ -H "Content-Type: application/json" \
  -d '{"identificador": "<usuário>", "senha": "<senha>", "aparelho": {"instalacao_id": "<uuid>",
  "plataforma": "ANDROID", "modelo": "Pixel 8"}}' | grep -i "set-cookie"
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 0 | 0 | — |
| SCA site (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SAST (`ruff --select S`, `mypy`, `oxlint`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 2 | 0 abertos | Os dois achados da implementação foram tratados antes do commit (seção 5) |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Rotas do app sem cookie, com `SESSION_SAVE_EVERY_REQUEST` | Achado na revisão técnica (I1): a sessão do Django regravaria o cookie que chegasse numa rota do app. Tratado com o middleware `CookiesForaDasRotasDoApp`; sem ele, 23 testes falham | `test_rotas_abertas_do_app.py` (CA-12 a CA-14) |
| `acesso/app/sessao/` com `POST` aberto e `GET`/`DELETE` só com token | Achado na revisão técnica (B1): autenticadores escolhidos pelo método; com cookie, 401; o `DELETE` com cookie não encerra a sessão do site | `test_rotas_abertas_do_app.py` |
| Segredo do token | Só o hash SHA-256 no banco; nada de token ou hash em auditoria, log, erro ou listagem; `Cache-Control: no-store` na resposta com token | CA-29, CA-30 |
| Encerrar na hora | Senha redefinida e desativação encerram as sessões do aplicativo na mesma transação; token inválido recebe 401 na requisição seguinte | CA-20, CA-21 |
| 401 sem `WWW-Authenticate` | Aceito, igual ao da sessão do site (Adendo 1 da técnica) | `test_autenticacao_por_token.py` |
| Log de acesso do proxy | O Caddy não grava log de acesso hoje; se o M12 ligar, o cabeçalho `Authorization` fica fora | Planejado no M12 |
| DAST, HTTPS/HSTS e o app de release só com HTTPS | Previsto para o M12 e o A11 | [02-plan](02-plan.md) § 6 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` (`2774` testes, `94,95%`), `npm run verify` (`328` testes, `89,72%` Stmts / `91,35%` Lines), `uv run poe audit`, `uv run ruff check --select S .`, `npm audit --audit-level=high` (todos com saída 0) |
| Sistema no ar | `docker compose up -d --build --wait` com o código desta feature; 16 passos pelo proxy em `http://localhost:8080`, todos aprovados: login do app com o token no corpo e `Cache-Control: no-store`; nenhuma resposta de `acesso/app/` com `Set-Cookie`, mesmo mandando o cookie do site; `GET` e `DELETE` da sessão atual só com o token (com o cookie, 401); escrita com o token sem CSRF; escrita do site sem CSRF recusada; o admin encerra as sessões do diretor e o token dele recebe 401; a sessão do site continua; nenhum token nos logs de `api`, `worker` e `web` (o log de acesso do gunicorn tem só a linha da requisição); migração `0004` revertida e reaplicada no contêiner |

## 15. Relatório de vulnerabilidades — A1 (contrato da API)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `platform/contrato-da-api`: o contrato OpenAPI versionado em `backend/openapi.yaml`, o comando que o gera e o confere no `verify`, as extensões de autenticação, o gancho do envelope de erro, as anotações das rotas e o plugin do pytest que confere as respostas dos testes contra o contrato |
| Data da execução | 2026-12-03 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `pip-audit` (`uv run poe audit`). SAST: `ruff check --select S .`, `mypy .`, `lint-imports`. DAST: não executado (M12). Revisão por ameaça (seção 1, "A1: contrato da API") e teste de contrato na suíte inteira |
| Especificação | ADR-025; RNF-01, RNF-18; [01-spec](01-spec.md) § 4 |
| Achados aceitos sem correção | O contrato no repositório público, sem exposição nova (o código das rotas já é público) |

### 1. Contexto e escopo

A feature não muda nenhuma rota, permissão ou resposta da API: só a descrição. O site não muda. A única
dependência nova é o `jsonschema`, no grupo de desenvolvimento, que não entra na imagem da API (`uv sync
--frozen --no-dev`).

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit` | Dependências do backend, inclusive o `jsonschema` do grupo de desenvolvimento | A06 |
| SAST e arquitetura | `ruff --select S`, `mypy`, `lint-imports` | Padrões inseguros, tipagem, fronteiras (o `kernel` não conhece módulos) | A03, A05 |
| Teste de contrato | Plugin do pytest na suíte inteira | Situação HTTP, corpo e tipo de conteúdo de cada resposta dos testes contra o contrato | A04 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe contrato-check
uv run poe verify
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 0 | 0 | — |
| SAST (`ruff --select S`, `mypy`) | Qualquer | 0 | 0 | — |
| Teste de contrato | — | 67 respostas fora do contrato | 0 | Todas eram erros que as rotas davam e o contrato não declarava; corrigidas só na descrição |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Conteúdo do contrato | Sem `servers`, sem segredo, sem exemplo com dado real | `tests/test_contrato_da_api.py` (CA-10) |
| Acesso à rota `schema/` | Só o admin, como antes | `acesso/tests/test_documentacao.py`; conferido com o sistema no ar |
| Downloads | Tipo real de cada arquivo declarado, conferido pelo teste de contrato | CA-09 |
| Envelope de erro | Declarado em toda operação; o código é texto, não enum | CA-06 |
| DAST | Previsto para o M12 | [02-plan](02-plan.md) § 6 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` (`2811` testes, `94,99%`, com o `contrato-check`), `uv run poe audit` e `uv run ruff check --select S .` (todos com saída 0) |
| Teste de contrato | Suíte inteira com o plugin: `2811` passaram, nenhuma diferença; tempo com o plugin `757,8 s` contra `748,6 s` sem ele |

## 16. Relatório de vulnerabilidades — A2 (fundação do app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/fundacao-do-app`: a pasta `mobile/` (Expo SDK 58), o login por senha e pelo Google, a sessão no aparelho, a marca e os temas, as abas, o comportamento sem rede e o workflow `mobile.yml`. Nenhuma mudança no backend nem no site |
| Data da execução | 2026-12-06 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit` (npm 10.9.8) e `npx expo install --check`. SAST: `oxlint` 1.96.0 (com `no-console` como erro), `tsc` 6.0.3 estrito. Conferência de licenças das dependências diretas. Manifesto mesclado da variante release (`./gradlew :app:processReleaseMainManifest`). Revisão por ameaça (seção 1, "A2: fundação do app") e testes de segurança automatizados. DAST: não se aplica ao app (a API não mudou) |
| Especificação | ADR-022, ADR-023, ADR-025; RF-148 a RF-150 (telas), RF-162, RF-171, RNF-16 a RNF-22; [01-spec](01-spec.md) |
| Achados aceitos sem correção | 22 vulnerabilidades moderadas em ferramentas de desenvolvimento e build (sem alta nem crítica); a chave de debug pública no projeto Google de desenvolvimento; a biblioteca do Google sobre o SDK legado |

### 1. Contexto e escopo

O marco A2 cria a terceira base de código, o app. Ele guarda no aparelho só o token de acesso, o ID de
instalação e o tema escolhido, no armazenamento seguro; tudo o que vem da API fica em memória. O app não
decide permissão nem regra de negócio (RNF-16). Dependências novas, todas MIT (as fontes também OFL-1.1; o
TypeScript, Apache-2.0), com versões exatas no `package-lock.json`.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit`; `npx expo install --check` | Dependências do app e a compatibilidade com o SDK fixado | A06 |
| SAST | `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito | Padrões inseguros, log no código, tipagem pelo contrato | A03, A05, A09 |
| Configuração nativa | Manifesto mesclado da variante release | Tráfego sem TLS, backup e permissões declaradas | A05 |
| Testes de segurança | Suíte do app | Token só no cabeçalho e só nas rotas logadas, segredo fora de log e de cache, limpeza na saída e no 401 (com resposta em voo), escudo só relativo, só três chaves no armazenamento seguro, nenhuma decisão por cargo ou permissão | A01, A02, A07 |
| DAST | Não se aplica | A API não mudou neste marco | — |

### 3. Como reproduzir

```text
# em mobile/
npm audit --audit-level=high
npx expo install --check
npm run verify

# manifesto da release (com o projeto nativo gerado e o CMake do SDK apontado por ANDROID_CMAKE_DIR)
npx expo prebuild --platform android --clean --no-install
cd android
./gradlew :app:processReleaseMainManifest
# app/build/intermediates/merged_manifest/release/processReleaseMainManifest/AndroidManifest.xml
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 22 | Aceitas: todas do `glob` e do `minimatch` dentro do Jest e do `@expo/fingerprint` (ferramentas de teste e de build); nenhuma entra no app em execução |
| SAST (`oxlint`, `tsc`) | Qualquer | 0 | 0 | — |
| Manifesto da release | Qualquer | 6 permissões a mais | 0 a mais | Armazenamento externo, sobreposição de tela, vibração e biometria bloqueados no `app.config.ts`, com teste |
| Revisão por ameaça | Qualquer | 3 | 0 abertos | Seção 5 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Limpeza do cache na saída com resposta em voo | A limpeza total apagaria a marca pública, e uma resposta em voo repovoaria o cache. Tratado com cancelamento antes da remoção por predicado e o descarte de resposta de outro token | `src/sessao/sessao.test.tsx` |
| Senha nas `variables` do cache de mutações | Tratado com o login fora do cache de mutações | `src/sessao/sessao.test.tsx` |
| Leitura de abertura e saída pausadas sem rede | Tratado: a leitura de abertura não pausa sem rede, e a saída chama a API direto | `src/sessao/sessao.test.tsx`, `src/telas/semConexao.test.tsx` |
| Permissões do modelo nativo | Seis permissões sem uso bloqueadas; a release pede só três, de rede | `app.config.test.ts`, manifesto mesclado da release |
| Pacote de desenvolvimento pede "dispositivos próximos" | O cliente de desenvolvimento do Expo declara rede local e multicast só na variante de debug; não chega à release | Manifesto mesclado da release |
| Chave de debug pública | Aceita por decisão do dono, só no projeto Google de desenvolvimento; a produção é do A11 | Tarefa do A11 no `03-tasks.md` |
| Release real só com HTTPS, captura de tela nas telas financeiras, biometria para abrir o app | Fora deste marco | A10, A11 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `npm run verify` em `mobile/` (`143` testes, `98,03%` instruções / `95,58%` ramos / `99,18%` funções / `100%` linhas), `npm audit --audit-level=high` e `npx expo install --check` (todos com saída 0) |
| Manifesto mesclado da release | Permissões `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE` e a interna do AndroidX; sem `usesCleartextTraffic` nem `networkSecurityConfig`; `allowBackup="false"` |
| Arquivos sensíveis | `git check-ignore` confirma `google-services.json`, `GoogleService-Info.plist`, `*.keystore`, `*.jks` e `.env*` fora do git; nenhum client id, chave privada ou token no código do app |

## 17. Relatório de vulnerabilidades — A3 (push e canais)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `notificacoes/push-e-canais`: aparelho de push ligado à sessão do aplicativo, envio de push pelo FCM HTTP v1 atrás do port `ProvedorDePush`, preferência `push`, texto fixo do push por tipo, `item_tipo` e `item_id` na caixa, trava de linha no e-mail e no push, varredura dos envios pendentes; no site, o `PUT` das preferências só com as chaves do site e a frase nova do aviso de privacidade |
| Data da execução | 2026-12-07 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `pip-audit` (`uv run poe audit`) e `npm audit --audit-level=high`. SAST: `ruff check --select S .`, `mypy .`, `lint-imports`, `oxlint`, `tsc -b`. DAST: não executado (M12). Revisão por ameaça (seção 1, "A3: push e canais"), testes de segurança automatizados, busca de segredos no repositório e conferência com o sistema no ar |
| Especificação | ADR-024; RF-157 a RF-161, RN-029, RN-030, RNF-07, RNF-10, RNF-13; [01-spec](01-spec.md) § 1 e § 4 |
| Achados aceitos sem correção | O 400 do FCM tratado como token recusado; a transação aberta até 10 s durante o pedido ao provedor; o registro do token de push de outra pessoa (aceito pelo dono) |

### 1. Contexto e escopo

O marco A3 acrescenta o terceiro canal da notificação, o push no celular, com o FCM do Google como provedor e
nenhuma dependência nova no backend: a autenticação usa o `google-auth[requests]` que o login com o Google já
usava. A conta de serviço só existe em variável de ambiente; sem ela, o push fica dispensado e o resto do
sistema funciona como antes. O token de push é dado pessoal: fica só enquanto o aparelho está ativo e é
apagado ao desativar.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `pip-audit`; `npm audit --audit-level=high` | Dependências do backend e do site (nenhuma nova) | A06 |
| SAST e arquitetura | `ruff --select S`, `mypy`, `lint-imports`, `oxlint`, `tsc -b` | Padrões inseguros, tipagem, fronteiras `.public` (a sessão do aplicativo consultada só pela API pública de `acesso`) | A03, A05 |
| Testes de segurança | Suíte do backend e do site | Registro só pela sessão do aplicativo, token único entre os ativos, desativação pelo fim da sessão, sessão conferida no envio, conteúdo do pedido ao provedor, nada em log, configuração inválida sem repetir o conteúdo, envio em dobro | A01, A02, A04, A09 |
| Busca de segredos | `git grep` por chave privada e conta de serviço | Nenhuma chave no repositório; só os nomes dos campos na validação e dados inventados nos testes | A02 |
| Revisão por ameaça e sistema no ar | Checklist da feature; contêineres | STRIDE das linhas novas; registro, dispensa sem provedor, preferência, desativação e varredura no ar | A01, A04 |
| DAST | Não executado | — | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe audit
uv run ruff check --select S .
uv run poe verify

# em frontend/
npm audit --audit-level=high
npm run verify

# segredos (na raiz)
git grep -nE 'BEGIN (RSA |)PRIVATE KEY|"private_key"|service_account' -- . ':!*.md'
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA backend (`pip-audit`) | Qualquer | 1 pacote (4 avisos) | 0 | O `filelock` foi atualizado para a 4.3.3 |
| SCA site (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SAST (`ruff --select S`, `mypy`, `oxlint`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 2 | 0 abertos | Os dois achados da implementação foram tratados antes do commit (seção 5) |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Nome do enum da plataforma no contrato | Achado na implementação: o enum novo renomeava o da sessão do aplicativo no contrato. Tratado com nomes fixos na configuração do gerador; o contrato da sessão do aplicativo não mudou | `backend/openapi.yaml`; `npm run verify` em `mobile/` |
| Envio em dobro do e-mail | Achado na implementação: sem a trava, duas execuções ao mesmo tempo mandavam dois e-mails. Tratado com a trava de linha; os testes do e-mail de antes passam sem mudança | `test_trava_do_email.py` |
| Push no aparelho de outro usuário | Token único entre os ativos, um aparelho por sessão, desativação pelo fim da sessão em todos os motivos, sessão conferida no envio, token recusado desativa | `test_registro_do_aparelho.py`, `tests/test_push_ao_encerrar_sessoes.py`, `test_envio_de_push.py` |
| Conteúdo na tela de bloqueio | Texto fixo por tipo, conferido contra o catálogo; 15 tipos com o texto neutro da área financeira | `test_catalogo_do_push.py` |
| Credencial do provedor | Só em `FCM_CONTA_DE_SERVICO`, conferida na subida; o adaptador não loga o pedido | `tests/test_configuracao_do_push.py`, `test_fcm.py` |
| `filelock` 4.2.10 (quatro avisos, corrigidos na 4.3.0) | Corrigido: atualizado para a 4.3.3 no próprio A3 | `uv tree --invert --package filelock` |
| O 400 do FCM como token recusado | Aceito na técnica do A3: o corpo é fixo e testado; o efeito é desativar o aparelho até o próximo registro | `test_fcm.py` |
| Transação aberta durante o pedido ao provedor | Aceito no tamanho de hoje (worker com concorrência 1); rever se o worker crescer (ADR-006) | Técnica do A3 |
| Registro do token de push de outra pessoa | Risco aceito pelo dono: o token não sai por nenhuma rota | `test_registro_do_aparelho.py` |
| Entrega real pelo FCM e o esquecimento do token no celular | Não conferidos aqui: dependem do projeto Firebase do dono e do app; ficam para a feature do app | — |
| DAST, HTTPS/HSTS | Previsto para o M12 | [02-plan](02-plan.md) § 6 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` (`2963` testes, `95,04%`), `uv run ruff check --select S .` e `npm audit --audit-level=high` com saída 0; `uv run poe audit` com saída 0 |
| Sistema no ar | `docker compose up -d --build --wait` com o código desta feature, pelo proxy em `http://localhost:8080`: registro do aparelho pelo app 204 e pela sessão do site 403 `PERMISSION_DENIED`; `IOS` recusado com 400; o mesmo token registrado de novo desativa o registro anterior; a caixa traz `item_tipo` e `item_id`; sem `FCM_CONTA_DE_SERVICO`, os envios ficam dispensados como "provedor não configurado"; com o push desligado, "push desligado"; sair do app desativa o aparelho e apaga o token; a varredura roda no worker e registra só contagens; a subida com uma conta de serviço inválida para com a mensagem da configuração, sem repetir o conteúdo; o JSON da conta numa linha do `.env` chega inteiro pelo compose; nenhum token de acesso, token de push ou chave nos logs de `api`, `worker` e `web`; migrações `0002` e `0003` revertidas e reaplicadas |

## 18. Relatório de vulnerabilidades — A3 (caixa e push no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/caixa-e-push`: a aba "Notificações" com a caixa e a notificação aberta, o cartão de permissão, o registro do token de push, os canais, o toque no push, as preferências em "Mais", a limpeza da bandeja e do token na saída e o encerramento pendente. Nenhuma mudança no backend nem no site |
| Data da execução | 2026-12-08 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit --audit-level=high` e `npx expo install --check`. SAST: `oxlint` 1.96.0 (com `no-console` como erro), `tsc` 6.0.3 estrito. Licenças das dependências novas pelo `package-lock.json`. Manifestos mesclados de debug e de release (`./gradlew :app:processDebugManifest :app:processReleaseManifest`). Revisão por ameaça (seção 1, "A3: caixa e push no app"), testes de segurança automatizados, busca de segredos e prova do push no emulador. DAST: não se aplica (a API não mudou) |
| Especificação | ADR-022 a ADR-025; RF-157 a RF-160, RF-171, RN-029, RN-030, RNF-12, RNF-16, RNF-17, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Os avisos guardados pelo provedor durante uma saída sem rede (aceito pelo dono); o `RECEIVE_BOOT_COMPLETED` da biblioteca; as 22 vulnerabilidades moderadas de ferramentas de desenvolvimento, já registradas no A2 |

### 1. Contexto e escopo

O app passa a receber push pelo token nativo do FCM (ADR-024). O token de push é dado pessoal: o app não o
grava, guarda em memória só qual registrou e o apaga no provedor ao sair. A dependência nova é o
`expo-notifications` 58.1.11, que traz o `expo-application` 58.1.2, o `badgin` 1.2.3, o `abort-controller`
3.0.0 e o `event-target-shim` 5.0.1, todos MIT, com versões exatas no `package-lock.json`.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit --audit-level=high`; `npx expo install --check` | Dependências novas e a compatibilidade com o SDK fixado | A06 |
| SAST | `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito | Padrões inseguros, log no código, tipagem pelo contrato | A03, A05, A09 |
| Configuração nativa | Manifestos mesclados de debug e de release | Permissões declaradas pelas bibliotecas novas | A05 |
| Testes de segurança | Suíte do app | Token de push e token pendente fora de log, de URL e do armazenamento; só o ID lido do push; bandeja e token limpos na saída e no 401; encerramento pendente pela instância aberta; build sem o Firebase sem carregar a biblioteca | A01, A02, A07 |
| Prova no emulador | Build de desenvolvimento, FCM real e a API local | O token esquecido com rede é recusado pelo provedor; o comportamento da saída sem rede | A07 |
| DAST | Não se aplica | A API não mudou nesta feature | — |

### 3. Como reproduzir

```text
# em mobile/
npm audit --audit-level=high
npx expo install --check
npm run verify

# manifestos (com o projeto nativo gerado e o CMake do SDK apontado por ANDROID_CMAKE_DIR)
npx expo prebuild --platform android
cd android
./gradlew :app:processDebugManifest :app:processReleaseManifest
# app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml

# segredos (na raiz)
git grep -nE 'firebase|google-services|BEGIN (RSA |)PRIVATE KEY' -- mobile
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 22 | Sem variação: as mesmas do A2, em ferramentas de teste e de build |
| SAST (`oxlint`, `tsc`) | Qualquer | 0 | 0 | — |
| Manifesto da release | Qualquer | 21 permissões a mais | 0 a mais | As de selo no ícone de fabricantes e a de origem da instalação bloqueadas no `app.config.ts`, com teste; ficam as do push (seção 6) |
| Revisão por ameaça | Qualquer | 2 | 0 abertos | Seção 5 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Token esquecido com rede | A prova no emulador: depois do apagamento, o envio ao mesmo token volta como token recusado; o seguinte login gera token novo | Prova no emulador, registrada fora do git |
| Saída sem rede | Achado na prova: sem rede, o apagamento não chega ao provedor, e os avisos aceitos nesse período aparecem quando a rede volta (no roteiro, também quando o emulador foi ligado de novo horas depois, dentro da validade de 24 horas). Tratado com a repetição do apagamento e da limpeza da bandeja junto com o encerramento pendente; o resíduo foi aceito pelo dono | `src/sessao/encerramentoPendente.test.tsx`, `src/telas/saidaComPush.test.tsx` |
| Permissões das bibliotecas novas | Achado: a biblioteca de selos trazida pelas notificações declara 20 permissões de fabricantes, e o `expo-application` declara a de origem da instalação. Tratado com o bloqueio no `app.config.ts`, autorizado pelo dono | `app.config.test.ts`, manifestos mesclados |
| `RECEIVE_BOOT_COMPLETED` | Aceito: a biblioteca o usa para refazer avisos locais agendados, que o app não usa | Manifesto mesclado da release |
| Canais sem `VIBRATE` | Os dois canais funcionam sem a permissão de vibração. O que pede ação passou a nascer com ela ligada, sem permissão nova; provado no celular em 2026-12-26 | Prova no emulador e no celular |
| Biblioteca carregada nos testes e no build sem Firebase | A fronteira só carrega a biblioteca depois de confirmar o push no build | `src/notificacoes/semFirebase.test.tsx` |
| Aparelho físico e release instalada | Não conferidos nesta feature (A10 e A11) | — |
| Toque fora do pacote de desenvolvimento | Conferido no emulador, em segundo plano e com o app fechado | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `npm run verify` em `mobile/`, `npm audit --audit-level=high` (saída 0; 22 moderadas) e `npx expo install --check` |
| Manifesto mesclado da release | Permissões `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE` e a interna do AndroidX (A2); do push, `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK` e `com.google.android.c2dm.permission.RECEIVE`; `VIBRATE` fora |
| Arquivos sensíveis | `git check-ignore` confirma `mobile/google-services.json` e `mobile/.env.local` fora do git; no repositório, só o nome da variável `GOOGLE_SERVICES_JSON` |

## 19. Relatório de vulnerabilidades — A4 (acesso pelo app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/acesso-pelo-app`: "Abrir um link", o cadastro com senha e pelo Google, a verificação do e-mail e o reenvio, a recuperação e a redefinição da senha, o telefone em "Mais", a rota inexistente e o esquema `clubmanager://`. Nenhuma mudança no backend, no site, no `app.config.ts` ou nas dependências |
| Data da execução | 2026-12-08 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit --audit-level=high`. SAST: `oxlint` 1.96.0 (com `no-console` como erro), `tsc` 6.0.3 estrito. Revisão por ameaça (seção 1, "A4: acesso pelo app"), testes de segurança automatizados com espiões no cache, no log, no armazenamento, nas URLs e na rota da tela, e revisão do catálogo de textos. DAST: não se aplica (a API não mudou) |
| Especificação | ADR-022, ADR-023, ADR-025; RF-143, RF-155, RF-156, RF-171, RN-001, RN-003, RN-025, RN-028, RNF-12, RNF-16, RNF-17, RNF-19, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | O token do link no histórico da área de transferência e o link na miniatura de apps recentes (aceitos pelo dono; seção 1, ações) |

### 1. Contexto e escopo

O app passa a abrir os fluxos de acesso de fora da sessão. Os links de convite, verificação e redefinição
chegam por e-mail ou mensagem e não abrem o app: o usuário copia o link e o cola. O token de uso único do
link é o segredo novo que o app manipula; ele vive só em memória e vai só no corpo do pedido à rota aberta. A
senha do cadastro, a nova senha e a credencial do Google seguem a regra do login do A2.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit --audit-level=high` | Nenhuma dependência nova; o resultado precisa ser o do A3 | A06 |
| SAST | `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito | Padrões inseguros, log no código, tipagem pelo contrato | A03, A05, A09 |
| Testes de segurança | Suíte do app | Token do link, senha e credencial fora de cache, log, armazenamento, URL e rota; nenhum cabeçalho de autorização nas rotas abertas; esquema e rota inexistente sem token; telas do fluxo fora da sessão; campos sem sugestão nem preenchimento | A01, A02, A04, A07 |
| Revisão do catálogo | Leitura das telas novas e do aviso | Nenhum texto literal fora de `src/textos.ts`; o aviso de privacidade igual ao do site | — |
| DAST | Não se aplica | A API não mudou nesta feature | — |

### 3. Como reproduzir

```text
# em mobile/
npm audit --audit-level=high
npm run verify

# na raiz: nenhum parâmetro de rota nas telas do fluxo
git grep -nE 'useLocalSearchParams|useGlobalSearchParams' -- 'mobile/src/app/(acesso)'
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 22 | Sem variação: as mesmas do A2, em ferramentas de teste e de build |
| SAST (`oxlint`, `tsc`) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 2 | 0 abertos | Seção 5 (os dois achados da implementação) |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Destino do guarda da área logada | Achado na implementação: com o grupo `(acesso)` no guarda de fora da sessão, uma rota logada aberta fora da sessão passou a levar a "Abrir um link", e não à entrada, porque o destino padrão do guarda é o primeiro grupo. Corrigido com o destino explícito da entrada | `src/telas/esquema.test.tsx`, `src/telas/navegacao.test.tsx` |
| Esquema `clubmanager://` com token | Conferido pelo roteador nos testes e no emulador, no build de desenvolvimento: endereços do esquema com um token inventado não mostram o token em nenhuma tela nem o levam à API | `src/telas/esquema.test.tsx` |
| Teclado no campo do link e texto colado com quebras de linha | Props conferidas nos testes; no emulador, o teclado do sistema não sugeriu palavras no campo do link. O gesto real de colar e o texto colado com quebras de linha não foram conferidos no aparelho (o link foi digitado no campo) | `src/telas/camposDoAcesso.test.tsx` |
| Escolha de conta Google sem envio | Achado na revisão: se a pessoa escolhia a conta Google no cadastro e saía da tela sem enviar, a escolha de conta ficava no Google do aparelho até o próximo uso. Corrigido: sair da tela com uma conta escolhida desfaz a escolha; sem conta escolhida, o Google não é chamado | `src/telas/cadastroGoogle.test.tsx` |
| Histórico da área de transferência e miniatura de apps recentes | Riscos aceitos pelo dono em 2026-12-08; rever no A11 (leitura automática do link) e no A10 (bloqueio de captura de tela) | Seção 1, ações |
| Aparelho físico e release instalada | Não conferidos nesta feature (A10 e A11) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `npm run verify` em `mobile/`; `npm audit --audit-level=high` (saída 0; 22 moderadas, as do A2) |
| Testes de segurança | `src/telas/segurancaDoAcesso.test.tsx`, `src/telas/camposDoAcesso.test.tsx`, `src/telas/esquema.test.tsx` |
| Catálogo e aviso | `src/acesso/textos.test.ts`; os seis parágrafos do aviso iguais aos do `AvisoDePrivacidade` do site |

## 20. Relatório de vulnerabilidades — A5 (aprovações no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/aprovacoes-no-app`: a rota `GET aprovacoes/acoes/`; no app, a aba "Aprovações", a fila, a lista com filtros, o detalhe, os comandos, a cotação no cache privado e o destino da notificação de solicitação; a declaração do `expo-file-system` |
| Data da execução | 2026-12-09 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit --audit-level=high`; no backend, os scans do `uv run poe verify`. SAST: `oxlint` 1.96.0 (com `no-console` como erro), `tsc` 6.0.3 estrito, Ruff e mypy estrito. Revisão por ameaça (seção 1, "A5: aprovações no app"), testes de segurança automatizados e conferência no emulador do cache privado e do cache HTTP |
| Especificação | ADR-025, ADR-026; RF-043, RF-044, RF-122, RF-160, RF-163, RF-171, RNF-12, RNF-16, RNF-17, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | O anexo copiado pelo visualizador do sistema (aceito pelo dono em 2026-12-09; revisão no A10; seção 1, ações) |

### 1. Contexto e escopo

O app passa a mostrar e conduzir solicitações. A rota nova da API só informa o que o usuário vê; cada comando
continua conferido na rota e no serviço. O dado novo que o app grava no aparelho é o anexo aberto, no cache
privado, por pouco tempo.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit --audit-level=high` | `expo-file-system` declarado, a versão que já estava no build | A06 |
| SAST | `oxlint --deny-warnings`, `tsc --noEmit`; Ruff e mypy no backend | Padrões inseguros, log no código, tipagem pelo contrato | A03, A05, A09 |
| Testes de segurança | Suítes do backend e do app | Rota de ações gerais (quem vê, lista vazia, a mesma regra da fila, sem auditoria); aba e botões só pela API; anexo com nome opaco no cache privado, apagado ao sair, no 401 e na abertura; nada em log; `no-store` em todo pedido; texto da API como texto | A01, A02, A04 |
| Conferência no emulador | `adb` com `run-as` | O arquivo no cache privado, só do app, apagado ao sair; nenhuma resposta nova no cache HTTP depois da correção | A02 |
| DAST | Não se aplica | A rota nova é de leitura e está coberta pelos testes de integração com o banco real | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em mobile/
npm audit --audit-level=high
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -la cache/anexos
adb shell run-as app.clubmanager ls -lat cache/http-cache
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 22 | Sem variação: as mesmas do A2, em ferramentas de teste e de build |
| SAST | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 2 | 0 abertos; 1 aceito | Seção 5 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Cache HTTP do Android | Achado na revisão: respostas JSON da API (inclusive o detalhe, a visão do caixa e as filas) gravadas em disco pelo cliente HTTP do sistema e mantidas depois de sair. Corrigido com `no-store` em todo pedido; no emulador, nenhuma entrada nova depois da correção | `src/api/semCacheEmDisco.test.ts` |
| Visualizador do sistema | O PDF abriu no visualizador do Drive, com o nome opaco; o visualizador oferece guardar no Drive. Risco aceito pelo dono em 2026-12-09; revisão no A10 | Seção 1, ações |
| Tipo do arquivo para o visualizador | Achado no emulador: sem o tipo informado, o módulo de arquivos não achava o visualizador; o app passa o tipo da resposta da API | `src/telas/cotacao.test.tsx` |
| Imagem no visualizador | A cotação em PNG não abriu no emulador ("Nenhum app deste aparelho abre este arquivo."), com o Photos instalado e visível ao app; a causa não foi achada | Não conferido |
| Aparelho físico e release instalada | Não conferidos nesta feature (A10 e A11) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/`; `npm run verify` em `mobile/`; `npm audit --audit-level=high` (saída 0; 22 moderadas, as do A2) |
| Testes de segurança | `aprovacoes/tests/test_acoes_gerais.py`; `src/telas/segurancaDasAprovacoes.test.tsx`, `src/telas/cotacao.test.tsx`, `src/api/semCacheEmDisco.test.ts` |
| Catálogo | `src/aprovacoes/textos.test.ts` |

## 21. Relatório de vulnerabilidades — A5 (cobranças no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/cobrancas-no-app`: `acesso.usuarios_ativos()`, `GET financeiro/acoes/` e `GET financeiro/pessoas/`; no app, aba "Financeiro", listas, detalhe com Pix/QR Code/recibo/comprovante, envio multipart de foto/galeria/arquivo e em mão, decisões da gestão, criação avulsa e em lote, destino `cobranca` e pacotes nativos do Expo SDK 58 |
| Data da execução | 2026-12-09 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit --audit-level=high`, `EXPO_OFFLINE=1 npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito, Ruff e mypy estrito. Inspeção do manifesto mesclado da release Android, testes de segurança/acessibilidade e conferência `adb run-as` no emulador |
| Especificação | ADR-004, ADR-014, ADR-022, ADR-025, ADR-026; RF-052, RF-059, RF-124, RF-160, RF-164, RF-170, RF-171, RN-011, RN-012, RNF-07, RNF-12, RNF-16, RNF-17, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Comprovante/recibo copiado pelo visualizador do sistema (risco já aceito pelo dono em 2026-12-09; revisão no A10) |

### 1. Contexto e escopo

O app passa a cobrir o ciclo completo de cobranças e recebimentos (devedor e gestão), incluindo captura de
foto pela câmera, escolha da galeria e de arquivo PDF/imagem como comprovante (RF-170). No servidor entram
apenas duas rotas de leitura (`GET financeiro/acoes/` e `GET financeiro/pessoas/?finalidade=`); nenhuma
migração ou regra de negócio do servidor foi afrouxada.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit --audit-level=high`; `EXPO_OFFLINE=1 npx expo install --check` | Quatro pacotes nativos novos (`expo-image-picker`, `expo-document-picker`, `expo-clipboard`, `expo-image-manipulator`) e patches exatos do Expo SDK 58 / React Native 0.88.2 | A06 |
| SAST | `oxlint --deny-warnings`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, ausência de logs, tipagem estrita pelo contrato, fronteiras entre módulos e ausência de ponto flutuante sobre dinheiro | A03, A05, A09 |
| Manifesto Android | `gradlew processReleaseMainManifest` | Conferência das permissões mescladas na release: `CAMERA` presente; `RECORD_AUDIO` e permissões de armazenamento ausentes | A05 |
| Testes de segurança | Suítes do backend e do app | Paridade de `acoes/` com rotas, escopo estrito de `pessoas/` por finalidade sem dados de contato, ausência de auditoria em leitura, isolamento de `tiposDeDecisao.ts`, limpeza de `cache/envios/` e `cache/anexos/` em todos os momentos, `isSensitive` no Pix sem leitura, marcação HTML como texto e ausência de logs | A01, A02, A03, A04 |
| Conferência no emulador | `adb shell run-as app.clubmanager` | Envio multipart real de foto pela câmera virtual com redução JPEG em `cache/envios/` e limpeza imediata da pasta após envio e após sair | A02, A04 |
| DAST | Não se aplica | Rotas novas são somente leitura e cobertas por testes de integração com banco real | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em mobile/
EXPO_OFFLINE=1 npx expo install --check
npm audit --audit-level=high
npm run verify

# manifesto da release (em mobile/android/)
.\gradlew.bat processReleaseMainManifest

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -la cache/envios cache/anexos
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 22 | Sem variação: as mesmas do A2, em ferramentas de teste e build |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Manifesto da release Android | Média | 0 | 0 | `CAMERA` presente; `RECORD_AUDIO` e armazenamento ausentes |
| Revisão por ameaça | Qualquer | 1 | 0 abertos; 1 aceito | Seção 5 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Envio multipart no cliente nativo do Expo SDK 58 | Achado no teste real no emulador: o `fetch` do SDK 58 recusava partes de `FormData` com `{ uri, name, type }`. Ajustado na fronteira `src/arquivos/comprovantes.ts` para enviar `name`, `type` e `bytes()` de `File`, preservando `Authorization`, `Cache-Control: no-store`, `401` e validação por assinatura de bytes na API | `src/telas/pagamentoDaCobranca.test.tsx`; prova real no emulador (`POST .../pagamentos/` `201`) |
| Limpeza de `cache/envios/` e `cache/anexos/` | Confirmada nos testes automatizados (trocar, remover, fechar/sair da tela, sair da sessão, `401` e abertura seguinte) e no emulador via `adb shell run-as app.clubmanager` | `src/telas/segurancaDasCobrancas.test.tsx`; inspeção `adb` |
| Isolamento de `src/financeiro/tiposDeDecisao.ts` | Exceção restrita em `codigo.test.js` vigiada por teste dedicado que confere ausência de imports, funções, `tem_cargo`, `.admin` e qualquer literal fora dos 6 tipos de decisão das cobranças (8 com os das entradas, § 22) | `src/telas/codigo.test.js`, `src/financeiro/tiposDeDecisao.test.js` |
| Visualizador do sistema para comprovante/recibo | Risco já aceito pelo dono em 2026-12-09 (revisão no A10) | Seção 1, ações |
| Aparelho físico e release instalada | Não conferidos nesta feature (A10 e A11) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/`; `npm run verify`, `EXPO_OFFLINE=1 npx expo install --check` e `npm audit --audit-level=high` (saída 0; 22 moderadas, as do A2) em `mobile/` |
| Testes de segurança e acessibilidade | `financeiro/tests/test_acoes_gerais_e_pessoas.py`; `src/telas/segurancaDasCobrancas.test.tsx`, `src/telas/acessibilidadeDasCobrancas.test.tsx`, `src/telas/codigo.test.js`, `src/financeiro/tiposDeDecisao.test.js` |
| Catálogo | `src/financeiro/textos.test.ts` |

## 22. Relatório de vulnerabilidades — A5 (entradas, recorrências e suspensões no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/entradas-recorrencias-e-suspensoes`: ampliação aditiva de `GET financeiro/acoes/`, finalidade `suspensao` em `GET financeiro/pessoas/` e `acoes` nos itens de recorrência e suspensão; no app, aba "Financeiro" com até cinco opções, entradas sem devedor (resumo, lista, detalhe, decisões, estorno e registro com foto, galeria ou arquivo), destino `entrada` na caixa e no push, recorrências e suspensões |
| Data da execução | 2026-12-10 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit --audit-level=high`, `EXPO_OFFLINE=1 npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência `adb run-as` no emulador |
| Especificação | ADR-004, ADR-022, ADR-025, ADR-026; RF-050, RF-064, RF-071, RF-072, RF-083, RF-160, RF-164, RF-170, RF-171, RN-011, RNF-12, RNF-16, RNF-17, RNF-18, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Comprovante de entrada copiado pelo visualizador do sistema (o mesmo risco já aceito pelo dono em 2026-12-09; revisão no A10) |

### 1. Contexto e escopo

O app passa a cobrir as três áreas restantes do financeiro do marco A5: entradas sem devedor, recorrências e
suspensões. No servidor, as mudanças são aditivas e só de leitura (`acoes/`, `pessoas/?finalidade=suspensao` e
o campo `acoes` nos itens), sem migração e sem afrouxar nenhuma regra de escrita. No app, nenhuma dependência
nova nem mudança no manifesto do Android: o comprovante de entrada reaproveita os módulos de câmera, galeria,
arquivo e cache privado das cobranças.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit --audit-level=high`; `EXPO_OFFLINE=1 npx expo install --check` | Nenhum pacote novo; versões do Expo SDK 58 conferidas | A06 |
| SAST | `oxlint --deny-warnings`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, ausência de logs, tipagem pelo contrato, fronteiras entre módulos (o domínio continua sem Django) e dinheiro só como texto | A03, A05, A09 |
| Testes de segurança | Suítes do backend e do app | Paridade de `acoes` com os comandos reais, escopo de `pessoas/?finalidade=suspensao` (só `id` e `nome`, lista vazia fora do escopo, sem auditoria), lista fechada de 8 tipos de decisão, limpeza de `cache/envios/` e `cache/anexos/`, `Authorization` e `no-store` nos pedidos, marcação como texto, ausência de logs e de "diretor" nos rótulos próprios | A01, A02, A03, A04 |
| Conferência no emulador | `adb shell run-as app.clubmanager` | Registro de entrada com foto da câmera virtual e pastas do cache privado inexistentes depois do envio, ao sair da tela e ao sair da sessão; recorrência e suspensão criadas, alteradas e encerradas pela API real | A02, A04 |
| DAST | Não se aplica | As rotas ampliadas são só de leitura e cobertas por testes de integração com banco real | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em mobile/
EXPO_OFFLINE=1 npx expo install --check
npm audit --audit-level=high
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -la cache/envios cache/anexos
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 22 | Sem variação: as mesmas do A2, em ferramentas de teste e build |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 1 | 0 abertos; 1 aceito | Seção 5 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| `acoes` de recorrência e suspensão sem consultas repetidas | Calculadas uma vez por listagem por funções puras do domínio, com paridade conferida contra os comandos reais | `financeiro/tests/test_acoes_gerais_e_pessoas.py` |
| Pessoas para suspensão | Só `id` e `nome`, ordem por nome, lista vazia a quem não pode suspender, sem auditoria; o filtro "Pessoa" das listas usa só os nomes já carregados | `financeiro/tests/test_acoes_gerais_e_pessoas.py`, `src/telas/recorrenciasLista.test.tsx`, `src/telas/suspensoesLista.test.tsx` |
| Limpeza de `cache/envios/` e `cache/anexos/` no comprovante de entrada | Confirmada nos testes (envio, troca, remoção, saída da tela, `401`, saída da sessão e abertura seguinte) e no emulador via `adb shell run-as app.clubmanager` | `src/telas/novaEntrada.test.tsx`, `src/telas/segurancaDasEntradas.test.tsx`; inspeção `adb` |
| Lista fechada de tipos de decisão | `src/financeiro/tiposDeDecisao.ts` com 8 literais, vigiado por teste próprio; nenhum código `modulo.acao` em outro arquivo do app | `src/financeiro/tiposDeDecisao.test.js`, `src/telas/codigo.test.js` |
| Visualizador do sistema para o comprovante de entrada | Mesmo risco já aceito pelo dono em 2026-12-09 (revisão no A10) | Seção 1, ações |
| Aparelho físico, release instalada e push real de entrada | Não conferidos nesta feature (A10 e A11); o destino `entrada` pelo push está coberto por teste | `src/telas/destinoDaEntrada.test.tsx` |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (2985 testes, cobertura 95,12%); `npm run verify` em `frontend/` e em `mobile/` (853 testes); `EXPO_OFFLINE=1 npx expo install --check` e `npm audit --audit-level=high` (saída 0; 22 moderadas, as do A2) em `mobile/` |
| Testes de segurança e acessibilidade | `financeiro/tests/test_acoes_gerais_e_pessoas.py`; `src/telas/segurancaDasEntradas.test.tsx`, `src/telas/acessibilidadeEntradasERecorrencias.test.tsx`, `src/telas/entradasERecorrenciasSemConexao.test.tsx`, `src/telas/codigo.test.js`, `src/financeiro/tiposDeDecisao.test.js` |
| Catálogo | `src/financeiro/textosEntradasRecorrencias.test.ts` |

## 23. Relatório de vulnerabilidades — A6 (saídas e lançamentos no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/saidas-e-lancamentos`: ampliação aditiva de `GET financeiro/acoes/` (`ver_saidas`, `ver_lancamentos`) e `complemento_a_enviar` no detalhe da saída; no app, as opções "Saídas" e "Lançamentos" na aba "Financeiro", lista e detalhe da saída, envio do recurso, prestação de contas e devolução da sobra com foto, galeria ou arquivo, devolução da prestação, liquidação, estorno, estornos registrados, lançamentos e destino `saida` na caixa e no push |
| Data da execução | 2026-12-11 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit --audit-level=high`, `EXPO_OFFLINE=1 npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência `adb run-as` no emulador |
| Especificação | ADR-004, ADR-022, ADR-025, ADR-026; RF-074 a RF-083, RF-104, RF-160, RF-165, RF-168, RF-170, RF-171, RN-011, RNF-12, RNF-16, RNF-17, RNF-18, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Comprovante de saída copiado pelo visualizador do sistema (o mesmo risco já aceito pelo dono em 2026-12-09; revisão no A10) |

### 1. Contexto e escopo

O app passa a cobrir as saídas, a prestação de contas e os lançamentos. No servidor, as mudanças são aditivas
e só de leitura (dois códigos em `acoes/` e um campo no detalhe da saída), sem migração e sem afrouxar nenhuma
regra de escrita: as seis ações da saída usam as rotas que o site já usa. No app, nenhuma dependência nova nem
mudança no manifesto do Android: os três comprovantes reaproveitam os módulos de câmera, galeria, arquivo e
cache privado das cobranças e das entradas.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit --audit-level=high`; `EXPO_OFFLINE=1 npx expo install --check` | Nenhum pacote novo; versões do Expo SDK 58 conferidas | A06 |
| SAST | `oxlint --deny-warnings`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, ausência de logs, tipagem pelo contrato, fronteiras entre módulos e dinheiro só como texto | A03, A05, A09 |
| Testes de segurança | Suítes do backend e do app | Paridade dos dois códigos com as rotas, sem auditoria; `complemento_a_enviar` igual ao que o envio aceita; lista fechada de 9 tipos de decisão; limpeza de `cache/envios/` e `cache/anexos/` nos três envios; `Authorization` e `no-store`; marcação como texto e ausência de logs | A01, A02, A03, A04 |
| Conferência no emulador | `adb shell run-as app.clubmanager` | Envio com foto da câmera virtual, prestação com PDF e devolução da sobra com foto; pastas do cache privado vazias depois do envio e inexistentes depois de sair da sessão | A02, A04 |
| DAST | Não se aplica | As rotas ampliadas são só de leitura e cobertas por testes de integração com banco real; as de escrita já existiam | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em mobile/
EXPO_OFFLINE=1 npx expo install --check
npm audit --audit-level=high
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -la cache/envios cache/anexos
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 22 | Sem variação: as mesmas do A2, em ferramentas de teste e build |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 1 | 0 abertos; 1 aceito | Seção 5 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Ações gerais das saídas e dos lançamentos | Só no servidor, pela mesma regra das rotas, sem auditoria e com lista vazia fora do escopo | `financeiro/tests/test_acoes_gerais_e_pessoas.py` |
| Complemento a enviar | Sem dado pessoal, o mais antigo aprovado sem envio, igual ao que `POST envios/` aceita em cada momento do ciclo | `financeiro/tests/test_complemento_a_enviar.py` |
| Limpeza de `cache/envios/` e `cache/anexos/` nos três comprovantes | Confirmada nos testes (envio, troca, remoção, fechar, sair da tela, `401`, saída da sessão) e no emulador via `adb shell run-as app.clubmanager` | `src/telas/segurancaDasSaidas.test.tsx`, `src/telas/enviarRecurso.test.tsx`, `src/telas/prestarContas.test.tsx`, `src/telas/devolverSobra.test.tsx`; inspeção `adb` |
| Lista fechada de tipos de decisão | `src/financeiro/tiposDeDecisao.ts` com 9 literais, vigiado por teste próprio; nenhum código `modulo.acao` em outro arquivo do app | `src/financeiro/tiposDeDecisao.test.js`, `src/telas/codigo.test.js` |
| Visualizador do sistema para os comprovantes de saída | Mesmo risco já aceito pelo dono em 2026-12-09 (revisão no A10) | Seção 1, ações |
| Aparelho físico, release instalada e push real de saída | Não conferidos nesta feature (A10 e A11); o destino `saida` pelo push está coberto por teste | `src/telas/destinoDaSaida.test.tsx` |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (2988 testes, cobertura 95,12%); `npm run verify` em `frontend/` (374 testes, sem mudança) e em `mobile/` (997 testes); `EXPO_OFFLINE=1 npx expo install --check` e `npm audit --audit-level=high` (saída 0; 22 moderadas, as do A2) em `mobile/` |
| Testes de segurança e acessibilidade | `financeiro/tests/test_acoes_gerais_e_pessoas.py`, `financeiro/tests/test_complemento_a_enviar.py`; `src/telas/segurancaDasSaidas.test.tsx`, `src/telas/acessibilidadeDasSaidas.test.tsx`, `src/telas/saidasSemConexao.test.tsx`, `src/telas/codigo.test.js`, `src/financeiro/tiposDeDecisao.test.js` |
| Catálogo | `src/financeiro/textosSaidasELancamentos.test.ts` |

## 24. Relatório de vulnerabilidades — A6 (formulário do gasto no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/formulario-do-gasto`: função pública `indicacao_de_aprovador` no motor; `pedir_gasto` em `GET financeiro/acoes/` e `precisa_indicar_aprovador` e `aprovadores_elegiveis` em `GET financeiro/referencias-gastos/`; no app, pedir gasto com itens, cotação por foto, galeria ou arquivo e aprovador indicado, pedir complemento no detalhe da saída, reenviar e editar a solicitação de gasto |
| Data da execução | 2026-12-11 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit --audit-level=high`, `EXPO_OFFLINE=1 npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência `adb run-as` no emulador |
| Especificação | ADR-003, ADR-004, ADR-022, ADR-025, ADR-026; RF-035, RF-039, RF-041, RF-073, RF-079, RF-163, RF-165, RF-170, RF-171, RN-007, RN-012, RNF-12, RNF-16, RNF-17, RNF-18, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Cotação copiada pelo visualizador do sistema (o mesmo risco já aceito pelo dono em 2026-12-09; revisão no A10) |

### 1. Contexto e escopo

O app passa a pedir gastos e complementos e a reenviar e editar a solicitação de gasto, com o mesmo
formulário. No servidor, as mudanças são aditivas e só de leitura: a função pública do motor responde, pelos
mesmos fatos do envio, se a indicação de aprovador é exigida e quem é elegível, e o financeiro só monta os
nomes; as rotas de escrita (gastos, cotações, complementos, reenviar e editar) já existiam e não mudam. No
app, nenhuma dependência nova nem mudança no manifesto do Android: a cotação reaproveita o componente de
comprovante.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit --audit-level=high`; `EXPO_OFFLINE=1 npx expo install --check` | Nenhum pacote novo; versões do Expo SDK 58 conferidas | A06 |
| SAST | `oxlint --deny-warnings`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, ausência de logs, tipagem pelo contrato, fronteiras entre módulos (`financeiro` só usa `aprovacoes.public`) e dinheiro só como texto | A03, A05, A09 |
| Testes de segurança | Suítes do backend e do app | Paridade de `pedir_gasto` com a rota e da indicação com o envio real, sem auditoria; lista de elegíveis só com `id` e `nome`; limpeza de `cache/envios/` na cotação; uma cotação por arquivo; `Authorization` e `no-store`; erros como texto | A01, A02, A03, A04 |
| Conferência no emulador | `adb shell run-as app.clubmanager` | Pedido com cotação pela câmera virtual; `cache/envios/` vazio depois do envio e as pastas do cache privado inexistentes depois de sair da sessão | A02, A04 |
| DAST | Não se aplica | As rotas ampliadas são só de leitura e cobertas por testes de integração com banco real; as de escrita já existiam | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em mobile/
EXPO_OFFLINE=1 npx expo install --check
npm audit --audit-level=high
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -la cache/envios cache/anexos
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 22 | Sem variação: as mesmas do A2, em ferramentas de teste e build |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 1 | 0 abertos; 1 aceito | Seção 5 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Ações gerais e indicação do aprovador | `pedir_gasto` pela mesma regra da rota; a exigência e os elegíveis pela regra do motor, iguais ao envio para cada perfil; nada auditado na leitura | `aprovacoes/tests/test_indicacao_de_aprovador.py`, `financeiro/tests/test_formulario_do_gasto_api.py` |
| Lista de elegíveis | Só `id` e `nome`, sem o próprio usuário, para quem lê a gestão | `financeiro/tests/test_formulario_do_gasto_api.py` |
| Limpeza de `cache/envios/` na cotação | Confirmada nos testes (envio, troca, remoção, fechar, sair da tela) e no emulador via `adb shell run-as app.clubmanager` | `src/telas/cotacaoDoGasto.test.tsx`, `src/telas/pedirComplemento.test.tsx`; inspeção `adb` |
| Cotação reaproveitada | Uma cotação por arquivo escolhido; trocar o arquivo envia de novo | `src/telas/cotacaoDoGasto.test.tsx`; log da API no emulador |
| Nenhum código de permissão ou cargo no app | `codigo.test.js` passa; `pedir_gasto` não tem ponto | `src/telas/codigo.test.js` |
| Visualizador do sistema para a cotação | Mesmo risco já aceito pelo dono em 2026-12-09 (revisão no A10) | Seção 1, ações |
| Aparelho físico, release instalada e auto-aprovação no emulador | Não conferidos nesta feature (A10 e A11); a auto-aprovação está coberta pelos testes do backend | `financeiro/tests/test_formulario_do_gasto_api.py` |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (3000 testes, cobertura 95,14%); `npm run verify` em `frontend/` (374 testes, sem mudança) e em `mobile/` (1059 testes); `EXPO_OFFLINE=1 npx expo install --check` e `npm audit --audit-level=high` (saída 0; 22 moderadas, as do A2) em `mobile/` |
| Testes de segurança e acessibilidade | `aprovacoes/tests/test_indicacao_de_aprovador.py`, `financeiro/tests/test_formulario_do_gasto_api.py`; `src/telas/cotacaoDoGasto.test.tsx`, `src/telas/aprovadorIndicado.test.tsx`, `src/telas/acessibilidadeDoFormularioDoGasto.test.tsx`, `src/telas/formularioDoGastoSemConexao.test.tsx`, `src/telas/codigo.test.js` |
| Catálogo | `src/financeiro/textosFormularioDoGasto.test.ts` |


## 25. Relatório de vulnerabilidades — A7 (eventos e calendário no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/eventos-e-calendario`: `GET eventos/acoes/` e, em `GET eventos/referencias/`, a exigência do aprovador indicado pela regra do motor com `aprovadores_elegiveis`; no app, a seção "Clube" no "Início", a agenda do mês, todos os eventos, o detalhe com as solicitações e a saída do orçamento, a presença, propor, editar, reabrir, confirmar a realização, cancelar, o orçamento com o formulário do gasto e a cotação por foto, galeria ou arquivo, o evento aberto pela notificação e o conteúdo do evento na solicitação |
| Data da execução | 2026-12-12 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit --audit-level=high`, `EXPO_OFFLINE=1 npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência `adb run-as` no emulador |
| Especificação | ADR-003, ADR-004, ADR-022, ADR-025, ADR-026; RF-035, RF-085 a RF-093, RF-129, RF-160, RF-166, RF-170, RF-171, RN-012, RN-020, RN-021, RNF-12, RNF-16, RNF-17, RNF-18, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Cotação copiada pelo visualizador do sistema (o mesmo risco já aceito pelo dono em 2026-12-09; revisão no A10) |

### 1. Contexto e escopo

O app passa a cobrir os eventos e o calendário. No servidor, as mudanças são aditivas e só de leitura, só no
módulo `eventos`: a rota de ações gerais e a exigência do aprovador indicado perguntada ao motor, no lugar do
cálculo próprio com a permissão de auto-aprovação; as rotas de escrita (propor, editar, reabrir, presença,
realizar, cancelar e orçamento) já existiam e não mudam. No app, nenhuma dependência nova nem mudança no
manifesto do Android: o orçamento reaproveita o formulário do gasto e o componente de comprovante.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit --audit-level=high`; `EXPO_OFFLINE=1 npx expo install --check` | Nenhum pacote novo; versões do Expo SDK 58 conferidas | A06 |
| SAST | `oxlint --deny-warnings`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, ausência de logs, tipagem pelo contrato, fronteiras entre módulos (`eventos` só usa `aprovacoes.public`) e datas só como texto | A03, A05, A09 |
| Testes de segurança | Suítes do backend e do app | Paridade de `ver_eventos` e `propor_evento` com as rotas e da indicação com o envio real, sem auditoria; lista de elegíveis só com `id` e `nome`; limpeza de `cache/envios/` na cotação do orçamento; uma cotação por arquivo; `Authorization` e `no-store`; textos da API como texto | A01, A02, A03, A04 |
| Conferência no emulador | `adb shell run-as app.clubmanager` | Orçamento com cotação pela câmera virtual; `cache/envios/` vazio depois do envio e as pastas do cache privado inexistentes depois de sair da sessão | A02, A04 |
| DAST | Não se aplica | As rotas ampliadas são só de leitura e cobertas por testes de integração com banco real; as de escrita já existiam | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em mobile/
EXPO_OFFLINE=1 npx expo install --check
npm audit --audit-level=high
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -la cache/envios cache/anexos
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 22 | Sem variação: as mesmas do A2, em ferramentas de teste e build |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 1 | 0 abertos; 1 aceito | Seção 5 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Ações gerais e indicação do aprovador | `ver_eventos` e `propor_evento` pelas mesmas conferências das rotas; a exigência e os elegíveis pela regra do motor, iguais ao envio para cada perfil; nada auditado na leitura | `eventos/tests/test_acoes_gerais_e_indicacao.py` |
| Lista de elegíveis | Só `id` e `nome`, sem o próprio usuário, para quem lê a gestão; `aprovadores_eventos` do site sem mudança | `eventos/tests/test_acoes_gerais_e_indicacao.py`; no emulador, a lista sem o próprio usuário e o `422` sem a escolha |
| Limpeza de `cache/envios/` na cotação do orçamento | Confirmada nos testes (envio, remoção, fechar) e no emulador via `adb shell run-as app.clubmanager` | `src/telas/orcamentoDoEvento.test.tsx`; inspeção `adb` |
| Cotação reaproveitada | Uma cotação por arquivo escolhido numa nova tentativa | `src/telas/orcamentoDoEvento.test.tsx`; log da API no emulador (`cotacoes` antes de `orcamento`) |
| Data e hora sem deslocamento | Dia e hora recortados do texto; enviados sem fuso; no emulador, "9:00" gravado como 09:00 no fuso do clube | `src/formatos/dataDoEvento.test.ts`, `src/telas/calendarioDeEventos.test.tsx` |
| Nenhum código de permissão ou cargo no app | `codigo.test.js` passa; os códigos novos não têm ponto | `src/telas/codigo.test.js` |
| Visualizador do sistema para a cotação | Mesmo risco já aceito pelo dono em 2026-12-09 (revisão no A10) | Seção 1, ações |
| Push real de evento, link a frio no build de release e aparelho físico | Não conferidos nesta feature (A10 e A11); o toque no push e o "Voltar" sem histórico estão cobertos por teste | `src/telas/destinoDoEvento.test.tsx`, `src/telas/voltarEHojeNosEventos.test.tsx` |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (3006 testes, cobertura 95,15%); `npm run verify` em `frontend/` (381 testes, sem mudança) e em `mobile/` (1247 testes, cobertura 95,29%); `EXPO_OFFLINE=1 npx expo install --check` e `npm audit --audit-level=high` (saída 0; 22 moderadas, as do A2) em `mobile/` |
| Testes de segurança e acessibilidade | `eventos/tests/test_acoes_gerais_e_indicacao.py`; `src/telas/orcamentoDoEvento.test.tsx`, `src/telas/proporEvento.test.tsx`, `src/telas/eventosSemConexao.test.tsx`, `src/telas/acessibilidadeDosEventos.test.tsx`, `src/telas/voltarEHojeNosEventos.test.tsx`, `src/telas/codigo.test.js` |
| Catálogo | `src/eventos/textosEventos.test.ts` |

## 26. Relatório de vulnerabilidades — A7 (documentos e atas no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/documentos-e-atas`: `GET comunicacao/acoes/` (`ver_documentos`, `enviar_documento`, `registrar_ata`); no app, a entrada "Documentos" na seção "Clube", a lista com filtros, o detalhe com as versões e os comunicados que indexam, a abertura de qualquer versão no visualizador do sistema, enviar documento, registrar ata, nova versão, arquivar e desarquivar |
| Data da execução | 2026-12-18 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit --audit-level=high`, `EXPO_OFFLINE=1 npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência `adb run-as` no emulador |
| Especificação | ADR-004, ADR-014, ADR-025, ADR-026; RF-098, RF-099, RF-139, RF-140, RF-167, RF-170, RF-171, RN-013, RN-014, RNF-07, RNF-12, RNF-16, RNF-17, RNF-18, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Arquivo copiado pelo visualizador do sistema (o mesmo risco já aceito pelo dono em 2026-12-09; revisão no A10) |

### 1. Contexto e escopo

O app passa a cobrir os documentos e as atas. No servidor, a mudança é aditiva e só de leitura, só no módulo
`comunicacao`: a rota de ações gerais; as rotas de documentos, atas, versões, arquivar e desarquivar já
existiam e não mudam. No app, nenhuma dependência nova nem mudança no manifesto do Android: o envio
reaproveita o componente de comprovante, e a abertura reaproveita o caminho dos anexos.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit --audit-level=high`; `EXPO_OFFLINE=1 npx expo install --check` | Nenhum pacote novo; versões do Expo SDK 58 conferidas | A06 |
| SAST | `oxlint --deny-warnings`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, ausência de logs, tipagem pelo contrato, fronteiras entre módulos (`comunicacao` não importa módulo novo) e datas só como texto | A03, A05, A09 |
| Testes de segurança | Suítes do backend e do app | Paridade de `acoes/` com as rotas, sem auditoria; limpeza de `cache/envios/` nos três envios; arquivo aberto só em `cache/anexos/` com nome opaco; `Authorization` e `no-store`; nada de nome de arquivo ou token no log; textos da API como texto | A01, A02, A03, A04, A09 |
| Conferência no emulador | `adb shell run-as app.clubmanager` | Envio com foto da câmera virtual, com arquivo e com galeria; `cache/envios/` vazio depois do envio e de fechar o formulário; as pastas do cache privado inexistentes depois de sair da sessão | A02, A04 |
| DAST | Não se aplica | A rota ampliada é só de leitura e coberta por testes de integração com banco real; as de escrita já existiam | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em mobile/
EXPO_OFFLINE=1 npx expo install --check
npm audit --audit-level=high
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -la cache/envios cache/anexos
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 22 | Sem variação: as mesmas do A2, em ferramentas de teste e build |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 1 | 0 abertos; 1 aceito | Seção 5 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Ações gerais | `ver_documentos`, `enviar_documento` e `registrar_ata` pelas mesmas conferências das rotas; lista vazia ao usuário sem cargo e `401` ao anônimo; nada auditado na leitura | `comunicacao/tests/test_acoes_gerais.py`; no emulador, `GET comunicacao/acoes/` com a lista vazia ao usuário sem cargo |
| Botões de cada documento | Só os de `acoes`, na ordem da API; código desconhecido não ganha botão | `src/telas/detalheDoDocumento.test.tsx` |
| Limpeza de `cache/envios/` | Confirmada nos testes (envio, remover, trocar, fechar, sair) para documento, ata e nova versão e no emulador (envio e fechar o formulário) | `src/telas/segurancaDosDocumentos.test.tsx`; inspeção `adb` |
| Arquivo aberto | Só em `cache/anexos/`, com nome opaco, com o tipo da resposta; as duas rotas de download com token e `no-store`; no emulador, a cópia baixada tinha os mesmos bytes da enviada | `src/telas/abrirVersaoDoDocumento.test.tsx`; inspeção `adb` |
| Aviso de dado pessoal | O do site, palavra por palavra, antes do arquivo nas duas telas de envio | `src/documentos/textosDocumentos.test.ts`, `src/telas/enviarDocumento.test.tsx` |
| Nenhum código de permissão ou cargo no app | `codigo.test.js` passa; os códigos novos não têm ponto | `src/telas/codigo.test.js` |
| Nada no log | Nenhum `console` chamado com nome de arquivo, título ou token nos fluxos de abrir | `src/telas/segurancaDosDocumentos.test.tsx` |
| Visualizador do sistema | Mesmo risco já aceito pelo dono em 2026-12-09 (revisão no A10) | Seção 1, ações |
| Aparelho físico, push e build de release | Não conferidos nesta feature (A10 e A11) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (3014 testes, cobertura 95,15%); `npm run verify` em `frontend/` (385 testes, sem mudança) e em `mobile/` (1379 testes, cobertura 95,57%); `EXPO_OFFLINE=1 npx expo install --check` e `npm audit --audit-level=high` (saída 0) em `mobile/` |
| Testes de segurança e acessibilidade | `comunicacao/tests/test_acoes_gerais.py`; `src/telas/segurancaDosDocumentos.test.tsx`, `src/telas/documentosSemConexao.test.tsx`, `src/telas/acessibilidadeDosDocumentos.test.tsx`, `src/telas/enviarDocumento.test.tsx`, `src/telas/codigo.test.js` |
| Catálogo | `src/documentos/textosDocumentos.test.ts` |

## 27. Relatório de vulnerabilidades — A7 (feed e comunicados no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/feed-e-comunicados`: `GET comunicacao/acoes/` com `ver_feed`, `publicar_comunicado` e `ver_despublicados`; no app, a entrada "Feed" na seção "Clube", o feed com fixados, o detalhe com documentos vinculados, reações, quem reagiu e comentários, publicar e editar, fixar, desafixar, despublicar, republicar, os despublicados, a moderação de comentários, o destino `comunicado` das notificações e os títulos de "Comunicados que indexam" |
| Data da execução | 2026-12-18 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit --audit-level=high`, `EXPO_OFFLINE=1 npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência `adb run-as` no emulador |
| Especificação | ADR-004, ADR-025, ADR-026; RF-094 a RF-097, RF-132 a RF-138, RF-160, RF-167, RF-171, RN-014, RNF-07, RNF-12, RNF-16, RNF-17, RNF-18, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Nenhum |

### 1. Contexto e escopo

O app passa a cobrir o feed e os comunicados. No servidor, a mudança é aditiva e só de leitura, só no módulo
`comunicacao`: três códigos novos na rota de ações gerais, pela mesma função de decisão das rotas; as rotas
de comunicados, reações e comentários já existiam e não mudam. No app, nenhuma dependência nova, nenhum
arquivo no aparelho e nenhuma mudança no manifesto do Android: o texto, os nomes e as listas ficam só em
memória.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit --audit-level=high`; `EXPO_OFFLINE=1 npx expo install --check` | Nenhum pacote novo; versões do Expo SDK 58 conferidas | A06 |
| SAST | `oxlint --deny-warnings`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, ausência de logs, tipagem pelo contrato, fronteiras entre módulos (`comunicacao` não importa módulo novo) e datas só como texto | A03, A05, A09 |
| Testes de segurança | Suítes do backend e do app | Paridade de `acoes/` com as rotas, sem auditoria; texto livre só como texto; a comparação do autor do comentário só escolhe a forma do botão; `Authorization` e `no-store`; nada de texto de comunicado, comentário ou nome no log; nenhum arquivo gravado | A01, A02, A03, A04, A09 |
| Conferência no emulador | `adb shell run-as app.clubmanager` | O texto com `<b>` aparece como texto; depois dos fluxos e de sair da sessão, o cache privado sem pasta nova da feature | A02, A04 |
| DAST | Não se aplica | A rota ampliada é só de leitura e coberta por testes de integração com banco real; as de escrita já existiam | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em mobile/
EXPO_OFFLINE=1 npx expo install --check
npm audit --audit-level=high
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -la cache
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit --audit-level=high`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 22 | Sem variação: as mesmas do A2, em ferramentas de teste e build |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 0 | 0 | Seção 5 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Ações gerais | `ver_feed`, `publicar_comunicado` e `ver_despublicados` pelas mesmas conferências das rotas; o admin recebe os seis códigos; lista vazia ao usuário sem cargo e `401` ao anônimo; nada auditado na leitura | `comunicacao/tests/test_acoes_gerais_do_feed.py`; no emulador, o usuário sem cargo sem "Feed" e o leitor sem "Publicar comunicado" nem "Despublicados" |
| Botões de cada comunicado e comentário | Só os de `acoes`, na ordem da API; código desconhecido não ganha botão | `src/telas/detalheDoComunicado.test.tsx`, `src/telas/moderacaoDeComentarios.test.tsx` |
| Comparação do autor do comentário | Só escolhe a forma do botão "Ocultar" quando `acoes` já traz `ocultar_comentario`; o botão não nasce nem some por ela | `src/telas/moderacaoDeComentarios.test.tsx` |
| Texto livre | Título, texto, comentário, motivo e nomes só como texto, na lista, no detalhe e nos comentários; no emulador, `<b>negrito?</b>` apareceu como texto | `src/telas/segurancaDoFeed.test.tsx`; inspeção no emulador |
| Nada no log nem em disco | Nenhum `console` chamado com título, texto, comentário ou nome; nenhum arquivo gravado; o cache privado sem pasta nova depois dos fluxos e de sair | `src/telas/segurancaDoFeed.test.tsx`; inspeção `adb` |
| Token e `no-store` | Todo pedido da comunicação leva `Authorization` e `Cache-Control: no-store` | `src/telas/segurancaDoFeed.test.tsx` |
| Nenhum código de permissão ou cargo no app | `codigo.test.js` passa; os códigos novos não têm ponto | `src/telas/codigo.test.js` |
| Nada apagado | O app não tem ação de apagar; despublicar exige motivo e ocultar mantém o comentário | `src/telas/acoesDoComunicado.test.tsx`, `src/telas/moderacaoDeComentarios.test.tsx` |
| Aparelho físico, push e build de release | Não conferidos nesta feature (A10 e A11) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (3018 testes, cobertura 95,16%); `npm run verify` em `frontend/` (387 testes, sem mudança) e em `mobile/` (1556 testes, cobertura 95,89%); `EXPO_OFFLINE=1 npx expo install --check` e `npm audit --audit-level=high` (saída 0) em `mobile/` |
| Testes de segurança e acessibilidade | `comunicacao/tests/test_acoes_gerais_do_feed.py`; `src/telas/segurancaDoFeed.test.tsx`, `src/telas/feedSemConexao.test.tsx`, `src/telas/acessibilidadeDoFeed.test.tsx`, `src/telas/moderacaoDeComentarios.test.tsx`, `src/telas/codigo.test.js` |
| Catálogo | `src/comunicados/textosComunicados.test.ts` |

## 28. Relatório de vulnerabilidades — A8 (dashboard e perfil no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/dashboard-e-perfil`: o contrato do `tipo` e a `proporcao` em `GET relatorios/dashboard/`; no app, o painel completo e o básico no "Início", os atalhos com filtro e "Meu perfil" |
| Data da execução | 2026-12-19 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit`, `npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência `adb run-as` no emulador |
| Especificação | ADR-025, ADR-026; RF-100, RF-167, RF-168, RF-171, RN-008, RNF-16, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Nenhum |

### 1. Contexto e escopo

No servidor, a mudança é aditiva e só de leitura, só no módulo `relatorios`: o nome certo do `tipo` no
contrato e a proporção dos dois gráficos. No app, o painel e o perfil próprio, com uma dependência nova
(`react-native-svg` 15.16.0, MIT), sem permissão nova no manifesto e sem arquivo no aparelho.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit`; `npx expo install --check`; licença conferida com `npm view` | A dependência nova e as versões do Expo SDK 58 | A06 |
| SAST | `oxlint`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, tipagem pelo contrato, fronteiras entre módulos | A03, A05, A09 |
| Testes de segurança | Suítes do backend e do app | Painel por perfil de acesso; só o próprio perfil; `Authorization` e `no-store`; nada no log nem guardado; nenhuma conta com dinheiro no app | A01, A02, A04, A09 |
| Conferência no emulador | `adb shell run-as app.clubmanager` | Cache privado antes, depois do roteiro e depois de sair da sessão | A02, A04 |
| DAST | Não se aplica | A mudança na API é só de leitura e coberta por testes de integração com banco real | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em mobile/
npx expo install --check
npm audit
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -R cache
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 22 | 25 | Três a mais com `react-native-svg`, `css-select` e `css-what` |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 0 | 0 | Seção 5 |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Painel por perfil de acesso | O usuário sem cargo recebe só o básico, decidido pela API | `src/telas/painelBasico.test.tsx`; no emulador |
| Só o próprio perfil | Quatro rotas, nenhuma com o ID de outro usuário | `src/telas/segurancaDoPainelEDoPerfil.test.tsx` |
| Token, `no-store`, log e armazenamento | Pedidos com token; nada no `console` nem guardado | `src/telas/segurancaDoPainelEDoPerfil.test.tsx` |
| Aparelho | O cache privado igual antes, depois do roteiro e depois de sair | inspeção `adb` |
| Versões do Expo | `expo`, `expo-dev-client`, `expo-file-system`, `expo-notifications`, `expo-router` e `jest-expo` com patch mais novo que o instalado; já era assim antes da feature | `npx expo install --check`; atualização num checkpoint planejado |
| Manifesto da biblioteca | `react-native-svg` não declara permissão | manifesto do pacote |
| Aparelho físico, leitor de tela e build de release | Não conferidos nesta feature (A10 e A11) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (3040 testes, cobertura 95,17%); `npm run verify` em `frontend/` (387 testes, sem mudança) e em `mobile/` (1631 testes, cobertura de linhas 97,07%); `npm audit` em `mobile/` (nenhuma alta ou crítica) |
| Testes de segurança e acessibilidade | `relatorios/tests/test_contrato_e_proporcao_do_painel.py`; `src/telas/segurancaDoPainelEDoPerfil.test.tsx`, `src/telas/acessibilidadeDoPainelEDoPerfil.test.tsx`, `src/telas/perfilSemConexao.test.tsx`, `src/telas/painelSemConexao.test.tsx`, `src/telas/codigo.test.js`, `src/telas/codigoDoPainel.test.js` |

## 29. Relatório de vulnerabilidades — A8 (relatórios no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/relatorios`: o campo `acoes` de cada pedido e a rota `POST relatorios/pedidos/{id}/repetir/`; no app, a tela "Relatórios" (pedir, acompanhar, abrir PDF, CSV e ZIP, pedir de novo) e o destino do aviso |
| Data da execução | 2026-12-19 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit`, `npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência `adb run-as` no emulador |
| Especificação | ADR-019, ADR-020, ADR-025, ADR-026; RF-105 a RF-111, RF-144, RF-146, RF-168, RF-171, RNF-16, RNF-17, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Um risco: o aplicativo que abre o arquivo pode guardar uma cópia (seção 5) |

### 1. Contexto e escopo

No servidor, a mudança é pequena e fica no módulo `relatorios`: cada pedido passa a dizer o que se pode fazer
com ele, e uma rota de escrita nova repete um pedido próprio. No app, a tela de relatórios, sem dependência
nova e sem permissão nova no manifesto. O arquivo aberto passa pelo cache privado, como os demais anexos,
agora também em CSV e ZIP, com dados financeiros e pessoais de várias pessoas.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit`; `npx expo install --check` | Os pacotes do app; nenhum pacote novo | A06 |
| SAST | `oxlint`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, tipagem pelo contrato, fronteiras entre módulos | A03, A05, A09 |
| Testes de segurança | Suítes do backend e do app | Pedido só próprio; permissão do tipo conferida ao pedir, repetir e baixar; limite de três em andamento; auditoria; arquivo apagado no fim da sessão | A01, A02, A04, A09 |
| Conferência no emulador | `adb shell run-as app.clubmanager` | Cache privado com o arquivo aberto e depois de sair da sessão | A02, A04 |
| DAST | Não se aplica | A rota nova é coberta por testes de integração com banco real | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em mobile/
npx expo install --check
npm audit
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -R cache
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit`) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit`) | Moderada | 25 | 25 | — |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Revisão por ameaça | Qualquer | 0 | 0 | Um risco aceito (seção 5) |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Repetir só o próprio pedido | Pedido de outro ou inexistente é `403`, até para o admin; sem sessão é `401` | `relatorios/tests/test_repetir_pedido.py` |
| Permissão ao repetir | A do tipo é conferida de novo; sem cargo, só "Meus dados" | `relatorios/tests/test_repetir_pedido.py` |
| Abuso e auditoria | O limite de três em andamento vale para o pedido repetido, e ele é auditado | `relatorios/tests/test_repetir_pedido.py` |
| Botões decididos no servidor | "Abrir" e "Pedir de novo" seguem só o `acoes` do pedido (ADR-026) | `relatorios/tests/test_acoes_do_pedido.py`; `src/telas/meusRelatorios.test.tsx`, `src/telas/pedirRelatorioDeNovo.test.tsx` |
| Arquivo no aparelho | Cache privado com nome opaco; apagado ao sair, em `401` e na abertura seguinte; o que chega depois do fim da sessão é descartado | `src/telas/segurancaDosRelatorios.test.tsx`; no emulador |
| "Meus dados" | O app avisa da cópia e pergunta antes de baixar | `src/telas/meusDadosNoRelatorio.test.tsx`; no emulador |
| CSV aberto em planilha | A neutralização de fórmulas é do servidor | `relatorios/tests/test_escritores.py` |
| **Risco aceito: cópia fora do app** | O visualizador dá leitura a todos os aplicativos capazes de abrir o tipo, agora também CSV e ZIP; a cópia que um deles guardar não é apagada pelo app nem pela expiração de 7 dias | Aceito pelo dono em 2026-12-19, com revisão no A10 |
| Abertura em aparelho real | No emulador, o PDF abre; não há aplicativo para CSV nem ZIP, e a tela avisa | A10 |
| D-38 e D-44 (anexo que não abria no emulador) | Com a gravação esperada antes de chamar o visualizador, o PDF e o comprovante abriram no emulador; a causa não foi isolada | Observação para a auditoria do A10; os débitos seguem abertos |
| Versões do Expo | `expo`, `expo-dev-client`, `expo-file-system`, `expo-notifications`, `expo-router` e `jest-expo` com patch mais novo que o instalado; já era assim antes da feature | `npx expo install --check`; atualização num checkpoint planejado |
| Aparelho físico, leitor de tela e build de release | Não conferidos nesta feature (A10 e A11) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (3070 testes, cobertura 95,18%); `npm run verify` em `frontend/` (387 testes, sem mudança) e em `mobile/` (1716 testes, cobertura de linhas 97,13%); `npm audit` em `mobile/` (nenhuma alta ou crítica) |
| Testes de segurança e acessibilidade | `relatorios/tests/test_repetir_pedido.py`, `relatorios/tests/test_acoes_do_pedido.py`; `src/telas/segurancaDosRelatorios.test.tsx`, `src/telas/acessibilidadeDosRelatorios.test.tsx`, `src/telas/relatoriosSemConexao.test.tsx`, `src/telas/codigo.test.js` |

## 30. Relatório de vulnerabilidades — A9 (usuários e convites no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/usuarios-e-convites`: ações gerais e ações por item de usuários e convites na API; no app, "Administração", convites, usuários, histórico, perfil de outro usuário e "Meus aparelhos"; no site, as sessões do aplicativo |
| Data da execução | 2026-12-19 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit`, `npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings` (com `no-console`), `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência `adb run-as` no emulador |
| Especificação | ADR-023, ADR-025, ADR-026; RF-101, RF-142, RF-151, RF-152, RF-169, RF-171, RN-028, RNF-16, RNF-17, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Um risco: ações de administração no celular só com a confirmação em diálogo (seção 5) |

### 1. Contexto e escopo

No servidor, os itens de usuário e de convite passam a dizer o que se pode fazer com eles, e o aviso de novo
diretor passa a ter destino. No app, as telas do admin, sem dependência nova e sem permissão nova no
manifesto. As rotas de sessão do aplicativo já existiam desde o A1.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit`; `npx expo install --check` | Os pacotes do app e do site; nenhum pacote novo | A06 |
| SAST | `oxlint`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, tipagem pelo contrato, fronteiras entre módulos | A03, A05, A09 |
| Testes de segurança | Suítes do backend, do site e do app | Ações por papel, link do convite, dado só em memória, consulta de perfil com aviso, encerramento de sessões | A01, A02, A04, A07, A09 |
| Conferência no emulador | `adb shell run-as app.clubmanager` | Cache privado depois de usar as telas e de sair | A02, A04 |
| DAST | Não se aplica | As mudanças na API são cobertas por testes de integração com banco real | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em frontend/
npm run verify
npm audit

# em mobile/
npx expo install --check
npm audit
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -R cache
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit` no app) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit` no app) | Moderada | 25 | 25 | — |
| SCA (`npm audit` no site) | Qualquer | 0 | 0 | — |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Prova no emulador | Funcional | 1 | 0 | A lista de aparelhos era recarregada ao desativar o usuário |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Ações decididas no servidor | O app mostra só o `acoes` de cada item; código desconhecido não vira botão | `acesso/tests/test_acoes_dos_itens.py`; `src/telas/acoesDoUsuario.test.tsx`; no emulador |
| Quem só gera convites | "Administração" mostra só "Convites" | `src/telas/administracaoEmMais.test.tsx`; no emulador |
| Desativar o usuário | As sessões do aplicativo passam a `401` e a lista de aparelhos fica vazia | `src/telas/aparelhosDepoisDeDesativar.test.tsx`; no emulador |
| Encerrar sessões | Uma, todas e "Sair de todos os aparelhos": o token encerrado recebe `401`, o outro segue | `src/telas/meusAparelhos.test.tsx`; no emulador |
| Perfil de outro usuário | "Cancelar" não gera registro; a consulta gera um `PERFIL_CONSULTADO` por seção; voltar do segundo plano não gera outro | `src/telas/perfilDeOutroUsuario.test.tsx`; no emulador |
| Arquivo no aparelho | Depois de sair, o cache tem só o escudo e a imagem padrão, públicos, e a fonte; nenhum dado pessoal | `adb run-as` no emulador |
| **Risco aceito: celular desbloqueado** | O admin desativa usuário, dá o papel de admin e concede permissão pelo celular só com a confirmação em diálogo | Aceito pelo dono em 2026-12-19, com revisão no A10 (biometria ou reautenticação) |
| Folha de compartilhamento do convite | Não conferida no emulador, para não capturar o link | A10 |
| Versões do Expo | Seis pacotes com versão de correção mais nova que a instalada | Débito D-58 |
| Aparelho físico, leitor de tela, iOS e build de release | Não conferidos nesta feature (A10 e A11) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (3108 testes, cobertura 95,20%); `npm run verify` em `frontend/` (402 testes; um estourou o tempo e o arquivo passou sozinho) e em `mobile/` (1802 testes, cobertura de linhas 97,19%); `npm audit` sem alta nem crítica no app e no site |
| Testes de segurança e acessibilidade | `acesso/tests/test_acoes_dos_itens.py`, `notificacoes/tests/test_tipos_dos_avisos_de_usuario.py`; `src/telas/segurancaDeUsuariosEConvites.test.tsx`, `src/telas/acessibilidadeDeUsuariosEConvites.test.tsx`, `src/telas/usuariosSemConexao.test.tsx`, `src/telas/codigo.test.js`; `frontend/src/aparelhos.test.tsx` |

## 31. Relatório de vulnerabilidades — A9 (classificação e permissões no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/classificacao-e-permissoes`: ações gerais, referências, acesso total e `acoes` por item em `permissoes` na API; no app, "Cargos", "Setores", "Permissões" e a classificação e as permissões na tela do usuário |
| Data da execução | 2026-12-20 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit`, `npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings`, `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência no emulador |
| Especificação | ADR-025, ADR-026; RF-169, RF-171, RNF-07, RNF-16, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Um risco: conceder acesso no celular só com a confirmação em diálogo (seção 5) |

### 1. Contexto e escopo

No servidor, rotas e campos aditivos em `permissoes`, só para o admin no que escreve ou lista pessoas. No app,
três telas e duas seções na tela do usuário, sem dependência nova, sem migração e sem permissão nova no
manifesto.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit`; `npx expo install --check` | Os pacotes do app e do site; nenhum pacote novo | A06 |
| SAST | `oxlint`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, tipagem pelo contrato, fronteiras entre módulos | A03, A05, A09 |
| Testes de segurança | Suítes do backend, do site e do app | Ações por papel, paridade com as rotas, projeção das referências, dado só em memória | A01, A04, A07, A09 |
| Conferência no emulador | Aplicativo de desenvolvimento | Fluxos do admin e das contas sem acesso | A01, A04 |
| DAST | Não se aplica | As mudanças na API são cobertas por testes de integração com banco real | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em frontend/
npm run verify
npm audit

# em mobile/
npx expo install --check
npm audit
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -R cache
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit` no app) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit` no app) | Moderada | 25 | 25 | — |
| SCA (`npm audit` no site) | Qualquer | 0 | 0 | — |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Prova no emulador | Funcional | 2 | 0 | Setor inativo era escondido e caixa desabilitada não parecia desabilitada |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Administração só do admin | Acesso total e diretor não veem "Cargos", "Setores" nem "Permissões" | `permissoes/tests/test_acoes_e_acesso_total.py`; `src/telas/permissoesEmMais.test.tsx`; no emulador |
| Acesso total só a uma pessoa | A concessão a um cargo é recusada pela API | `src/telas/permissoesDoAdmin.test.tsx`; no emulador |
| Toda mudança de acesso confirmada | Conceder, revogar, acesso total e classificação pedem confirmação | `src/telas/permissoesNoUsuario.test.tsx`; no emulador |
| Origens das permissões | Setor e acesso total aparecem juntos, e a revogação volta ao estado anterior | `src/telas/permissoesNoUsuario.test.tsx`; no emulador |
| Nada no aparelho | O cache tem os mesmos arquivos depois do uso e depois de sair: diário HTTP vazio, imagens e uma fonte, sem conta de teste | `src/telas/segurancaDePermissoes.test.tsx`; no emulador |
| Sem conexão nada é gravado | Criar, salvar, desativar, reativar, salvar a classificação, conceder, revogar e acesso total ficam bloqueados | `src/telas/permissoesSemConexao.test.tsx`; no emulador |
| **Risco aceito: celular desbloqueado** | O admin concede acesso total e classifica contas só com a confirmação em diálogo | Aceito pelo dono em 2026-12-19, com revisão no A10 (biometria ou reautenticação) |
| Aparelho físico, leitor de tela, iOS e build de release | Não conferidos nesta feature (A10 e A11) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (3154 testes, cobertura 95,22%); `npm run verify` em `frontend/` (402 testes; dois estouraram o tempo e os arquivos passaram sozinhos) e em `mobile/` (1894 testes, cobertura de linhas 97,32%); `npm audit` sem alta nem crítica no app e no site |
| Testes de segurança e acessibilidade | `permissoes/tests/test_acoes_gerais.py`, `permissoes/tests/test_referencias.py`, `permissoes/tests/test_acoes_e_acesso_total.py`; `src/telas/segurancaDePermissoes.test.tsx`, `src/telas/acessibilidadeDePermissoes.test.tsx`, `src/telas/permissoesSemConexao.test.tsx`, `src/telas/codigo.test.js` |

## 32. Relatório de vulnerabilidades — A9 (catálogos do clube no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/catalogos-do-clube`: ações de gestão e `acoes` por item dos cinco catálogos na API; no app, motivos de decisão, categorias financeiras, de evento e de documento e chaves Pix |
| Data da execução | 2026-12-20 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit`, `npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings`, `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência no emulador |
| Especificação | ADR-025, ADR-026; RF-169, RF-171, RN-003, RNF-07, RNF-16, RNF-17, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Um risco: desativar catálogos e trocar a chave Pix padrão no celular só com a confirmação em diálogo (seção 5) |

### 1. Contexto e escopo

No servidor, campos aditivos em quatro módulos, só para o admin no que escreve. No app, cinco telas sobre as
abas, abertas de "Mais", sem dependência nova, sem migração e sem permissão nova no manifesto.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit`; `npx expo install --check` | Os pacotes do app e do site; nenhum pacote novo | A06 |
| SAST | `oxlint`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, tipagem pelo contrato, fronteiras entre módulos | A03, A05, A09 |
| Testes de segurança | Suítes do backend, do site e do app | Ações por papel, paridade com as rotas, dado só em memória, recusa e fim de sessão | A01, A04, A07, A09 |
| Conferência no emulador | Aplicativo de desenvolvimento | Fluxos do admin e das contas sem acesso, `403`, `401`, sem rede e cache | A01, A04, A07 |
| DAST | Não se aplica | As mudanças na API são cobertas por testes de integração com banco real | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em frontend/
npm run verify
npm audit

# em mobile/
npx expo install --check
npm audit
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -la cache
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit` no app) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit` no app) | Moderada | 25 | 25 | — |
| SCA (`npm audit` no site) | Qualquer | 0 | 0 | — |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Prova no emulador | Funcional | 0 | 0 | — |

As versões de correção que o Expo aponta continuam no débito D-58.

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Catálogos só do admin | Diretor com cargo e acesso total não veem as cinco entradas | Testes de paridade dos quatro módulos; `src/telas/catalogosEmMais.test.tsx`; no emulador |
| Perda do papel no meio do uso | A escrita é recusada com a mensagem da API, e só as ações daquele módulo são perguntadas de novo | `src/telas/segurancaDeCatalogos.test.tsx`; no emulador |
| Sessão encerrada no meio do uso | O app apaga o token e os dados e volta à entrada | `src/telas/segurancaDeCatalogos.test.tsx`; no emulador |
| CPF como chave Pix | Aviso de LGPD no cadastro e na edição; valor inválido é recusado pela API | `src/telas/chavesPix.test.tsx`; no emulador |
| Troca da chave padrão confirmada | Marcar padrão e desativar pedem confirmação, com texto próprio para a padrão | `src/telas/chavesPix.test.tsx`; no emulador |
| Nada no aparelho | O cache tem os mesmos arquivos antes, depois do uso, depois do `401` e depois de sair: diário HTTP vazio, imagens e uma fonte, sem conta nem chave de teste | `src/telas/segurancaDeCatalogos.test.tsx`; no emulador |
| Sem conexão nada é gravado | Criar, salvar, desativar, reativar, cadastrar e marcar padrão ficam bloqueados nas cinco telas | `src/telas/catalogosSemConexao.test.tsx`; no emulador |
| **Risco aceito: celular desbloqueado** | O admin desativa catálogos e troca a chave Pix padrão só com a confirmação em diálogo | Aceito pelo dono em 2026-12-19, com revisão no A10 (biometria ou reautenticação) |
| Aparelho físico, leitor de tela, iOS e build de release | Não conferidos nesta feature (A10 e A11) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (3208 testes, cobertura 95,40%); `npm run verify` em `frontend/` (402 testes) e em `mobile/` (2003 testes, cobertura de linhas 97,47%); `npm audit` sem alta nem crítica no app e no site |
| Testes de segurança e acessibilidade | `aprovacoes/tests/test_acoes_motivos.py`, `financeiro/tests/test_acoes_catalogos.py`, `eventos/tests/test_acoes_categorias.py`, `comunicacao/tests/test_acoes_categorias.py`; `src/telas/segurancaDeCatalogos.test.tsx`, `src/telas/acessibilidadeDeCatalogos.test.tsx`, `src/telas/catalogosSemConexao.test.tsx`, `src/telas/codigo.test.js` |

## 33. Relatório de vulnerabilidades — A9 (marca no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Feature `mobile/marca`: rota `GET /api/v1/marca/acoes/` na API; no app, entrada "Marca" em "Administração" de "Mais" e tela "Personalização da marca" (identidade, cores, tema padrão, avisos de contraste, ativos PNG/WebP, restauração e histórico) |
| Data da execução | 2026-12-20 |
| Responsável | o dono do projeto |
| Ferramentas | SCA: `npm audit`, `npx expo install --check`; no backend, os scans do `uv run poe verify`. SAST: `oxlint --deny-warnings`, `tsc --noEmit` estrito, Ruff, mypy estrito e `lint-imports`. Testes de segurança e acessibilidade e conferência no emulador |
| Especificação | ADR-021, ADR-025, ADR-026; RF-112, RF-113, RF-114, RF-115, RF-162, RF-169, RF-170, RF-171, RN-014, RNF-07, RNF-12, RNF-16, RNF-17, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Um risco: alterar a marca e restaurar o padrão neutro no celular só com a confirmação em diálogo na restauração (seção 5) |

### 1. Contexto e escopo

No servidor, uma rota aditiva de leitura (`GET /api/v1/marca/acoes/`), sem alteração de payloads existentes
nem migração. No app, a entrada em "Mais", a fronteira de seleção de imagens PNG/WebP sem recompressão e a
tela de personalização da marca, sem dependência nova e sem permissão nova no manifesto.

### 2. Frentes

| Frente | Ferramenta | O que cobre | Mapeamento OWASP |
| --- | --- | --- | --- |
| SCA | `npm audit`; `npx expo install --check` | Os pacotes do app e do site; nenhum pacote novo | A06 |
| SAST | `oxlint`, `tsc --noEmit`; Ruff, mypy estrito e `lint-imports` no backend | Padrões inseguros, tipagem pelo contrato, fronteiras entre módulos | A03, A05, A09 |
| Testes de segurança | Suítes do backend, do site e do app | Ações por papel e acesso total, paridade com as rotas, limpeza de `cache/envios/`, URLs externas, dado só em memória, `403` e `401` | A01, A04, A07, A09 |
| Conferência no emulador | Aplicativo de desenvolvimento | Fluxos de admin, gestor com permissão, acesso total e diretor sem permissão, recusas de ativo, `403`, `401`, sem rede, fonte 200% a 360 dp e cache | A01, A04, A07 |
| DAST | Não se aplica | A mudança na API é coberta por testes de integração com banco real | — |

### 3. Como reproduzir

```text
# em backend/
uv run poe verify

# em frontend/
npm run verify
npm audit

# em mobile/
npx expo install --check
npm audit
npm run verify

# no emulador, com o build de desenvolvimento
adb shell run-as app.clubmanager ls -la cache
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SCA (`npm audit` no app) | Crítica, alta | 0 | 0 | — |
| SCA (`npm audit` no app) | Moderada | 25 | 25 | — |
| SCA (`npm audit` no site) | Qualquer | 0 | 0 | — |
| SAST (`oxlint`, `tsc`, Ruff, mypy) | Qualquer | 0 | 0 | — |
| Prova no emulador | Funcional | 2 | 0 | Amostra de cor desalinhada em fonte 200% e recusa de envio mantida no topo após marcar remoção |

As versões de correção que o Expo aponta continuam no débito D-58.

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Acesso por permissão e acesso total | Admin, diretor com `marca.gerenciar` e diretor com acesso total veem "Marca"; diretor sem a permissão não vê | `marca/tests/test_acoes_gerais.py`; `src/telas/marcaEmMais.test.tsx`; no emulador |
| Perda da permissão no meio do uso | A ação é recusada com a mensagem da API, e só `marca/acoes/` é consultada de novo | `src/telas/segurancaDaMarca.test.tsx`; no emulador |
| Sessão encerrada no meio do uso | O app apaga o token, as consultas `marca-admin` e `cache/envios/` e volta à entrada, preservando a marca pública | `src/telas/segurancaDaMarca.test.tsx`; no emulador |
| Validação de imagens e limites (ADR-021) | Bytes originais PNG/WebP enviados sem recompressão; arquivo acima do limite ou com assinatura inválida é recusado pela API; recusa sai do topo ao passar a outra ação | `src/arquivos/ativosDaMarca.test.ts`, `src/telas/marcaAtivos.test.tsx`; no emulador |
| Troca de escudo sem cache antigo e URLs externas | Salvar novo escudo atualiza a URL na hora; URLs absolutas ou externas são recusadas nas miniaturas | `src/telas/marcaAtivos.test.tsx`, `src/telas/segurancaDaMarca.test.tsx`; no emulador |
| Restauração confirmada e histórico imutável | "Restaurar padrão" exige diálogo de confirmação; ativos substituídos e histórico continuam preservados na auditoria (RN-014) | `src/telas/marcaRestaurarEHistorico.test.tsx`; no emulador |
| Nada no aparelho | `cache/envios/` fica vazio após envios e some após o `401` e após sair; o cache privado só ganha entradas do `image_cache` da biblioteca de imagens (miniaturas públicas da marca já exibidas, que a API serve sem autenticação), sem cópia do arquivo escolhido e sem dado autenticado | `src/arquivos/ativosDaMarca.test.ts`, `src/telas/segurancaDaMarca.test.tsx`; no emulador |
| Sem conexão e acessibilidade | Botões remotos bloqueados sem rede; identidade, avisos de contraste, imagens e histórico legíveis a 360 dp com fonte 200% sem corte nem sobreposição | `src/telas/marcaSemConexao.test.tsx`, `src/telas/acessibilidadeDaMarca.test.tsx`; no emulador |
| **Risco aceito: celular desbloqueado** | Quem gerencia marca altera a identidade ou restaura o padrão neutro só com a confirmação em diálogo na restauração | Aceito pelo dono em 2026-12-19, com revisão no A10 (biometria ou reautenticação) |
| Aparelho físico, leitor de tela, iOS e build de release | Não conferidos nesta feature (A10 e A11) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação e auditoria de pacotes | `uv run poe verify` em `backend/` (3219 testes, cobertura 95,41%); `npm run verify` em `frontend/` (402 testes) e em `mobile/` (2055 testes, cobertura de linhas 97,54%); `npm audit` sem alta nem crítica no app e no site |
| Testes de segurança e acessibilidade | `marca/tests/test_acoes_gerais.py`, `marca/tests/test_fronteiras.py`, `marca/tests/test_rotas_e_seguranca.py`; `src/arquivos/ativosDaMarca.test.ts`, `src/telas/segurancaDaMarca.test.tsx`, `src/telas/acessibilidadeDaMarca.test.tsx`, `src/telas/marcaSemConexao.test.tsx`, `src/telas/codigo.test.js` |

## 34. Relatório de vulnerabilidades — A10 (resposta sem cache na API)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Middleware `kernel.cache.SemCacheNaApi` registrado em `MIDDLEWARE` de `backend/config/settings.py` logo após `kernel.logging.RequestIdMiddleware` e testes em `backend/kernel/tests/test_sem_cache.py` |
| Data da execução | 2026-12-21 |
| Responsável | o dono do projeto |
| Ferramentas | SAST e fronteiras: Ruff, mypy estrito, `lint-imports`, `makemigrations --check`, `contrato --conferir` (`uv run poe verify` em `backend/`); `oxlint`, `tsc --noEmit` e `contrato-check` (`npm run verify` em `mobile/`). Conferência com a API local nos contêineres via `curl` |
| Especificação | ADR-001, ADR-021, ADR-023, ADR-025; RNF-07, RNF-17, RNF-18; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Nenhum novo. A entrega pública dos ativos da marca segue `public, max-age=300` por decisão da ADR-021 (imagens da identidade, sem dado pessoal) |

### 1. Contexto e escopo

Mudança exclusivamente no backend, sem migração, sem alteração de contrato OpenAPI (`backend/openapi.yaml` e
`mobile/src/api/esquema.ts` inalterados), sem dependência nova e sem alteração no site ou no aplicativo.

### 2. Ameaças tratadas e LGPD

| Ameaça | Mitigação |
| --- | --- |
| Cópia heurística de resposta com dado financeiro ou pessoal em cache do navegador ou de intermediário | `no-store` em toda resposta de `/api/` sem diretiva própria; as de diretiva própria continuam `private, no-store` (anexos, relatórios) |
| Rota nova sem a diretiva | O middleware cobre por prefixo (`/api/`), sem lista de rotas nem conhecimento dos módulos (ADR-001), e o teste de integração percorre uma rota de cada tipo |

A entrega pública dos ativos da marca segue `public, max-age=300` por decisão da ADR-021 (imagens da
identidade, sem dado pessoal).

LGPD: nenhuma coleta nem exposição nova; a mudança reduz a retenção involuntária de dados financeiros e
pessoais em caches intermediários e de clientes.

### 3. Como reproduzir

```text
# na raiz
docker compose up -d db redis

# em backend/
uv run poe verify

# em mobile/
npm run verify

# conferência com a API no ar (na raiz)
docker compose up -d --build --wait
curl -sS -D - -o /dev/null http://127.0.0.1:8000/api/v1/marca/
curl -sS -I http://127.0.0.1:8000/api/v1/caminho-inexistente/
curl -sS -I http://127.0.0.1:8000/health/    (fora de /api/: 404, sem o cabeçalho)
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| SAST (`ruff`, `mypy`, `lint-imports`) | Qualquer | 0 | 0 | — |
| Testes do backend (`uv run poe verify`) | Funcional / segurança | 0 | 0 | 45 testes novos em `kernel/tests/test_sem_cache.py`; nenhum teste existente alterado |
| Contrato e app (`npm run verify` em `mobile/`) | Contrato / tipos | 0 | 0 | Contrato inalterado |
| Conferência com a API no ar (`curl`) | Cabeçalhos HTTP | 0 | 0 | Todos os cabeçalhos conferidos nos contêineres |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Respostas sob `/api/` sem diretiva saem com `no-store` | Coberto para métodos `GET`, `POST`, `HEAD`, `OPTIONS`, `DELETE` e situações `200`, `204`, `400`, `401`, `403` (CSRF), `404` e `500`, incluindo `StreamingHttpResponse` e `FileResponse` | `backend/kernel/tests/test_sem_cache.py`; conferido com `curl` na API local (`/api/v1/marca/`, `/api/v1/permissoes/minhas/`, `/api/v1/caminho-inexistente-a10/` e `DELETE /api/v1/acesso/app/sessao/`) |
| Diretivas próprias preservadas | `public, max-age=300` nos ativos públicos da marca (ADR-021), `private, no-store` em anexos e relatórios e `no-store` no login do app permanecem inalterados | `backend/kernel/tests/test_sem_cache.py`; suítes existentes sem alteração; conferido na API local (download de relatório `MEUS_DADOS` e escudo público da marca) |
| Caminhos fora de `/api/` inalterados | `/admin/` e `/static/` não recebem o cabeçalho, nem um caminho qualquer, como `/health/`, que não é rota da API (404 nela; a página do site no proxy). A rota de saúde é só `/api/v1/health/` e recebe `no-store` | `backend/kernel/tests/test_sem_cache.py`; `curl -I http://127.0.0.1:8000/health/` e `http://127.0.0.1:8080/health/` |
| Fronteiras do `kernel` e contrato OpenAPI | `kernel` segue sem importar nenhum módulo e `backend/openapi.yaml` permanece sem diferença | `backend/tests/test_architecture.py`, `lint-imports`, `contrato --conferir`, `npm run verify` em `mobile/` |
| Passagem de fumaça no emulador | Não executada nesta entrega (app inalterado; conferência pendente no fechamento do A10) | — |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação do backend | `uv run poe verify` em `backend/` (3264 testes passando, cobertura 95,41%, `EXIT=0`) |
| Verificação do aplicativo | `npm run verify` em `mobile/` (2055 testes em 253 suítes, cobertura de linhas 97,54%, `EXIT=0`) |
| Conferência com a API local no ar | `docker compose up -d --build --wait` e `curl` nas rotas aberta, autenticada com token do app, `404` sob `/api/`, `/health/`, download de relatório (`private, no-store`) e escudo público (`public, max-age=300`) |

## 35. Relatório de vulnerabilidades — A10 (base nativa do app e cadeia de suprimento)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | `mobile/package.json` e `mobile/package-lock.json` (seis pacotes do SDK 58), `mobile/app.config.ts` (rotas tipadas), `mobile/tsconfig.json`, `.github/workflows/mobile-build.yml` e a revisão do `npm audit` do app |
| Data da execução | 2026-12-21 |
| Responsável | o dono do projeto |
| Ferramentas | `oxlint`, `tsc --noEmit`, `contrato-check` e testes com cobertura (`npm run verify` em `mobile/`); `npx expo install --check`; `npm audit --json`; compilação do Android com `./gradlew assembleDebug` |
| Especificação | ADR-022, ADR-024, ADR-025, ADR-028; RNF-17, RNF-19, RNF-20; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Os avisos do `npm audit` listados na seção 4: as 16 altas e as 22 moderadas, aceitas pelo dono em 2026-12-22. Em 2026-12-23, as mesmas cadeias somavam 17 altas (12 e 5; seção 1) |

### 1. Contexto e escopo

Trabalho de base do app, sem tela, texto, contrato, backend ou site novos. Seis pacotes subiram para a versão de
correção do SDK 58, em versão exata: `expo` 58.1.4, `expo-dev-client` 58.0.23, `expo-file-system` 58.0.18,
`expo-notifications` 58.1.12, `expo-router` 58.1.1 e `jest-expo` 58.0.17. As rotas tipadas do Expo Router foram
ligadas, e um workflow novo compila o Android de desenvolvimento no CI, sem segredo e sem o arquivo do Firebase.

O `overrides` de `react-dom` passou de `"$react"` para a versão literal do `react` (19.3.0): com o
`expo-dev-client` novo, o npm 10.9.8 não resolve a referência ao montar o conjunto de peers. O efeito é o mesmo.

### 2. Ameaças tratadas e LGPD

| Ameaça | Mitigação |
| --- | --- |
| Dependência desatualizada com falha conhecida chegar à release | Seis patches do SDK 58 aplicados; `npx expo install --check` offline e `npm audit --audit-level=critical` no CI, com as altas revistas no início de cada marco (D-67); revisão manual dos avisos com decisão registrada |
| Pacote com versão flutuante mudar sem aviso | Versões exatas e `npm ci` com o lockfile; diff do lock revisado (4 entradas, cópias aninhadas de `flow-estree` e `flow-parser`; 3 saídas: `hermes-estree`, `hermes-parser` e `babel-plugin-syntax-hermes-parser`) |
| Permissão Android nova entrar por atualização de biblioteca | Manifesto do projeto nativo comparado antes e depois do `prebuild`: sem diferença |
| Segredo ou arquivo do Firebase vazar pelo CI | O build não usa segredo nem o arquivo; o artefato é só o APK de desenvolvimento, com retenção de 3 dias |
| Rota inexistente chegar ao aparelho | Rotas tipadas conferidas no `verify` e no CI; teste que prova que o `tsc` recusa destino que não é rota |

LGPD: nenhuma coleta nem exposição nova.

### 3. Como reproduzir

```text
# em mobile/
npx expo install --check
npm run verify
npm audit --json

# build nativo, como no CI (sem o arquivo do Firebase)
npx expo prebuild --platform android --clean --no-install
# em mobile/android/
./gradlew assembleDebug
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| `expo install --check` | Versão | 6 pacotes pendentes | 0 | Os seis do D-58 |
| Testes do app (`npm run verify`) | Funcional | 2055 testes | 2057 testes | 2 testes novos (rotas tipadas); 2 testes existentes ganharam o tipo `Href`, com autorização |
| `npm audit` — moderadas | Moderada | 22 | 22 | Sem mudança |
| `npm audit` — altas | Alta | 12 | 16 | +4, todas em ferramenta de teste (cadeia `parse5`, `jsdom`, `jest-environment-jsdom`, trazida pelo `jest-expo` novo) |
| Build nativo no CI | Build | Não compilava | Verde: 21 min 30 s com cache frio e 17 min 22 s com cache quente | Passa de 15 min mesmo com cache quente; gatilho da ADR-028 para o fluxo do ponta a ponta |

Avisos altos mantidos, todos sem correção publicada compatível com o SDK 58 e sem `overrides` aplicado:

| Cadeia | Onde roda | Por que mantida | Decisão do dono |
| --- | --- | --- | --- |
| `plist` < 5.0.1 → `simple-plist` → `xcode` → `@expo/config-plugins` (e os pacotes `@expo/*` que dependem dele) | Só na geração do projeto nativo (`prebuild`), na máquina de quem constrói; lê o `plist` do iOS, que o app Android não usa | A correção (5.0.1 ou acima) está em outra versão maior da que a árvore usa (3.x); `overrides` ou `--force` quebram o `prebuild` do SDK 58 | Risco aceito pelo dono em 2026-12-22 |
| `parse5` (7.x) → `jsdom` → `jest-environment-jsdom` → `jest-expo` | Só nos testes | A correção (8.1.1) está em outra versão maior; é dependência do preset de testes do SDK 58 | Risco aceito pelo dono em 2026-12-22 |
| 22 moderadas (ferramentas de teste e de build; 3 em `react-native-svg` via `css-select` e `css-what`) | Teste e build; as 3 de `css-select` e `css-what` ficam no pacote do app | Mesmo motivo do D-29 | Risco aceito pelo dono em 2026-12-22, com o gatilho do D-29 |

O passo `npm audit --audit-level=high` do `mobile.yml` já falhava na `dev` antes do A10 (12 altas) e segue
falhando (16). Decisão do dono em 2026-12-22 (D-67, opção A): aceitar por escrito as 16 altas de `plist` e
`parse5` e passar o passo para `--audit-level=critical`. Nenhuma vai no APK e as entradas são arquivos do próprio
projeto. Gatilhos para reabrir: a próxima troca de SDK, uma das duas passar a ir no app, ou surgir versão corrigida
na mesma versão maior. As altas são revistas no início de cada marco. Gatilho de revisão do D-29: aviso alto ou
crítico que chegue ao app em execução, troca do SDK ou A11.

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Versões exatas dos seis pacotes e do lock | Conferido | `npx expo install --check` com `EXIT=0`; diff de `package.json` e do lock |
| Manifesto Android sem permissão nova | Conferido no manifesto do projeto nativo; o manifesto mesclado do APK não foi comparado | Comparação antes e depois do `prebuild` |
| Build sem o arquivo do Firebase | Compilou no CI e localmente, sem `google-services.json` | Execução do `mobile-build` no pull request; `assembleDebug` local com `EXIT=0` |
| Rotas tipadas | O `tsc` recusa destino que não é rota | `mobile/scripts/rotasTipadas.test.js` |
| Contrato | Inalterado | `npm run contrato-check` |
| Passagem de fumaça no emulador | Conferido: o app carregou com os pacotes novos; entrada por senha, painel, "Mais", relatórios, faixa de sem conexão e link do app; tema e marca; PDF do relatório aberto pelo visualizador do sistema; sair da conta limpa `cache/anexos`; anexo de comprovante pela galeria e por arquivo, com `cache/envios` vazio depois. Não conferida: a notificação local aberta pela bandeja (sem a conta de serviço do Firebase), que passa para a prova em aparelho real da feature de push | Roteiro do A10 |
| Abas com a fonte do sistema em 200% | Os rótulos das abas truncam ("Aprov…", "Finan…", "Notifi…"); as listas quebram a linha sem sobrepor | Débito D-39 já aberto |
| Aviso novo do `expo-router` sobre `redirectTo` | Registrado | Débito D-66 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação do aplicativo | `npm run verify` em `mobile/` (2057 testes em 254 suítes, `EXIT=0`) |
| Build nativo no CI | Execução do `mobile-build` no pull request do A10: 21 min 30 s com cache frio (compilação em 20 min 36 s) e 17 min 22 s com cache quente (compilação em 16 min 36 s) |
| Audit antes e depois | `npm audit --json`, guardado fora do git |

## 36. Relatório de vulnerabilidades — A10 (ajustes de uso no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | `mobile/src/`: barra de abas e barra do Financeiro, busca de pessoas, nomes de anexos, pedidos de ações gerais, rolagem do cadastro e de "Permissões" |
| Data da execução | 2026-12-22 |
| Responsável | o dono do projeto |
| Ferramentas | `oxlint`, `tsc --noEmit`, `contrato-check` e testes com cobertura (`npm run verify` em `mobile/`, com `src/telas/codigo.test.js`); `git diff` contra a `dev`; `adb shell run-as app.clubmanager ls -laR cache` |
| Especificação | `mobile/ajustes-de-uso`; RNF-12, RNF-16, RNF-21; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Nenhum novo |

### 1. Contexto e escopo

Ajustes de uso no app, sem backend, site, contrato ou dependência nova.

### 2. Ameaças tratadas e LGPD

| Ameaça | Mitigação |
| --- | --- |
| Busca de pessoas expor quem a pessoa não podia ver | A busca filtra no aparelho a lista que a API já entregou a quem tem acesso; nenhum pedido, rota ou permissão nova |
| Termo buscado ou lista de pessoas ficar no aparelho | A busca vive só no estado da tela: sem armazenamento e sem registro em log |
| Nome de arquivo carregar identificador interno | Nome gerado deixa de aparecer; a foto da câmera sobe como "foto.jpg". A API continua validando o arquivo |
| Cópia de anexo sobrar no cache | Conferido no emulador depois dos envios e depois de sair |

LGPD: nenhuma coleta, finalidade ou exposição nova. Os nomes de pessoas seguem vindo das listas da API
(RNF-12, RNF-16).

### 3. Como reproduzir

```text
# em mobile/
npm run verify
npm run contrato-check

# na raiz
git diff --stat origin/dev...HEAD

# no emulador, depois de enviar uma foto e depois de sair
adb shell run-as app.clubmanager ls -laR cache
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Final | Variação |
| --- | --- | --- | --- | --- |
| Análise estática e testes do app | Funcional | Verde | 2110 testes em 263 suítes, `EXIT=0` | Testes da feature |
| Dependências (SCA) | — | Seção 35 | Sem mudança | `package.json` e lock fora do diff |
| Cache depois dos envios | — | — | Sem anexos nem cópias de envio | — |
| Cache depois de sair | — | — | `DocumentPicker`, `ImagePicker` e `ImageManipulator` vazios; ficam a fonte do app, o diário HTTP e as imagens da marca | — |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Nenhuma decisão de cargo ou permissão no app | Conferido | `src/telas/codigo.test.js` sem mudança |
| Sem backend, site, contrato ou dependência | Conferido | `git diff` só com `mobile/src/`; `contrato-check` |
| Nome legível nos anexos | Conferido no emulador em entrada, saída e documento | Roteiro da feature |
| Fonte do sistema mudada com o app aberto recria a tela | Lacuna de uso: o formulário se perde e o fim do cadastro fica cortado até reabrir | Débito D-35 (gatilho A11) |
| Anúncio da recusa em "Permissões" (papel de alerta) | Resolvido na proteção do aparelho (seção 37) | `src/telas/confirmacaoForteEmPermissoes.test.tsx` |
| Aparelho físico | Não conferido | Fase seguinte do A10 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação do aplicativo | `npm run verify` em `mobile/` (2110 testes em 263 suítes, `EXIT=0`) |
| Roteiro no emulador e listagens do cache | Capturas e registros guardados fora do git |

## 37. Relatório de vulnerabilidades — A10 (proteção do aparelho no app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | `mobile/`: confirmação forte nas ações sensíveis, bloqueio de captura de tela, limpeza de arquivos e fotos, duas dependências nativas |
| Data da execução | 2026-12-22 |
| Responsável | o dono do projeto |
| Ferramentas | `oxlint`, `tsc --noEmit`, `contrato-check` e testes com cobertura (`npm run verify` em `mobile/`); `npm audit`; `npx expo install --check`; manifesto mesclado antes e depois; prova no emulador |
| Especificação | `mobile/protecao-do-aparelho`; RNF-17, ADR-023, ADR-025, ADR-027; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Temporário da câmera quando o sistema encerra o app com ela aberta (risco aceito pelo dono em 2026-12-22) |

### 1. Contexto e escopo

A confirmação forte e o bloqueio de captura fecham dois riscos aceitos antes (celular desbloqueado e link na
miniatura dos apps recentes). A confirmação é um controle local: a API continua conferindo a permissão em cada
rota e serviço. Sem backend, site ou contrato. Entre as ações sensíveis estão cadastrar, editar e reativar uma
chave Pix e trocar a padrão, porque mudam o destino do dinheiro das próximas cobranças.

### 2. Ameaças tratadas e LGPD

As ameaças estão na seção 1, em "A10: proteção do aparelho no app". LGPD: nenhuma coleta, finalidade ou
exposição nova. Nenhuma digital, rosto ou credencial passa pelo app: só o resultado da confirmação do sistema.
Os arquivos com dado pessoal ficam menos tempo no aparelho (RNF-17).

### 3. Como reproduzir

```text
# em mobile/
npm run verify
npm run contrato-check
npm audit
npx expo install --check

# no emulador
adb shell dumpsys window windows            (procurar SECURE na janela do app)
adb shell run-as app.clubmanager ls -laR cache
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Correções | Final |
| --- | --- | --- | --- | --- |
| Arquivo gravado depois do fim da sessão | Média | Nos seis pontos de download | O download confere a sessão | Testes verdes |
| Foto ou arquivo sobrando depois da tela ou da conta | Média | Cópias, temporários e foto pendente ficavam | Descarte e limpeza na saída e no `401` | Testes verdes; limpeza conferida no emulador |
| Recusa em "Permissões" sem anúncio | Baixa | Sem papel de alerta | Papel de alerta | Testes verdes |
| Análise estática e testes do app | Funcional | — | — | 2256 testes em 273 suítes, linhas 97,71%, ramos 91,71%, `EXIT=0` |
| Dependências (SCA) | — | 22 moderadas e 16 altas | Duas dependências novas | 21 moderadas e 19 altas em 2026-12-22, nenhuma crítica; `domutils` e `css-select`, com avisos publicados depois da base nativa, vêm de `react-native-svg`, que a feature não mudou: risco aceito pelo dono em 2026-12-23, com revisão no início de cada marco |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Manifesto | Entram só `USE_BIOMETRIC` e `DETECT_SCREEN_CAPTURE`; `READ_MEDIA_IMAGES` bloqueada | `app.config.test.ts`, manifesto mesclado |
| Nenhuma ação sensível sai sem a confirmação | Conferido por teste, ação a ação | `src/telas/confirmacaoForteNasAcoes.test.tsx` |
| Recusa sem bloqueio de tela; sessões próprias só com o diálogo | Conferido no emulador | Capturas guardadas fora do git |
| Cancelamento, biometria simulada, PIN e janela | Conferidos no emulador: cancelar não executa; digital e PIN executam; a janela vale, e sair, 35 s em segundo plano ou mais de 2 min pedem de novo | Capturas guardadas fora do git |
| Captura bloqueada nas telas protegidas e liberada nas demais | Conferido no emulador | `src/telas/bloqueioDeCaptura.test.tsx` e capturas guardadas fora do git |
| Limpeza das pastas | Conferida no emulador, na saída e no `401`; câmera, galeria e arquivo seguem funcionando depois | `src/telas/limpezaDasFotosNoFimDaSessao.test.tsx` |
| Foto presa na biblioteca e troca de conta | Conferido no emulador: a conta seguinte recebe só a foto que ela tirou | Capturas guardadas fora do git |
| Foto tirada depois de o Android encerrar o app com a câmera aberta | Não volta ao formulário | Débito D-68 |
| Fim da sessão durante o download ou o preparo do arquivo | O download, conferido no emulador em 2026-12-23: o arquivo chegou depois do `401` e não abriu; que nada foi gravado, e o preparo, só por teste | `src/telas/anexoEmVooNoFimDaSessao.test.tsx`, `src/telas/envioEmPreparoNoFimDaSessao.test.tsx` |
| Alerta anunciado também fora das telas previstas | As áreas de erro do usuário, dos convites, dos aparelhos, dos itens, da classificação, das permissões e dos catálogos passam a ter papel de alerta | Testes da feature |
| Avisos altos novos em `domutils` e `css-select`, dependências do `react-native-svg` (consumo de CPU e estouro de pilha com documento muito aninhado) | O trecho vulnerável só é usado por `react-native-svg/css`, que o app não importa; o app só desenha formas próprias e não lê SVG de fora. Já presentes antes desta mudança; o CI barra só falhas críticas | Risco aceito pelo dono em 2026-12-23, com revisão no início de cada marco |
| Android 7 e 8 | `USE_FINGERPRINT` liberada, porque é a permissão que a confirmação usa neles; sem prova em aparelho dessas versões | Corrigida no código, sem prova |
| Temporário da câmera com o app encerrado pelo sistema | Fica no cache privado até a próxima saída ou `401` | Risco aceito pelo dono em 2026-12-22 |
| Biometria real, miniatura dos apps recentes e anúncio pelo TalkBack | Não conferidos | Prova em aparelho físico |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Verificação do aplicativo | `npm run verify` em `mobile/` (2256 testes em 273 suítes, `EXIT=0`) |
| Manifesto, instalação e capturas | Registros guardados fora do git |

## 38. Relatório de vulnerabilidades — A10 (ponta a ponta do app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | `mobile/e2e/`, `backend/scripts/semente_e2e.py`, `mobile-e2e.yml`, parâmetro de arquitetura no `mobile-build.yml` e identificadores de elemento no app |
| Data da execução | 2026-12-23 |
| Responsável | o dono do projeto |
| Ferramentas | `uv run poe verify`, `npm run verify`, execuções do `mobile-e2e` e leitura do log e dos artefatos |
| Especificação | `mobile/ponta-a-ponta`; RNF-19, RNF-20, ADR-027, ADR-028; [01-spec](01-spec.md) |
| Achados aceitos sem correção | CVE-2026-137940 na Pillow 13.0.0 (débito D-69), risco aceito pelo dono em 2026-12-23 |

### 1. Contexto e escopo

Os testes do app usam uma API falsa. Esta entrega roda o app compilado contra a API real, num emulador, em
cinco fluxos. Nenhuma tela, texto, rota ou contrato muda; o app ganha só identificadores de elemento.

### 2. Ameaças tratadas e LGPD

As ameaças estão na seção 1, em "A10: ponta a ponta do app". LGPD: só dados sintéticos, criados e descartados
a cada execução; nenhuma coleta, finalidade ou exposição nova.

### 3. Como reproduzir

```text
# em backend/
uv run poe verify
# em mobile/
npm run verify
# no CI: push na dev ou disparo manual do workflow mobile-e2e
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Correções | Final |
| --- | --- | --- | --- | --- |
| Senha digitada gravada nos registros do Maestro (`commands.json`, `maestro.log`) | Média | Visto na máquina de desenvolvimento | Esses registros não viram artefato | No CI, sem senha nem PIN no log nem no relatório |
| Instalador por script remoto e ação por versão móvel | Média | No desenho inicial | Pacote com SHA-256 e ação presa ao commit | Execuções verdes |
| SCA do backend (`pip-audit`) | Média | 1 aviso na Pillow, publicado em 2026-12-22 e sem versão corrigida | O `poe audit` ignora só este código | Nenhum outro aviso |
| Análise estática e testes | Funcional | — | — | Backend: 3282 testes, cobertura 95,29%; app: 2256 testes em 273 suítes; `EXIT=0` |

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Semente recusa sem flag, sem senha e com usuário | Conferido por teste e dentro do contêiner | `backend/tests/test_semente_e2e.py` |
| Cinco fluxos no runner | Verdes em três execuções, sem repetição | Execuções 51234704522 e 51242206871 |
| Fluxo quebrado deixa o workflow vermelho, sem segredo nas capturas | Conferido numa branch temporária: o fluxo de aprovação falhou nas duas tentativas, os outros passaram e o job ficou vermelho; a repetição depois de uma escrita falha, nunca dá verde falso; as capturas mostram só dados sintéticos | Execução 51238517733 |
| Log e artefatos sem senha, PIN ou token | Segredos aparecem mascarados; o relatório traz só nomes e tempos | Log e artefato da execução |
| Elementos legíveis nas telas com bloqueio de captura | Conferido no emulador; a captura sai preta | Registros guardados fora do git |
| Biometria simulada no CI e biometria real | Fora do CI: a digital simulada foi provada na feature de proteção; a real fica para o aparelho físico | Seção 37 |
| Aviso da Pillow (`ImageMath`) | O projeto e as bibliotecas instaladas não usam o `ImageMath`; a API só aceita PNG e WebP, conferidos pelo conteúdo | Busca no código e nas dependências; débito D-69 |
| Capturas de uma falha em telas sem bloqueio | Mostram os dados sintéticos da execução | Artefato com retenção de 3 dias |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Fluxos no CI | Workflow `mobile-e2e` |
| Semente | `backend/tests/test_semente_e2e.py` |

## 39. Relatório de vulnerabilidades — A10 (fechamento da fase do app)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | Correções de dinheiro, corridas, sessão, fila, envio repetido, confirmações no site, links, push e suspensão vencida (PRs #66 a #102, #105, #108 e #109), a busca nas listas e a conferência final (PRs #111, #112, #114, #115, #121, #123 e #125 e as correções que entraram com o novo desenho, #80 e #103) e a revisão da fase do app |
| Data da execução | 2026-12-24, atualizado em 2026-12-26 |
| Responsável | o dono do projeto |
| Ferramentas | `uv run poe audit` e `npx expo install --check`, em 2026-12-24; `npm audit`, nas duas datas; `uv run poe verify` e `npm run verify`; leituras de segurança por correção; provas no navegador, no emulador, com a API no ar e num celular com Android 14 |
| Especificação | RF-006, RF-057, RF-062, RF-064, RF-076, RF-078, RF-081; RNF-07, RNF-10, RNF-13, RNF-17, RNF-19, RNF-23; RN-012, RN-024, RN-025, RN-031; ADR-027, ADR-030 e, propostas, ADR-031 e ADR-032; [01-spec](01-spec.md) |
| Achados aceitos sem correção | D-67, D-69 e os riscos aceitos da fase do app (seção 1). Os débitos D-70 (em parte), D-71 e D-75 estão abertos, sem aceite |

### 1. Contexto e escopo

Depois do ponta a ponta, a leitura independente dos módulos e a prova final acharam defeitos que os testes não
viam. Esta seção reúne o resultado das correções. A infraestrutura do M12 fica fora: é revista no marco dela.

### 2. Ameaças tratadas e LGPD

As ameaças estão na seção 1, nas tabelas do A10. Dado novo: a chave de envio e a resposta guardada por até 48
horas, sem link nem token. Nenhuma coleta nem finalidade nova.

### 3. Como reproduzir

```text
# em backend/
uv run poe verify
uv run poe audit
# em frontend/ e em mobile/
npm run verify
npm audit
# em mobile/
npx expo install --check
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Correções | Final |
| --- | --- | --- | --- | --- |
| Valor digitado com ponto decimal no app | Alta | `150.00` era gravado como 15.000,00 | O ponto seguido de um ou dois algarismos é decimal, e a API recusa texto com mais de duas casas | `150.00` gravado como 150,00, no emulador e no navegador |
| Escrita gravada mais de uma vez quando a resposta se perde, ou por clique duplo | Alta | Um toque ou um clique gravava várias vezes | Chave de envio na API, no site e no app; reenvio automático do Android desligado; um envio por vez nas telas | Um registro e uma auditoria, com a conexão cortada depois de gravar |
| Decisão sobre uma versão que a pessoa não leu | Alta | A versão vigente era decidida | A decisão leva a versão lida | `409`, sem decisão gravada |
| Dinheiro enviado a mais por complemento ou por saída de origem declarada direto na API | Alta | Possível | Um complemento por vez, com teto e travas | Recusado |
| "Sair" do site sem rede escondia a falha, com a sessão ainda aberta | Alta | A tela mostrava "Entrar" e o cookie seguia válido | A tela só troca com a saída confirmada | A pessoa continua dentro e é avisada |
| Clube sem admin, sessão aberta com a senha antiga | Média | Possível em pedidos simultâneos | Travas em ordem e nova conferência | Fechado por teste de corrida |
| Conta revelada, ou operação repetida, com a fila fora do ar | Média | Respostas diferentes; erro depois de gravar | Mesma resposta; a falha da fila não vira erro | Fechado por teste |
| Link tocado depois de um push abria o item antigo | Média | Visto com o app encerrado pelo sistema | O app abre pelo último link recebido | Item certo em três ordens e três estados do app; restam os casos do D-70 e do D-71 |
| Recusa sem identificador no log | Baixa | Campo vazio | O registro da recusa leva o ID da resposta | 18 de 18 na prova |
| Endereço sem tela derrubava o app | Baixa | Queda ao abrir o mapa de rotas | Mapa desligado | Leva ao início ou à entrada, por teste |
| Decisão sobre um comprovante, um questionamento ou uma prestação já trocados | Média | O item novo era decidido sem ter sido lido | A decisão leva o item lido | `409`, sem efeito, no navegador e no emulador |
| Solicitante validando a devolução da própria sobra | Média | Possível para quem foi desativado e voltou | Recusa no serviço e no modelo | Recusado, com o sistema no ar |
| Senhas erradas simultâneas passavam do limite de cinco | Baixa | 16 erradas juntas eram todas conferidas | A tentativa conta antes de a senha ser conferida | Cinco conferidas e as outras barradas, por teste |
| Aba do site com a conta anterior gravava no nome de quem entrou depois | Média | Possível com duas abas | As abas se avisam e conferem a sessão antes do envio | Fechado por teste |
| Pedido preso, ou resposta perdida, sem dizer que a escrita podia ter valido | Média | Espera sem fim, ou "não foi possível falar com o servidor" | Prazo nos pedidos e aviso próprio | No emulador, o aviso certo e um só registro com a chave |
| Conexão reaproveitada depois de fechada pela API | Média | Com a API atendendo vários pedidos por processo, a escrita seguinte do app se perdia | Cada resposta avisa que a conexão fecha | Ponta a ponta do app verde de novo |
| Link já usado reabria ao voltar pelos recentes | Baixa | Visto no emulador, com o app encerrado pelo sistema | O endereço é apagado na tela que volta | Volta ao "Início" ou à entrada |
| Suspensão vencida continuava vigente na lista | Baixa | A rotina não a encerrava; nenhuma cobrança ficava retida a mais | A rotina do dia encerra, com trava e auditoria | Encerrada uma vez, também em pedidos simultâneos |
| SCA do backend (`pip-audit`) | Média | 1 aviso na Pillow, sem versão corrigida (D-69) | O `poe audit` ignora só este código | Nenhum outro aviso em 2026-12-24 |
| SCA do site (`npm audit`) | — | — | — | Nenhum aviso em 2026-12-24 nem em 2026-12-26 |
| SCA do app (`npm audit`) | Alta | 21 moderados e 19 altos em 2026-12-23 | Nenhuma: as versões são as do SDK 58 | 22 moderados e 6 altos em 2026-12-24 e em 2026-12-26, nenhum crítico; a cadeia `plist` saiu da lista. Altos: cadeia `parse5` (só testes), `domutils` e `css-select` (`react-native-svg`), já aceitos |
| Análise estática e testes | Funcional | — | — | CI da `dev` em 2026-12-26 (`f15a93d`), já com o novo desenho: backend, 4167 testes e 96% de cobertura; site, 1647 testes e 98,07% das linhas. App, na verificação completa do mesmo dia: 3447 testes em 383 suítes e 97,9% |

A severidade vem das leituras que acharam cada defeito. A da conta revelada, as dos links, a da recusa sem
identificador, a da suspensão, a do item trocado, a das abas, a do pedido preso e a da conexão foram dadas
neste relatório.

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Log do app sem token, senha, dado pessoal ou valor | Conferido no emulador em três passadas; o sistema registra só o começo do endereço de um link, sem o item | Registros guardados fora do git |
| Sessão encerrada à distância | Pedido seguinte com `401`, volta à entrada, arquivos apagados | Prova no emulador |
| Digital e PIN reais | Conferidos no celular: cancelar não muda nada, confirmar age, a segunda ação em menos de dois minutos não pede de novo, e depois de sair e entrar pede | Prova no celular, 2026-12-24 |
| Captura de tela e miniatura | Recusada e coberta, na tela de entrada do celular; as outras telas protegidas, só no emulador | Prova no celular, 2026-12-24 |
| Push real | Cobrança: chegou em até 5 segundos, com o app em segundo plano e fechado, com texto sem valor nem nome, e o toque abriu o item; de novo em 2026-12-26, com a tela bloqueada. Os outros tipos, só no emulador | Prova no celular, 2026-12-24 e 2026-12-26 |
| Vibração do aviso que pede ação | Em 2026-12-24, no silencioso, chegou sem vibrar, porque os canais do app nasciam sem vibração. Corrigido: em 2026-12-26 vibrou, com a tela bloqueada e o som ligado. No modo vibrar, a prova não foi repetida | Prova no celular, 2026-12-24 e 2026-12-26 |
| Câmera, galeria e visualizador | Cotação por foto, documento em PDF e da galeria, e relatório em PDF e CSV: anexados, enviados e abertos. A cópia que o visualizador pode guardar não foi conferida: o risco foi mantido pelo dono em 2026-12-26 | Prova no celular, 2026-12-24 |
| Letra a 200% e leitor de tela no celular | Não conferidos: o sistema do aparelho não permitiu a mudança pelo cabo. A letra a 200% foi conferida no emulador; do leitor de tela, só o foco. Ficam para a versão de release | Item do A11 em [03-tasks](03-tasks.md) |
| Telas "Permissões" e "Usuários" | De 4 a 6 segundos no build de desenvolvimento, em 2026-12-24; em 2026-12-26, depois da correção, o dono achou boa a velocidade no celular. A medir no de release | Débito D-61 |
| Pacotes do Expo | As correções novas de cinco pacotes, saídas depois da atualização do marco, entraram em 2026-12-26 | Débito D-58, resolvido |
| Push e link com o app encerrado | Dois casos em aberto: o segundo push tocado e o link tocado enquanto o app abre. A API nega o item de outra pessoa | Débitos D-70 e D-71 |
| Rotas com limite de tentativas e o Redis fora | Corrigido em 2026-12-25: respondem 503, sem deixar tentar sem contar | `backend/tests/test_indisponivel.py` |
| Chave Pix repetida com algarismos Unicode | Corrigido na API: a chave é recusada, em todos os tipos. Falta conferir se alguma já gravada os tem | Débito D-75 |
| Dois envios lentos ao mesmo tempo | Corrigido em 2026-12-25: o prazo de 30 segundos do proxy não bastava. Agora o corpo espera no proxy, e a API atende oito pedidos ao mesmo tempo | `infra/testes/corpo.sh`; `backend/tests/test_infraestrutura.py` |
| iOS e build de release | Fora desta fase: A11 | [03-tasks](03-tasks.md) |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Envio repetido | `backend/tests/test_idempotencia.py`, `backend/tests/test_idempotencia_corridas.py`, `backend/tests/test_idempotencia_rotas.py` |
| Fila fora do ar | `backend/tests/test_fila.py`, `backend/notificacoes/tests/test_fila_fora_do_ar.py` |
| Suspensão vencida | `backend/financeiro/tests/test_suspensao_vencida.py` |
| Dinheiro, sessão e rede na conferência final | Seção 1, "A10: dinheiro, sessão e rede na conferência final" |
| Login | `backend/acesso/tests/test_bloqueio_por_lugar.py`, `backend/acesso/tests/test_senhas_simultaneas.py`, `backend/tests/test_indisponivel.py` |
| Link e push | `mobile/src/telas/linkDepoisDoPush.test.tsx`, `mobile/src/telas/rotasAutomaticas.test.tsx` |
| Execuções do CI com as contagens | Backend 51453570021, site 51453569971 e app 51401021652, de 2026-12-23. As contagens de 2026-12-26 são da verificação completa local; as execuções da ponta aparecem no pull request |
| Provas no navegador, no emulador e no celular | Registros guardados fora do git |

## 40. Relatório de vulnerabilidades — v1.3.0 (estilos do clube, regras do financeiro e correção de conta)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | PRs #142 a #146, #149 e #150 |
| Data da execução | 2026-12-27 |
| Responsável | o dono do projeto |
| Ferramentas | As verificações de `poe verify` e de `npm run verify`, executadas em partes; leitura de segurança do código; quebra proposital das proteções da troca de e-mail; provas no navegador e no emulador |
| Especificação | RF-063, RF-065, RF-083, RF-181 a RF-183, RF-187 a RF-193; RN-012, RN-041 a RN-047; RNF-26 a RNF-30; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Nenhum novo aceito. Os riscos da seção 5 esperam o dono |

### 1. Contexto e escopo

O e-mail é credencial: quem o controla redefine a senha. Por isso a troca do e-mail recebeu a revisão mais funda. As
outras mudanças não criam permissão nova nem coletam dado pessoal novo.

### 2. Ameaças tratadas e LGPD

As ameaças estão na seção 1, em "v1.3.0". Dado guardado por pouco tempo: o endereço novo, enquanto o pedido está
pendente, e o antigo, até o aviso sair, por no máximo 24 horas (seção 2). A anonimização a pedido não existe.

### 3. Como reproduzir

```text
# em backend/
uv run poe verify
uv run poe audit
# em frontend/ e em mobile/
npm run verify
npm audit
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Correções | Final |
| --- | --- | --- | --- | --- |
| Sessão do site aberta pelo Google antigo durante a troca do e-mail | Alta | Ameaça da própria mudança: a entrada já aceita viraria sessão depois da troca | A sessão nasce com a conta travada e conferida de novo | Fechado por teste de corrida |
| Tomada de conta por outro admin | Alta | Ameaça da própria mudança | Link ao endereço novo e senha da conta | Recusada por teste, também depois de tirar o papel de admin |
| Estorno por quem pediu ou registrou | Média | Permitido a quem tinha a permissão | Recusa no domínio, no serviço e em `acoes` | Recusado por teste, também para o admin |
| Cobrança isenta ou cancelada sem aviso ao devedor | Baixa | Ninguém era avisado | Um aviso na mesma transação | Um aviso só, também com pedidos simultâneos |
| Histórico da marca sem quem fez | Baixa | Só a ação e o horário | O nome sai com o ID | Visível só a quem gerencia a marca |
| Proteções da troca de e-mail | — | — | 13 proteções quebradas de propósito, uma a uma | Todas foram acusadas por ao menos um teste |
| Análise estática e testes | Funcional | — | — | Na ponta do PR #149, em partes: backend, 4624 testes; site, 1911, com 97% de cobertura; app, 3892. Lint, tipos e contrato sem erro |

As severidades foram dadas neste relatório.

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Jornada do nome e do e-mail no navegador, a 375 px | Conferida: senha errada, troca feita, link usado de novo e sessão encerrada em outro navegador; o token não apareceu no título nem no console | Prova no navegador, com a API da branch |
| Estilos no emulador | Conferidos: gestão, uso, escolha guardada e desativação. Criar e editar pelo app, letra grande, leitor de tela e celular, não | Prova no emulador, 2026-12-27 |
| Revisão por outra pessoa | Não feita: a revisão da troca de e-mail foi de quem a escreveu | Item em [03-tasks](03-tasks.md) |
| Sistema em contêineres com a troca do e-mail | Conferido em 1366 e 375 px: os três e-mails na caixa de testes, nenhum endereço guardado depois do fim e nenhum no log; a tarefa que vence os pedidos, chamada pela fila; e o roteiro de recomeço com a tabela nova. Não conferido: a entrega por um servidor de e-mail real e o disparo da tarefa pelo relógio | Prova de 2026-12-27; `infra/testes/recomecar.sh` no CI |
| Token no histórico do navegador | Se o link foi aberto duas vezes na mesma aba, a primeira visita continua no histórico depois da troca. O link já não vale | Baixo; espera o dono |
| App anterior contra a API nova | Conferido no emulador: telas principais com um estilo ativo e sessão encerrada com aviso depois da troca do e-mail. O histórico da marca mostra o código das ações novas até o app ser atualizado. O site anterior não foi conferido | Prova de 2026-12-27; `backend/openapi.yaml` |
| Aviso do pedido de troca que não sai | Não é reposto; só o da conclusão é | Espera o dono |
| Endereço no log quando falha o envio da verificação ou da recuperação de senha | Resolvido no código dos e-mails com a marca (RF-195): todo e-mail sai por `kernel/correio.py`, e a falha leva só o tipo do erro. Valia também para os avisos: o log da notificação só trazia o ID, mas o rastro do erro que o worker escreve podia trazer o endereço | `backend/kernel/tests/test_correio.py`, `backend/acesso/tests/test_emails_de_conta.py`, `backend/acesso/tests/test_troca_de_email.py`, `backend/notificacoes/tests/test_falha_do_email_no_log.py` |
| Token no endereço das outras páginas de link | "Verificar", "Redefinir senha" e "Convite" o mantêm até a pessoa sair da página; a da troca de e-mail o tira quando o link termina | Espera o dono |
| Nome de pessoa usado como nome de estilo | O site e o app pedem para não usar, e o sistema não confere; o nome fica também na auditoria, que não se apaga | Espera o dono |
| `npm audit` e `poe audit` | Não repetidos neste relatório | Seção 39 |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Troca do e-mail | `backend/acesso/tests/test_troca_de_email.py`, `backend/acesso/tests/test_corridas_da_troca_de_email.py`, `backend/acesso/tests/test_comando_trocar_email.py`, `frontend/src/confirmarEmail.test.tsx` |
| Nome e avisos | `backend/acesso/tests/test_correcao_do_nome.py`, `backend/notificacoes/tests/test_texto_retirado.py` |
| Financeiro | `backend/financeiro/tests/test_estorno_por_outra_pessoa.py`, `backend/financeiro/tests/test_aviso_de_isencao_e_cancelamento.py` |
| Estilos | `backend/marca/tests/test_estilos_rotas.py`, `backend/marca/tests/test_estilos_concorrencia.py`, `frontend/src/estilosDoClube.test.tsx`, `mobile/src/telas/estilosDoClube.test.tsx` |
| Recomeço | `backend/tests/test_recomeco.py`, `infra/testes/recomecar.sh` |

## 41. Relatório de vulnerabilidades — v1.5.0 (cadastro pendente e relatório na tela)

| Campo | Valor |
| --- | --- |
| Projeto | Club Manager |
| Escopo | PRs #170 a #175, no commit `878a813`, comparados com a `v1.4.0` |
| Data da execução | 2026-12-31 |
| Responsável | o dono do projeto; conferência separada de quem escreveu o código |
| Ferramentas | `poe verify` e `npm run verify`, em partes; `poe audit` e `npm audit`; leitura de segurança do código; quebra proposital das proteções; pedidos reais contra o sistema em contêineres, com os limites de memória de produção e dados sintéticos |
| Especificação | RF-091, RF-131, RF-181, RF-182, RF-205 a RF-207; RN-004, RN-022, RN-056 a RN-058; RNF-37 e RNF-38; [01-spec](01-spec.md) |
| Achados aceitos sem correção | Nenhum novo aceito. Os riscos da seção 5 esperam o dono |

### 1. Contexto e escopo

A rota de excluir o cadastro pendente é a única que apaga a linha de um usuário, e recebeu a revisão mais funda. O
relatório na tela leva os números do clube a uma rota nova de leitura. Nenhuma permissão nova e nenhum dado pessoal
novo.

### 2. Ameaças tratadas e LGPD

As ameaças estão na seção 1, em "v1.5.0". Excluir o cadastro tira nome, nome de usuário, e-mail e telefone; na
auditoria ficam só os IDs e quem excluiu. Os relatórios na tela mostram os mesmos dados pessoais do arquivo, às mesmas
pessoas.

### 3. Como reproduzir

```text
# em backend/
uv run poe verify
uv run poe audit
# em frontend/ e em mobile/
npm run verify
npm audit
```

### 4. Resultado: inicial → correções → final

| Frente | Severidade | Inicial | Correções | Final |
| --- | --- | --- | --- | --- |
| Excluir conta que já verificou o e-mail | Alta | Ameaça da própria mudança | A situação é conferida com a linha travada | Recusada, também com a verificação e a entrada pelo Google no mesmo instante |
| Excluir com o papel de admin perdido no meio | Média | Ameaça da própria mudança | Quem pede é conferido de novo depois da trava | Recusado, tanto ao perder o papel quanto ao ser desativado |
| Relatório na tela a quem não lê a gestão | Média | Ameaça da própria mudança | A mesma função decide o arquivo e a tela | `401` sem sessão ou desativado, `403` sem cargo |
| Entrada malformada em `em-tela/` | Baixa | — | — | 18 combinações, com datas extremas, caractere nulo e números enormes: nenhuma deu `500` |
| Proteções novas | — | — | 8 proteções quebradas de propósito, uma a uma | Todas foram acusadas por ao menos um teste |
| Dependências | — | — | — | API e site sem falha nova. No app, 11 altas em ferramentas de build, a exceção já aceita (D-67); os pacotes não mudaram desde a `v1.4.0` |
| Análise estática e testes | Funcional | — | — | Em partes: backend, 5.199 testes; site, 2.021; app, 4.042. Lint, tipos, fronteiras, migrações e contrato sem erro |

As severidades foram dadas neste relatório.

### 5. Controles verificados e lacunas

| Controle ou lacuna | Resultado / Situação | Evidência |
| --- | --- | --- |
| Sistema em contêineres | Conferido por pedidos à API: cadastro, reenvio, exclusão, link antigo recusado, nome e e-mail livres e convite ainda usado. Nenhum endereço no log da API nem do worker | Prova de 2026-12-31 |
| Tempo do relatório na tela, com os limites de memória de produção | Conferido, com cerca de 800 lançamentos por mês e 12 meses: até 0,89 s. Com oito pedidos do mais pesado ao mesmo tempo, até 3,6 s, todos respondidos | RNF-37 |
| Repetir o pedido de relatório | Sem limite por pessoa. Só quem lê a gestão chega à rota | RN-058; espera o dono |
| Limite de reenvio somado | Quem souber o nome de usuário pode gastar os três pedidos da hora pela rota aberta, e o admin espera. O admin ainda pode excluir o cadastro e gerar outro convite | RN-057; espera o dono |
| Contrato com o app anterior | Só acréscimos. As telas de usuário pendente, histórico e relatórios do app `1.2.0` abriram com respostas reais da API nova, em teste | RNF-38; falta o app instalado |
| Telas novas em navegador e em aparelho | Não conferidas | Falta antes de publicar |

### 6. Evidências

| Evidência | Onde |
| --- | --- |
| Cadastro pendente | `backend/acesso/tests/test_cadastro_pendente.py`, `frontend/src/cadastroPendente.test.tsx`, `mobile/src/telas/cadastroPendente.test.tsx` |
| Relatório na tela | `backend/relatorios/tests/test_em_tela.py`, `frontend/src/relatorios.test.tsx`, `mobile/src/telas/relatorioNaTela.test.tsx` |
| Nome e e-mail pelo app | `mobile/src/telas/corrigirConta.test.tsx`, `mobile/src/telas/confirmacaoForteNasAcoes.test.tsx` |
| Aviso de realização | `backend/eventos/tests/test_dominio.py`, `backend/eventos/tests/test_parte4_rotina_diaria.py` |
