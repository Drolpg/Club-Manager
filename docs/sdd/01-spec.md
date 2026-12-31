# Especificação

Requisitos, contrato da API, dados, divergências em relação ao enunciado e critérios de aceite da etapa 1
(diretores, no site) e da fase 2 (o aplicativo, com tudo o que o site tem). Este é o único registro de IDs de
requisito: tarefas, plano e PRs citam estes IDs.

- `RF-NNN`: requisito funcional, no tamanho de uma ação.
- `RN-NNN`: regra de negócio que vale para mais de um requisito.
- `RNF-NN`: requisito não funcional.

Status do requisito: `Proposto`, `Aprovado`, `Em implementação`, `Implementado`, `Removido (<motivo>)`.

## 1. Requisitos

### Atores

| Ator | Papel | Tipo |
| --- | --- | --- |
| Admin | Gestor do sistema, com todas as permissões; gerencia usuários, cargos, setores, categorias, motivos de decisão e concessões | Humano |
| Diretor sem cargo | Recém-cadastrado, ainda não classificado; só vê o dashboard básico | Humano |
| Diretor com cargo | Lê os dados de gestão; age conforme as permissões que tem | Humano |
| Solicitante | Diretor que enviou uma solicitação | Humano (papel) |
| Aprovador | Diretor que decide uma solicitação: tem a permissão para o tipo, ou foi indicado para aquele pedido | Humano (papel) |
| Devedor | Diretor de quem uma cobrança é esperada | Humano (papel) |
| Responsável por algo | Qualquer usuário com a permissão correspondente (validar pagamento, liquidar saída, aprovar evento) | Humano (papel) |
| Agendador | Dispara as tarefas periódicas | Técnico |
| Google | Valida o login social | Sistema externo |
| Provedor de e-mail | Entrega os e-mails | Sistema externo |
| Provedor de push | Entrega as notificações push aos aparelhos (FCM) | Sistema externo |
| Titular da conta e banco | Movimentam o dinheiro real, fora do sistema | Fora do sistema |

### Requisitos funcionais

Status: `Proposto`, `Aprovado`, `Em implementação`, `Implementado`, `Removido (<motivo>)`.

##### Identidade e Permissões — acesso (M2)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-001 | O admin, ou quem tem a permissão de convidar, gera um convite de uso único, válido por 24 horas, sem cargo nem setor | Implementado |
| RF-002 | Quem tem a permissão regenera ou revoga um convite | Implementado |
| RF-003 | O sistema expira o convite depois de 24 horas | Implementado |
| RF-004 | O convidado se cadastra pelo convite informando nome, nome de usuário único, e-mail, senha e, se quiser, telefone | Implementado |
| RF-005 | O sistema envia um link de verificação e só libera o acesso depois de o e-mail ser verificado | Implementado |
| RF-006 | O usuário entra com nome de usuário e senha | Implementado |
| RF-007 | O usuário entra com o Google, na mesma conta do seu e-mail | Implementado |
| RF-008 | O convidado aceita o convite pelo Google e completa o cadastro com nome de usuário e senha, sem link de verificação | Implementado |
| RF-009 | O sistema recusa o login pelo Google de quem não foi convidado | Implementado |
| RF-010 | O usuário recupera a senha pelo e-mail verificado | Implementado |
| RF-011 | O usuário encerra a própria sessão | Implementado |
| RF-012 | O admin desativa e reativa um usuário; o desativado não entra, e quem cuida do financeiro é avisado das cobranças e das saídas que ele deixou em aberto | Implementado |
| RF-013 | O sistema avisa o admin quando um diretor conclui o cadastro | Implementado |
| RF-014 | O primeiro admin é criado por um procedimento seguro, sem senha padrão | Implementado |
| RF-116 | O admin dá e tira o papel de admin de outro usuário | Implementado |
| RF-117 | O admin consulta os convites e os usuários, com a situação de cada um | Implementado |
| RF-206 | O admin reenvia o link de verificação a quem ainda não verificou o e-mail, no site e no app, e vê até quando o cadastro vale | Implementado |
| RF-207 | O admin exclui, no site e no app, o cadastro de quem ainda não verificou o e-mail, e o nome de usuário e o e-mail voltam a ficar livres | Implementado |

##### Identidade e Permissões — permissões; Auditoria (M3)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-015 | O admin cria, renomeia e desativa cargos | Implementado |
| RF-016 | O admin cria, renomeia e desativa setores | Implementado |
| RF-017 | O admin classifica um diretor, atribuindo um cargo e um ou mais setores | Implementado |
| RF-018 | O admin concede e revoga uma permissão a um cargo | Implementado |
| RF-019 | O admin concede e revoga uma permissão a um setor | Implementado |
| RF-020 | O admin concede e revoga uma permissão a um usuário, inclusive de um setor a que ele não pertence | Implementado |
| RF-021 | O sistema calcula as permissões de um usuário como a união das concessões do cargo, dos setores e das individuais | Implementado |
| RF-022 | O admin vê, para cada usuário, as permissões que ele tem e de onde vem cada uma | Implementado |
| RF-023 | O admin concede e revoga acesso total a um usuário | Implementado |
| RF-024 | O diretor sem cargo acessa só o dashboard básico | Implementado |
| RF-025 | O diretor com cargo lê os dados de gestão (financeiro, eventos, feed, documentos) | Implementado |
| RF-026 | O sistema registra, de forma imutável, quem fez o quê, quando, sobre qual item e com que justificativa, em toda ação relevante | Implementado |
| RF-027 | Quem pode ver um item consulta o histórico dele no próprio detalhe | Implementado |
| RF-118 | O diretor consulta o próprio cargo, os próprios setores e as próprias permissões | Implementado |

##### Notificações (M4)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-028 | O sistema registra toda notificação com destinatário, item relacionado e data e hora de envio e de leitura | Implementado |
| RF-029 | O sistema envia a notificação por e-mail ao endereço cadastrado | Implementado |
| RF-030 | O usuário abre a caixa de entrada no site, com indicador de notificações novas | Implementado |
| RF-031 | O usuário marca uma notificação como lida e vai dela para o item relacionado | Implementado |
| RF-032 | O usuário ajusta como é alertado, sem desligar o registro da notificação | Implementado |
| RF-119 | O sistema notifica o usuário quando mudam a classificação, o papel de admin ou as permissões individuais dele | Implementado |

##### Aprovações (M5)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-033 | O admin cadastra e desativa motivos de decisão, por tipo de decisão | Implementado |
| RF-034 | O solicitante envia uma solicitação de um tipo registrado | Implementado |
| RF-035 | O solicitante que poderia decidir o próprio pedido indica outro diretor como aprovador daquele pedido; a indicação fica no histórico e o admin é notificado | Implementado |
| RF-036 | O aprovador aprova a solicitação, com um motivo de decisão e texto opcional | Implementado |
| RF-037 | O aprovador contesta a solicitação para ajustes, com motivo, mensagem e, se houver custo, um teto sugerido | Implementado |
| RF-038 | O aprovador recusa a solicitação, com um motivo de decisão e texto opcional | Implementado |
| RF-039 | O solicitante corrige e reenvia uma solicitação contestada, criando nova versão | Implementado |
| RF-040 | O solicitante, o admin ou quem tem a permissão reabre uma solicitação recusada, com justificativa, criando nova versão | Implementado |
| RF-041 | O solicitante edita uma solicitação aprovada, que volta à análise como nova versão | Implementado |
| RF-042 | O solicitante, o admin ou quem tem a permissão cancela uma solicitação, com motivo | Implementado |
| RF-043 | Quem pode ver a solicitação consulta todas as versões, decisões, motivos e mensagens | Implementado |
| RF-044 | O aprovador consulta a fila das solicitações que pode decidir | Implementado |
| RF-045 | O sistema notifica quem pode decidir quando uma solicitação é enviada ou reenviada, e notifica o solicitante de cada decisão, com um texto padrão e a mensagem do aprovador | Implementado |
| RF-120 | O solicitante retira da análise a própria solicitação, para corrigir e reenviar | Implementado |
| RF-121 | O sistema lembra quem pode decidir depois de 3 dias sem decisão, e avisa o admin depois de 7 | Implementado |
| RF-122 | O diretor com cargo lista as solicitações, com filtro por tipo, por situação e pelas próprias | Implementado |

##### Financeiro — cobrança e recebimento (M6)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-046 | O admin cria e desativa categorias de entrada e de saída | Implementado |
| RF-047 | O admin cadastra e desativa chaves Pix de destino | Implementado |
| RF-048 | Quem tem a permissão cria uma cobrança avulsa para um diretor, com valor, vencimento, categoria, limite de inadimplência e chave Pix | Implementado |
| RF-049 | Quem tem a permissão cria a mesma cobrança avulsa para vários diretores de uma vez | Implementado |
| RF-050 | Quem tem a permissão cria, altera e desativa a recorrência de um diretor (por exemplo, a mensalidade, com o valor dele) | Implementado |
| RF-051 | O sistema gera automaticamente as cobranças das recorrências, uma por competência | Implementado |
| RF-052 | O sistema gera, para cada cobrança, o Pix copia e cola e o QR Code com o valor | Implementado |
| RF-053 | O sistema notifica o devedor quando a cobrança é criada e no dia do vencimento | Implementado |
| RF-054 | O devedor registra o pagamento de uma cobrança, anexando o comprovante | Implementado |
| RF-055 | O devedor registra um pagamento feito em dinheiro, indicando o usuário que recebeu | Implementado |
| RF-056 | O sistema notifica quem pode validar pagamentos quando um pagamento é registrado | Implementado |
| RF-057 | Quem tem a permissão valida o pagamento, com motivo de decisão; a cobrança fica paga e o devedor é notificado | Implementado |
| RF-058 | Quem tem a permissão rejeita o pagamento, com motivo de decisão; o devedor é notificado para refazer | Implementado |
| RF-059 | O devedor baixa o recibo em PDF de uma cobrança paga | Implementado |
| RF-060 | O sistema marca como atrasada a cobrança vencida sem pagamento validado e notifica o devedor e quem responde pelo financeiro | Implementado |
| RF-061 | O devedor questiona uma cobrança, com texto | Implementado |
| RF-062 | Quem tem a permissão decide o questionamento (isentar, cancelar ou manter), com motivo; o devedor é notificado. Se a cobrança é isenta ou cancelada direto, o questionamento aberto se encerra junto, e o mesmo aviso diz isso | Implementado |
| RF-063 | Quem tem a permissão de isentar isenta uma cobrança, com justificativa; o devedor é notificado | Implementado |
| RF-064 | Quem tem a permissão suspende, por um período e com justificativa, a geração das cobranças recorrentes de um diretor, e encerra a suspensão | Implementado |
| RF-065 | Quem tem a permissão cancela uma cobrança, com motivo; o devedor é notificado | Implementado |
| RF-066 | O sistema convoca o devedor no dia em que o limite de inadimplência da cobrança se completa (o vencimento mais os dias do limite e os dias parados por questionamento), e notifica quem responde pelo financeiro. O devedor desativado também é convocado, sem receber aviso, para a dívida poder ser perdoada ou renegociada | Implementado |
| RF-067 | O devedor convocado registra a justificativa da dívida | Implementado |
| RF-068 | Quem tem a permissão perdoa uma dívida atrasada, com motivo | Implementado |
| RF-069 | Quem tem a permissão renegocia uma dívida atrasada em parcelas, com motivo | Implementado |
| RF-070 | Quem tem a permissão mantém a dívida depois da convocação, com motivo | Implementado |
| RF-071 | Quem tem a permissão registra uma entrada sem devedor (patrocínio, rifa, ajuda), com comprovante ou evidência em texto | Implementado |
| RF-072 | Quem tem a permissão valida ou rejeita uma entrada, com motivo | Implementado |
| RF-123 | O sistema lembra o devedor 3 dias antes do vencimento, se ele ainda não registrou o pagamento. A cobrança que já está a menos de 3 dias, porque nasceu em cima da hora ou porque a rotina não rodou, é lembrada na primeira passada, com os dias que faltam | Implementado |
| RF-124 | O devedor consulta as próprias cobranças, mesmo sem cargo | Implementado |
| RF-125 | O sistema avisa quem opera o financeiro quando um diretor com cobranças em aberto é desativado | Implementado |

##### Financeiro — gasto e prestação de contas (M7)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-073 | O solicitante envia uma solicitação de gasto com descrição, categoria, setor, itens (descrição e valor) e, se houver, cotação anexa | Implementado |
| RF-074 | O sistema abre a saída quando a solicitação de gasto é aprovada, e o valor passa a constar como comprometido | Implementado |
| RF-075 | Quem tem a permissão registra o envio do recurso, anexando o comprovante de envio | Implementado |
| RF-076 | O solicitante presta contas, informando o valor gasto e anexando o comprovante de gasto ou uma justificativa em texto; o gasto que não aconteceu é informado como zero, com o motivo em texto, e o recurso volta inteiro. Se o solicitante foi desativado, quem tem a permissão de liquidar, ou o admin, presta contas e devolve a sobra por ele, com registro no histórico, e outra pessoa confere e liquida | Implementado |
| RF-077 | Quem responde pelo financeiro consulta as prestações de contas pendentes | Implementado |
| RF-078 | O solicitante registra a devolução da diferença, ligada à saída, quando gastou menos do que recebeu | Implementado |
| RF-079 | O solicitante envia uma solicitação de complemento, ligada à saída, quando gastou mais do que recebeu | Implementado |
| RF-080 | Quem tem a permissão devolve uma prestação de contas ao solicitante para correção, com motivo. O solicitante é avisado; se foi desativado, são avisados os que podem refazê-la por ele, menos quem a devolveu | Implementado |
| RF-081 | Quem tem a permissão liquida a saída depois de conferir a prestação de contas | Implementado |
| RF-082 | Quem tem a permissão cancela uma saída antes do envio do recurso, com motivo | Implementado |
| RF-083 | Quem tem a permissão, e não pediu o gasto, não registrou a entrada nem é o devedor da cobrança, estorna um registro liquidado (saída, entrada ou cobrança paga), com justificativa, gerando um lançamento ligado ao original | Implementado |
| RF-126 | O sistema lembra o solicitante da prestação de contas aos 5 dias do envio e, vencido o prazo de 7 dias, avisa também quem liquida | Implementado |
| RF-127 | O aprovador de um gasto vê o total validado de entradas, o liquidado de saídas e o comprometido | Implementado |
| RF-128 | Quem envia recursos registra, na mesma saída, o envio da diferença de um complemento aprovado | Implementado |

##### Eventos (M8)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-084 | O admin cria e desativa categorias de evento | Implementado |
| RF-085 | O diretor com a permissão propõe um evento com título, descrição, data, categoria e a marca "envolve custo" | Implementado |
| RF-086 | Quem responde por eventos abre a solicitação orçamentária do evento, vinculada a ele | Implementado |
| RF-087 | O sistema publica o evento no calendário quando as aprovações exigidas estão concluídas, e notifica todos os diretores | Implementado |
| RF-088 | O diretor consulta o calendário, em que cada evento publicado é um card que abre o detalhe | Implementado |
| RF-089 | O proponente, ou quem tem a permissão, edita um evento; se estava publicado, ele sai do calendário até nova aprovação | Implementado |
| RF-090 | O diretor consulta o histórico de eventos (publicados, recusados, cancelados e realizados), com as decisões e os motivos | Implementado |
| RF-091 | O sistema avisa, na manhã seguinte à data do evento, quem pode confirmar a realização. Até a `v1.4.0` o primeiro aviso saía na manhã do próprio dia, antes de o evento acontecer | Implementado |
| RF-092 | O proponente, quem responde por eventos ou o admin confirma que o evento aconteceu; se foi antes da data, informa a data e o motivo | Implementado |
| RF-093 | O proponente, o admin ou quem tem a permissão cancela um evento, com motivo; ele sai do calendário e todos os diretores são notificados | Implementado |
| RF-129 | O diretor ativo com cargo confirma se vai ou não a um evento publicado, e o evento mostra as respostas | Implementado |
| RF-130 | O sistema cancela o evento que não foi publicado até a data dele, e avisa o proponente | Implementado |
| RF-131 | O sistema lembra quem pode confirmar a realização no terceiro dia depois da data, se ninguém confirmou nem cancelou | Implementado |

##### Comunicação e perfil (M9)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-094 | O usuário com a permissão publica um comunicado ou uma pauta no feed | Implementado |
| RF-095 | O autor vincula documentos da aba de documentos a um comunicado | Implementado |
| RF-096 | O usuário com a permissão fixa e desafixa um comunicado no topo do feed | Implementado |
| RF-097 | O sistema notifica os diretores de um novo comunicado | Implementado |
| RF-098 | O usuário com a permissão envia um documento; os diretores o consultam e baixam | Implementado |
| RF-099 | O usuário com a permissão registra uma ata de reunião como documento | Implementado |
| RF-100 | O usuário consulta o próprio perfil: seus dados, histórico de pagamentos, eventos relacionados, notificações e preferências | Implementado |
| RF-101 | O admin consulta o perfil de qualquer usuário | Implementado |
| RF-132 | O autor com a permissão de publicar, ou quem gerencia a comunicação, edita um comunicado; ele ganha a marca "editado" e ninguém é notificado de novo | Implementado |
| RF-133 | O autor, ou quem gerencia a comunicação, despublica um comunicado com motivo e o republica; ele sai do feed e da fixação sem ser apagado | Implementado |
| RF-134 | O diretor ativo com cargo (e o admin) reage a um comunicado publicado com uma de quatro reações, no máximo uma por comunicado; troca e retira a reação, e o comunicado mostra a contagem por tipo e quem reagiu | Implementado |
| RF-135 | O diretor ativo com cargo (e o admin) comenta um comunicado publicado, em texto simples e sem resposta encadeada | Implementado |
| RF-136 | O autor edita o próprio comentário, que ganha a marca "editado"; o antes e o depois ficam guardados | Implementado |
| RF-137 | O autor oculta o próprio comentário e quem gerencia oculta o de qualquer pessoa, com motivo; o oculto some para os demais e não conta, e só o autor, quem gerencia e o admin o veem; o autor reexibe o que ele ocultou, e quem gerencia reexibe qualquer um | Implementado |
| RF-138 | O sistema notifica o autor do comunicado de cada comentário novo | Implementado |
| RF-139 | Quem enviou o documento, ou quem gerencia a comunicação, envia uma nova versão com motivo; a anterior continua consultável e baixável | Implementado |
| RF-140 | Quem enviou o documento, ou quem gerencia a comunicação, arquiva e desarquiva o documento; arquivar não quebra o vínculo com comunicados nem o download | Implementado |
| RF-141 | O admin mantém as categorias de documento; a categoria usada é desativada, nunca apagada | Implementado |
| RF-142 | O sistema registra na auditoria cada consulta do admin ao perfil de outro usuário, sem dado pessoal; a consulta do usuário ao próprio perfil não gera registro | Implementado |
| RF-143 | O usuário altera ou apaga o próprio telefone pelo perfil; a auditoria registra a troca sem o número | Implementado |

##### Relatórios (M10)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-102 | O diretor com cargo vê o dashboard financeiro: totais do período, saldo, pendências de aprovação e de validação, inadimplência, próximos eventos e últimos comunicados | Implementado |
| RF-103 | O diretor sem cargo vê o dashboard básico | Implementado |
| RF-104 | O diretor lista os lançamentos (cobranças, entradas, saídas e estornos) com filtros por período, categoria, tipo e estado, e abre o detalhe de cada um | Implementado |
| RF-105 | O usuário gera o extrato do mês ou de um período, em PDF e em CSV | Implementado |
| RF-106 | O usuário gera o balancete, em PDF e em CSV | Implementado |
| RF-107 | O usuário gera o relatório de inadimplência, em PDF e em CSV | Implementado |
| RF-108 | O usuário gera o relatório de eventos, em PDF e em CSV | Implementado |
| RF-109 | O usuário gera o relatório de prestação de contas, em PDF e em CSV | Implementado |
| RF-110 | O usuário gera o fluxo de caixa com o previsto, o realizado e a inadimplência, em PDF e em CSV | Implementado |
| RF-111 | O sistema gera em segundo plano os relatórios pesados e avisa o usuário quando ficam prontos | Implementado |
| RF-144 | O usuário exporta os próprios dados em CSV: dados do perfil, cobranças e pagamentos, eventos propostos e presenças | Implementado |
| RF-145 | O sistema registra na auditoria cada pedido de relatório, com tipo, formato e parâmetros, e cada expiração de arquivo, sem o conteúdo | Implementado |
| RF-146 | O arquivo gerado fica disponível só para quem pediu, por 7 dias, e depois expira; o pedido continua no histórico como expirado | Implementado |
| RF-147 | O usuário acompanha os próprios pedidos de relatório e baixa os prontos | Implementado |
| RF-205 | O usuário vê na tela, no site e no app, os seis relatórios do clube, com os mesmos números do arquivo, e dali pede o PDF ou o CSV | Implementado |

##### Marca (M11)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-112 | Quem tem a permissão cadastra o escudo e as cores base do clube | Implementado |
| RF-113 | O sistema aplica a marca em toda a interface e oferece opções de tema derivadas das cores base, além dos estilos do clube (RF-190) | Implementado |
| RF-114 | Quem tem a permissão substitui os ícones e símbolos padrão | Implementado |
| RF-115 | A API entrega a configuração de marca ao site, e os PDFs levam o escudo e as cores | Implementado |

##### Estilos do clube (v1.3.0)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-187 | Quem tem a permissão de gerenciar a marca cria e edita um estilo do clube, com nome, fundo (claro ou escuro) e uma cor | Em implementação |
| RF-188 | Quem cria ou edita um estilo vê uma prévia com as cores calculadas, sem gravar nada | Em implementação |
| RF-189 | Quem tem a permissão desativa e reativa um estilo, que nunca é apagado | Em implementação |
| RF-190 | Cada pessoa escolhe, em cada aparelho, um dos temas ou um estilo ativo, no site e no app | Em implementação |
| RF-191 | Quem usava um estilo que foi desativado passa ao tema do fundo dele e é avisado uma vez | Em implementação |
| RF-192 | O sistema avisa, sem impedir, quando a cor do estilo se parece com a de uma situação (erro, aviso ou certo) | Em implementação |
| RF-193 | O histórico da marca mostra quem fez cada mudança e quando, inclusive criar, alterar, desativar e reativar um estilo | Em implementação |

##### Aplicativo — sessão do aplicativo (A1)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-148 | O usuário entra no app com nome de usuário ou e-mail e senha e recebe uma sessão do aplicativo, com as mesmas regras, respostas e limites do login do site | Implementado |
| RF-149 | O usuário com conta entra no app pelo Google e recebe uma sessão do aplicativo | Implementado |
| RF-150 | O usuário sai do app, e a sessão do aplicativo daquele aparelho é encerrada | Implementado |
| RF-151 | O usuário vê os próprios aparelhos com sessão do aplicativo ativa e encerra um deles ou todos | Implementado |
| RF-152 | O admin encerra as sessões do aplicativo de um usuário, por exemplo num aparelho perdido | Implementado |
| RF-153 | O sistema encerra todas as sessões do aplicativo do usuário quando a senha é redefinida, o e-mail é trocado ou o usuário é desativado | Implementado |
| RF-154 | O sistema encerra a sessão do aplicativo que passa do prazo sem uso | Implementado |

##### Aplicativo — acesso pelo app (A4)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-155 | O convidado consulta o convite e se cadastra pelo app, com senha ou pelo Google | Implementado |
| RF-156 | O usuário verifica o e-mail, pede o reenvio da verificação, recupera a senha e troca ou apaga o próprio telefone pelo app | Implementado |

##### Aplicativo — notificações e push (A3)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-157 | O app registra o aparelho para receber push quando o usuário entra e quando o token de push muda | Implementado |
| RF-158 | O sistema envia push ao aparelho ativo do usuário para cada notificação registrada, conforme as preferências | Implementado |
| RF-159 | O usuário liga e desliga o push sem desligar o registro da notificação | Implementado |
| RF-160 | O usuário abre a caixa de entrada no app, com o indicador de não lidas, marca como lida e vai ao item relacionado | Implementado |
| RF-161 | O sistema desativa o aparelho quando a sessão do aplicativo dele é encerrada ou vence, ou quando o provedor recusa o token de push | Implementado |

##### Aplicativo — paridade com o site (A2, A5 a A9)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-162 | O app aplica a marca e os temas entregues pela API | Implementado |
| RF-163 | O usuário faz pelo app o que o site permite nas aprovações | Implementado |
| RF-164 | O usuário faz pelo app o que o site permite em cobranças, pagamentos, recorrências, suspensões e entradas | Implementado |
| RF-165 | O usuário faz pelo app o que o site permite nas saídas e na prestação de contas | Implementado |
| RF-166 | O usuário faz pelo app o que o site permite nos eventos e no calendário | Implementado |
| RF-167 | O usuário faz pelo app o que o site permite no feed, nos documentos, nas atas e no perfil | Implementado |
| RF-168 | O usuário consulta pelo app os dashboards e os lançamentos, e pede e baixa relatórios | Implementado |
| RF-169 | O admin faz pelo app o que o site permite no painel do admin e na marca | Implementado |
| RF-170 | O usuário envia pelo app uma foto da câmera ou um arquivo do aparelho como comprovante, documento ou ata, com os limites de tipo e tamanho da API | Implementado |
| RF-171 | Sem rede, o app mostra o último conteúdo carregado e bloqueia as ações | Implementado |

##### Listas — busca e filtro (A10)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-172 | O usuário busca por texto nas listas que já pode ver, sem diferenciar maiúscula nem acento, e filtra os usuários pela situação, o feed pelo tipo e a caixa de notificações pelas não lidas | Em implementação |

##### Privacidade (v1.2.0)

| ID | Requisito | Status |
| --- | --- | --- |
| RF-185 | O aviso do cadastro, igual no site e no app, diz que dados o sistema guarda, o que vai por e-mail e quem vê as cobranças, as dívidas e os comprovantes, e o que sai e o que fica na anonimização | Em implementação |
| RF-186 | Quem anexa um comprovante vê, antes de escolher o arquivo, o aviso para cobrir CPF, agência e conta | Em implementação |
| RF-194 | O site tem uma página pública de privacidade, em `/privacidade`, aberta sem sessão, com o texto do aviso do cadastro | Em implementação |
| RF-204 | O app leva à página de privacidade do site, no cadastro e em "Mais": um texto novo vale para quem já o instalou, sem outra versão | Em implementação |

##### Correção e anonimização de conta

| ID | Requisito | Status |
| --- | --- | --- |
| RF-180 | O admin anonimiza, a pedido da pessoa, uma conta desativada: nome, nome de usuário, e-mail, telefone, senha e vínculo com o Google saem do cadastro, e os registros antigos passam a mostrar um marcador. Não tem volta | Em implementação |
| RF-181 | O admin corrige, no site e no app, o nome de uma conta ativa ou desativada; a pessoa com a conta ativa é avisada por e-mail | Implementado |
| RF-182 | O admin pede, no site e no app, a troca do e-mail de uma conta ativa; o endereço novo recebe um link, e o atual, um aviso. Nada muda até a pessoa confirmar | Implementado |
| RF-183 | A pessoa conclui a troca do e-mail com o link e a senha da conta; todas as sessões dela terminam, e o endereço antigo é avisado | Em implementação |
| RF-184 | Restaurar uma cópia de segurança não traz de volta os dados de quem foi anonimizado depois dela | Em implementação |

##### E-mails com a marca do clube

| ID | Requisito | Status |
| --- | --- | --- |
| RF-195 | Todo e-mail do sistema sai com o nome, a cor e o escudo do clube, numa versão visual que diz o mesmo que o texto puro, enviado junto; o valor e o vencimento, quando o aviso os traz, aparecem também em linhas próprias, e o link vira um botão. Sem marca ou com erro nela, o e-mail sai do mesmo jeito | Proposto |

##### Versões do aplicativo

| ID | Requisito | Status |
| --- | --- | --- |
| RF-196 | O admin publica uma versão do aplicativo pelo site, enviando o APK assinado e as novidades, de até 1.000 caracteres | Em implementação |
| RF-197 | O sistema lê do arquivo o pacote, a versão e o código, e os mostra; nenhum deles é digitado | Em implementação |
| RF-198 | O admin vê as versões publicadas e retira uma, com motivo | Em implementação |
| RF-199 | Quem entrou no site encontra "Aplicativo" no menu e em "Meu perfil", com a versão atual, a data, o tamanho, as novidades e como instalar | Em implementação |
| RF-200 | Quem entrou baixa a versão atual; em iPhone e computador, a página explica em vez de oferecer o arquivo | Em implementação |
| RF-201 | O app avisa, no "Início" e em "Mais", quando há versão com código maior que o instalado, e abre a página do site no navegador | Em implementação |
| RF-202 | A pessoa adia o aviso do "Início" até a próxima versão | Em implementação |
| RF-203 | No Android, o link de convite, de verificação ou de nova senha do clube abre direto no app, na tela dele. Com alguém na sessão, o app só avisa que o link é para usar fora da conta, e o descarta. A troca de e-mail e o resto do site seguem no navegador | Em implementação |

### Regras de negócio

| ID | Regra | Contexto |
| --- | --- | --- |
| RN-001 | O acesso é só por convite | Identidade e Permissões |
| RN-002 | O mesmo e-mail nunca resulta em dois usuários | Identidade e Permissões |
| RN-003 | O sistema não coleta CPF | Identidade e Permissões |
| RN-004 | Um usuário é desativado, nunca apagado. O cadastro que não verificou o e-mail ainda não é um usuário: sai sozinho em 24 horas, ou antes, pelo admin (RN-056) | Identidade e Permissões |
| RN-005 | Só o admin gerencia usuários, cargos, setores, categorias, motivos de decisão e concessões | Identidade e Permissões |
| RN-006 | Presidente é um cargo como os outros, sem poder especial | Identidade e Permissões |
| RN-007 | Acesso total não inclui a permissão de auto-aprovação | Identidade e Permissões |
| RN-008 | O perfil de um usuário só é visto por ele e pelo admin | Identidade e Permissões |
| RN-009 | Toda notificação é registrada e o usuário não desliga o registro; cada usuário só vê as suas. O texto só é retirado no caso da RN-042 | Notificações |
| RN-010 | Cada solicitação tem um só aprovador por versão; o que precisa de duas decisões são duas solicitações ligadas | Aprovações |
| RN-011 | Toda decisão (de solicitação, de pagamento, de questionamento, de dívida, de entrada) tem um motivo de decisão da lista, com texto opcional | Todos |
| RN-012 | Ninguém decide em causa própria: o solicitante não decide o próprio pedido, o devedor não valida o próprio pagamento, o solicitante não liquida a própria saída nem valida ou rejeita a devolução da própria sobra, mesmo registrada por outra pessoa. Quem pediu o gasto não estorna a própria saída, e quem registrou a entrada não a estorna; na devolução da sobra, nem quem a registrou nem quem pediu o gasto. A exceção é a permissão de auto-aprovação, que fica marcada no histórico e só vale para decidir o próprio pedido | Aprovações, Financeiro |
| RN-013 | Todo estado final é imutável; corrigir é criar um registro novo, justificado e ligado ao original | Todos |
| RN-014 | Nada é apagado: o que é desativado, cancelado ou estornado continua no histórico | Todos |
| RN-015 | Só conta como realizado o valor que foi validado | Financeiro, Relatórios |
| RN-016 | Cobrança isenta, perdoada, cancelada ou renegociada não gera lembrete, aviso de atraso nem convocação, e não conta como inadimplência. O aviso do próprio encerramento sai uma vez | Financeiro |
| RN-017 | Diretor desativado não recebe cobrança nova | Financeiro |
| RN-018 | Categoria já usada é desativada, e não apagada | Financeiro, Eventos |
| RN-019 | Uma saída só existe a partir de uma solicitação de gasto aprovada, e o valor enviado não passa do aprovado | Financeiro |
| RN-020 | Um evento que envolve custo só é publicado com a solicitação do evento e a solicitação orçamentária aprovadas | Eventos |
| RN-021 | O calendário mostra só eventos publicados; o histórico mostra todos | Eventos |
| RN-022 | Um relatório só mostra o que o usuário que o gerou pode ver | Relatórios |
| RN-023 | Os valores são escriturais: o sistema registra, e o dinheiro se move por fora | Financeiro |
| RN-024 | Ninguém desativa a si mesmo nem tira o próprio papel de admin; sempre existe ao menos um admin ativo | Identidade e Permissões |
| RN-025 | As respostas de login, de recuperação de senha e de convite inválido não revelam se uma conta, um e-mail ou um convite existe | Identidade e Permissões |
| RN-026 | Um valor entra no período na data em que se tornou realizado: a validação do pagamento ou da entrada, a liquidação da saída | Relatórios, Financeiro |
| RN-027 | O estorno entra no período da data dele, com sinal contrário e na categoria do original; o original continua no período dele | Relatórios, Financeiro |
| RN-028 | A sessão do aplicativo vale até ser encerrada ou vencer por inatividade; redefinir a senha, trocar o e-mail ou desativar o usuário encerra todas | Identidade e Permissões |
| RN-029 | Um aparelho só recebe push enquanto a sessão do aplicativo dele vale, e o mesmo token de push nunca fica ativo em dois registros | Notificações |
| RN-030 | O push nunca mostra valor em dinheiro, nome de terceiro ou dado pessoal; o detalhe só aparece dentro do app | Notificações |
| RN-031 | A mesma chave Pix não é cadastrada duas vezes: a comparação é pelo valor normalizado, sem olhar o tipo; se a que existe está desativada, ela é reativada. Só valem os algarismos de 0 a 9: os de outras escritas são recusados, e não convertidos | Financeiro |
| RN-032 | A chave Pix ou a categoria usada por uma recorrência ativa não é desativada: a recusa diz quantas a usam e manda trocá-la nelas ou desativá-las antes. A recorrência que já parou por isso não gera cobrança, e a rotina diária a registra no log e a conta | Financeiro |
| RN-033 | O fluxo de caixa cobre até 60 meses, contando o primeiro e o último. A geração de um relatório tem tempo máximo de 10 minutos: passando dele, o pedido falha e quem pediu é avisado | Relatórios |
| RN-034 | A competência que vence sem ter sido gerada não vira cobrança depois: a rotina diária a registra no log e a conta por 31 dias, e quem opera o financeiro cria uma cobrança avulsa. A que venceu antes de a recorrência existir, ou durante uma suspensão, não conta | Financeiro |
| RN-039 | Só conta desativada é anonimizada, nunca a de quem pede, e não com cobrança, saída, solicitação ou evento da pessoa em andamento. Depois disso, nada mais muda na conta | Identidade e Permissões |
| RN-041 | O e-mail de uma conta só muda com o link enviado ao endereço novo e a senha da conta, também para o admin. A exceção é o comando do servidor, para quem perdeu a senha e o e-mail: o link dele dispensa a senha, e a auditoria registra o pedido | Identidade e Permissões |
| RN-042 | Quando um nome é corrigido, a notificação que cita o nome antigo perde o texto; o registro, a data e o vínculo com o item ficam. É a única alteração aceita numa notificação, além da leitura | Notificações |
| RN-043 | O clube tem no máximo dois estilos ativos, também quando duas pessoas agem ao mesmo tempo | Marca |
| RN-044 | O nome do estilo tem de 1 a 24 caracteres visíveis, com ao menos uma letra ou um número, e não repete o de outro estilo ativo nem o de um tema, sem diferenciar maiúsculas | Marca |
| RN-045 | Do estilo só se escolhem o fundo e uma cor; o sistema calcula o resto, e as cores de situação são as do fundo | Marca |
| RN-046 | O estilo nunca é o tema padrão do clube e não muda o nome, o escudo, os ícones, os recibos nem os PDFs | Marca |
| RN-047 | O estilo desativado nunca é apagado; reativá-lo exige uma vaga e o nome livre | Marca |
| RN-048 | Só é publicado o arquivo com o pacote `app.clubmanager` e a assinatura válida, feita com a chave cuja impressão digital está configurada no servidor | Aplicativo |
| RN-049 | O código da versão é maior que o de toda versão já publicada, inclusive as retiradas | Aplicativo |
| RN-050 | A versão atual é a de maior código entre as não retiradas; só ela é baixada | Aplicativo |
| RN-051 | A impressão digital esperada só muda no servidor; nenhuma tela ou rota a altera. Ela é pública: está em todo APK, e o servidor a informa no `assetlinks.json` | Aplicativo |
| RN-052 | Publicar e retirar são só do admin e ficam na auditoria; o acesso total não basta | Aplicativo |
| RN-053 | O registro de uma versão nunca é apagado nem editado; retirar só acrescenta quem, quando e por quê | Aplicativo |
| RN-054 | Sem o arquivo no servidor (depois de restaurar uma cópia noutra máquina), a versão não é oferecida, e o admin pode reenviar o mesmo arquivo, conferido pelo SHA-256 | Aplicativo |
| RN-055 | Quem decide se há versão mais nova é a API; o app só informa o próprio código | Aplicativo |
| RN-056 | Só o cadastro que aguarda verificação é excluído, só pelo admin, e a auditoria guarda quem excluiu, sem nome nem e-mail. O convite que ele usou continua usado: a pessoa precisa de outro | Identidade e Permissões |
| RN-057 | Reenviar o link não estende o prazo de 24 horas, contado do cadastro. O reenvio do admin e o da própria pessoa somam no mesmo limite, de 3 por hora por conta | Identidade e Permissões |
| RN-058 | O relatório na tela cobre até 12 meses, de um dia ao mesmo dia do ano seguinte; acima disso, só em arquivo. Ver na tela não grava pedido nem arquivo, não conta no limite de pedidos e não entra na auditoria, como em Lançamentos e em Cobranças. Se alguma linha mudou entre uma parte e a seguinte, a tela avisa em vez de emendar, também quando o total de linhas ficou igual | Relatórios |

### Requisitos não funcionais

| ID | Requisito | Categoria | Como verificar |
| --- | --- | --- | --- |
| RNF-01 | Uma única API, versionada e documentada, serve o site e depois o app; regras de negócio, permissões e auditoria ficam só nela | Arquitetura | Contrato gerado pela aplicação e teste de contrato; nenhum teste de regra no site |
| RNF-02 | O conjunto roda numa única instância AWS de custo mínimo, sem impedir separar banco ou workers depois | Operação | Medição de memória no M1 e no M12; serviços separados por contêiner |
| RNF-03 | Tudo roda em contêineres, com as mesmas imagens em desenvolvimento e em produção | Entrega | Um comando sobe o ambiente local; o deploy usa a imagem do CI |
| RNF-04 | O CI/CD roda no GitHub Actions dentro do plano gratuito | Entrega | Pipeline verde; consumo de minutos conferido |
| RNF-05 | Há só os ambientes local e produção; migrações reversíveis, imagens versionadas e backup do banco antes de mudança com dados | Operação | Teste de reversão de migração; rollback e restauração ensaiados no M12 |
| RNF-06 | Armazenamento de anexos e envio de e-mail têm custo mínimo e podem trocar de provedor por configuração | Arquitetura | Testes com os fakes; troca por variável de ambiente |
| RNF-07 | Senhas com hash forte, tokens seguros, anexos acessíveis só por permissão, e tratamento de dados pessoais conforme a LGPD | Segurança | Threat model no M2; revisão de segurança por marco; teste de acesso negado a anexo; teste de `Cache-Control: no-store` nas respostas da API (`backend/kernel/tests/test_sem_cache.py`) |
| RNF-08 | Código testado, tipado e com análise estática no CI; cobertura mínima de 80% | Qualidade | Comando de verificação completa no CI |
| RNF-09 | Monólito modular: um módulo por contexto, dependências acíclicas, fronteiras verificadas por ferramenta | Arquitetura | Teste de fronteira no CI |
| RNF-10 | As tarefas agendadas são idempotentes | Confiabilidade | Teste que executa cada tarefa duas vezes |
| RNF-11 | Dinheiro em tipo decimal com duas casas; nunca ponto flutuante | Qualidade | Value object `Dinheiro`; verificação estática |
| RNF-12 | Tipos de usuário e permissões são extensíveis, e nada impede um deploy por cliente ou um SaaS no futuro | Arquitetura | Revisão de arquitetura por marco; nenhuma identidade de clube fixa no código, com duas exceções no app, por decisão do dono: as imagens do ícone, da abertura e do aviso levam o escudo do clube (2026-12-26), e o celular mostra o nome do clube (2026-12-27), na forma curta "Unidos do Seis" |
| RNF-13 | Logs estruturados, com ID de correlação, sem dados pessoais, tokens ou segredos | Segurança | Revisão de segurança por marco |
| RNF-14 | Os fluxos críticos (aprovação, validação, permissões, recorrência) têm teste de ponta a ponta | Qualidade | Suíte de ponta a ponta no CI |
| RNF-15 | O site aplica de forma consistente o Design System em todas as telas, sem rolagem horizontal em 375 px, 960 px e 1366 px, com alvos móveis >= 44 px, fontes servidas localmente sem CDN externa e contraste WCAG AA (>= 4,5:1 texto normal; >= 3,0:1 bordas de campo) nos três temas, nos estilos do clube e para qualquer paleta | Usabilidade e Acessibilidade | Testes de contraste em `marca/tests/test_dominio_cores.py`, suítes do site em `frontend/src/*.test.tsx` e conferência nos contêineres |
| RNF-16 | O app não tem regra de negócio, decisão de permissão nem auditoria: o que ele mostra e permite vem da API | Arquitetura | Revisão por marco; nenhum teste de regra no app; ações a partir de `acoes` da API |
| RNF-17 | O token de acesso fica só como hash no servidor e só no armazenamento seguro do aparelho, nunca em log ou URL; dado financeiro e pessoal não fica no aparelho além do cache privado temporário de anexos. Fora o token, o aparelho guarda só o ID de instalação, o tema escolhido e o código da versão adiada | Segurança | Testes da API e do app; revisão de segurança da fase |
| RNF-18 | O esquema OpenAPI versionado é igual ao gerado pela API, e os tipos do app são iguais aos do esquema | Arquitetura | Verificação no `verify` do backend e do app |
| RNF-19 | O app tem lint, tipos, testes com cobertura mínima de 80% e ponta a ponta dos fluxos críticos no emulador Android | Qualidade | `npm run verify` em `mobile/` e a suíte de ponta a ponta no CI |
| RNF-20 | Desenvolver, testar e distribuir o app no Android não tem custo recorrente, e o CI do app cabe no plano gratuito | Operação | Conferência das contas e dos minutos do CI no fechamento da fase |
| RNF-21 | O app aplica a marca de forma consistente, com contraste WCAG AA nos três temas e nos estilos do clube, alvos de toque >= 44 px e fontes locais | Usabilidade e Acessibilidade | Testes do app e conferência no emulador |
| RNF-22 | O app de release só fala com a API por HTTPS | Segurança | Configuração de release e teste no A11 |
| RNF-23 | Repetir um envio de criação não cria outro registro | Confiabilidade | Testes da API com a mesma chave, em sequência e ao mesmo tempo; teste que classifica toda rota `POST`; testes do site e do app que exigem a chave em cada rota protegida que usam |
| RNF-26 | Nome, e-mail e telefone não vão para a auditoria, o log nem a fila quando são corrigidos ou trocados | Segurança | Testes que procuram os dados e o token na auditoria, no log e nas tarefas |
| RNF-27 | O app já instalado continua funcionando com a API que corrige o nome e troca o e-mail | Confiabilidade | O contrato só ganha rotas e campos; conferência do app instalado contra a API nova |
| RNF-28 | O estilo mantém o contraste WCAG AA (>= 4,5:1 no texto; >= 3,0:1 nas bordas de campo) com qualquer cor, e a situação aparece sempre escrita, e não só pela cor | Usabilidade e Acessibilidade | Teste do cálculo com uma grade de cores nos dois fundos; testes do site e do app |
| RNF-29 | Os estilos só acrescentam campos à resposta: o app e o site anteriores funcionam com a API nova, e uma falha na leitura não apaga a escolha da pessoa | Confiabilidade | Testes do site e do app com a resposta sem a lista e com a leitura em falha |
| RNF-30 | A leitura pública da marca não refaz o cálculo dos estilos a cada pedido | Desempenho | Teste que conta os cálculos em leituras seguidas |
| RNF-31 | O aviso de versão nova nunca impede o uso do app, e uma falha na consulta não aparece para a pessoa | Confiabilidade | Testes do app sem rede, com erro e com uma API que não tem a rota |
| RNF-32 | Baixar o aplicativo não ocupa a API: 20 downloads ao mesmo tempo não param o sistema | Desempenho | `infra/testes/aplicativo.sh`, com o proxy de verdade |
| RNF-33 | O arquivo do aplicativo tem até 60 MB e é lido em partes, sem ir inteiro para a memória | Desempenho | Testes da leitura e do envio por arquivo temporário; `infra/testes/aplicativo.sh` com a memória de produção |
| RNF-34 | O arquivo do aplicativo não entra na cópia diária | Operação | `backend/tests/test_infraestrutura_do_aplicativo.py` |
| RNF-35 | O aviso de versão não dá ao app permissão, dependência nem instalação automática | Segurança | `mobile/scripts/release/manifesto.test.js` |
| RNF-36 | As versões do aplicativo só acrescentam rotas ao contrato: o app já instalado continua funcionando | Confiabilidade | Comparação do contrato |
| RNF-37 | O relatório na tela responde em até 2 segundos com 800 lançamentos no mês e 12 meses de fluxo de caixa, e sai em partes de 100 linhas por tabela | Desempenho | Medição registrada em [03-tasks](03-tasks.md); teste do tamanho da parte e da contagem de consultas |
| RNF-38 | A `v1.5.0` só acrescenta rotas, campos e códigos de ação ao contrato: o app `1.2.0` instalado continua funcionando | Confiabilidade | Comparação do contrato e o app anterior contra a API nova |



## 2. Divergências em relação ao enunciado

| Enunciado | Esta especificação | Efeito |
| --- | --- | --- |
| Aprovação de uma solicitação por vários setores | Cada solicitação tem um só aprovador por versão; o que exige duas decisões são duas solicitações ligadas. Quem aprova um tipo é quem tem a permissão de aprovar aquele tipo | RN-010 |
| "Liquidado" como estado final único | Três termos: paga (cobrança), liquidada (saída) e realizado (evento), com a mesma regra de imutabilidade | RN-013 |
| Cobrança "questionada" como estado | O questionamento é um registro ligado à cobrança, não um estado | RF-061, RF-062 |
| Evento com custo aprovado por vários setores | Evento com custo exige duas solicitações aprovadas: a do evento e a orçamentária | RN-020 |
| Solicitante nunca indica o próprio aprovador | Quem poderia decidir o próprio pedido indica outro aprovador; a indicação fica no histórico e o admin é notificado | RF-035 |
| Itens do sistema anterior fora do enunciado | Entram na etapa 1: cobranças em lote, fluxo de caixa, atas, postagem fixada, Pix copia e cola, QR Code e recibo | RF-047, RF-049, RF-052, RF-059, RF-096, RF-099, RF-110 |

## 3. Perguntas em aberto

| Marco | Pergunta |
| --- | --- |
| M6 | Algum aplicativo de banco recusa o Pix copia e cola gerado sem integração bancária? (Risco 3: BR Code EMV + CRC16 conferido em testes; validação em aplicativos bancários reais pendente do dono) |
| M8 | A aprovação de eventos varia por categoria de evento? (débito D-17) |
| M9 | Haverá comentários e reações no feed, e pastas ou acesso restrito por cargo nos documentos? Resolvida no M9: há comentários e reações; os documentos têm categorias, sem pastas nem acesso por cargo (D-16) |
| M10 | O que entra no dashboard básico, qual o período exibido e como se calcula o saldo acumulado? Resolvida no M10: ver os requisitos RF-102 a RF-111 |
| M12 | Qual provedor de e-mail, qual dimensionamento da instância e qual a base legal da LGPD? |
| A1 | Qual o prazo sem uso da sessão do aplicativo e quantas sessões ativas um usuário pode ter? Resolvida: 30 dias sem uso, renovados no uso, e 5 sessões válidas por usuário, com a de último uso mais antigo encerrada no login seguinte |
| A3 | O push de uma notificação que pede ação pode ser desligado? Resolvida (spec aprovada em 2026-12-07): sim, a preferência `push` desliga todo push, inclusive o do que pede ação; o registro, a caixa e o e-mail do que pede ação continuam |
| A11 | Qual o canal de distribuição do Android, e quando o iPhone entra? |

## 4. Contrato da API

O contrato completo, rota a rota, é o gerado pela aplicação e versionado em `backend/openapi.yaml` (OpenAPI
3.1): o `verify` do backend falha se o arquivo não for igual ao gerado, e os testes conferem cada resposta da
API contra ele. Com o sistema no ar e um admin logado, ele também sai em `/api/v1/docs/` (navegável) e
`/api/v1/schema/`. Todas as rotas ficam sob `/api/v1/`, falam JSON e usam nomes de recursos e campos em
português. O contrato declara a sessão do site e o token do app em cada rota logada, e o envelope de erro
(`Erro`) nas respostas de erro de cada operação.

### Autenticação

O site usa a sessão no servidor, em cookie (ADR-008); o app usa o token da sessão do aplicativo (ADR-023).

Sessão do site, sem token no corpo das respostas:

1. `GET /api/v1/acesso/sessao/` devolve quem está logado (`{"usuario": null}` se ninguém) e entrega o cookie
   `csrftoken`.
2. `POST /api/v1/acesso/sessao/` com `identificador` (nome de usuário ou e-mail) e `senha` abre a sessão: a resposta
   traz o cookie `sessionid`, que é `HttpOnly`.
3. Toda escrita (`POST`, `PUT`, `DELETE`) precisa do cabeçalho `X-CSRFToken` com o valor do cookie `csrftoken`. Sem ele, a
   resposta é 403 `CSRF_FAILED`.
4. `DELETE /api/v1/acesso/sessao/` encerra a sessão.

A sessão acaba depois de 7 dias sem uso. Desativar o usuário, trocar a senha ou concluir a troca do
e-mail encerra as sessões na requisição seguinte.

Os cookies são marcados como `Secure` quando `DJANGO_DEBUG=0`. Navegadores aceitam isso em `http://localhost`;
ferramentas como o `curl` também. Bibliotecas que não enviam cookie `Secure` por HTTP precisam ser configuradas.

O login com o Google usa `POST /api/v1/acesso/sessao/google/` com a `credencial` devolvida pelo botão do Google.

Sessão do aplicativo, com token de acesso (ADR-023):

1. `POST /api/v1/acesso/app/sessao/` com `identificador`, `senha` e `aparelho` (`instalacao_id`, `plataforma`
   `ANDROID` ou `IOS`, `modelo`), ou `POST /api/v1/acesso/app/sessao/google/` com `credencial` e `aparelho`,
   abre a sessão do aplicativo e devolve `token_de_acesso`, `sessao` e `usuario`. O token aparece só nessa
   resposta, com `Cache-Control: no-store`; o servidor guarda só o hash dele.
2. Toda requisição do app leva `Authorization: Bearer <token_de_acesso>`, sem cookie e sem CSRF. Com esse
   cabeçalho, só o token decide: token ausente, inválido, de sessão encerrada ou vencida, ou de usuário
   inativo, responde 401 `NOT_AUTHENTICATED`, mesmo com um cookie válido junto.
3. `GET /api/v1/acesso/app/sessao/` devolve o usuário e a sessão atual; `DELETE` encerra a sessão. Os dois só
   aceitam o token.
4. As rotas abertas do app ficam sob `/api/v1/acesso/app/` (convite, cadastro, verificação, reenvio,
   recuperação e redefinição), com as mesmas respostas e limites das do site. Elas não leem nem gravam cookie
   e não pedem CSRF.

A sessão do aplicativo acaba depois de 30 dias sem uso, ao sair, ao ser encerrada pelo usuário ou pelo admin,
ao redefinir a senha, ao concluir a troca do e-mail, ao desativar o usuário, com um login novo na mesma
instalação, ou quando o usuário passa de 5 sessões válidas (a de último uso mais antigo sai). Ela nunca é apagada:
o registro guarda quando e por quê.

Troca do e-mail (RF-182 e RF-183):

1. O admin pede em `POST /api/v1/acesso/usuarios/{id}/trocar-email/`. Nada muda na conta: o endereço novo recebe um
   link, que vale 24 horas e uma vez, e o atual, um aviso.
2. Quem abre o link consulta a troca (`acesso/trocas-de-email/consultar/`), que devolve o endereço novo e se pede a
   senha, e a conclui (`…/confirmar/`) com a senha da conta. Um pedido novo, ou desativar a conta, cancela o que estava em aberto.
3. Concluir encerra todas as sessões, do site e do app, desfaz o vínculo com o Google, invalida os links de senha
   enviados antes e avisa o endereço antigo.
4. Quem perdeu a senha e o e-mail depende de `manage.py trocar_email <nome de usuário>`, no servidor: o link dele
   dispensa a senha.

As duas rotas do link não existem em `acesso/app/`. O link colado no app abre o site.

Anonimização (RF-180 e RF-184):

1. O admin confirma em `POST /api/v1/acesso/usuarios/{id}/anonimizar/`, com a data do pedido, o nome de usuário da
   conta e a própria senha, que tem os limites de tentativas do login. Só no site; o app mostra a conta como ela ficou.
2. Saem também o modelo dos aparelhos, o texto dos avisos que citam o nome e os relatórios já gerados. Ficam os
   lançamentos, as decisões e o histórico, com o marcador, e o que alguém escreveu ou anexou.
3. Ao restaurar uma cópia, o roteiro refaz as anonimizações feitas depois dela antes de os dados entrarem no ar
   (`infra/README.md`). Se não conseguir, nada é trocado.

Cadastro que aguarda verificação (RF-206 e RF-207):

1. O admin reenvia o link em `POST /api/v1/acesso/usuarios/{id}/reenviar-verificacao/`. O e-mail diz até quando o
   link vale de verdade, porque o prazo é o do cadastro (RN-057). A API confirma o pedido, não a entrega: uma caixa
   cheia só devolve o erro depois, ao e-mail do clube.
2. O admin exclui o cadastro em `POST …/{id}/excluir-cadastro/`. A linha sai do mesmo jeito que no descarte de 24
   horas. O registro, com quem excluiu, fica também no histórico do convite, porque o do usuário deixa de abrir.
3. Excluir e verificar ao mesmo tempo: vale o que chegar primeiro. A conta que acabou de ser verificada não é
   excluída.

Ninguém ativa uma conta sem o e-mail verificado, nem o admin: é por ele que a senha é redefinida (RN-041).

### Erros

Toda resposta de erro tem o mesmo envelope, com um código estável:

```json
{"error": {"code": "CREDENCIAIS_INVALIDAS", "message": "Usuário ou senha inválidos.", "details": null}}
```

Em `VALIDATION_ERROR`, `details` traz os motivos por campo. Quando o campo é uma lista, como os itens do gasto
e as parcelas da renegociação, os motivos vêm pela posição, a partir de zero, só dos itens recusados:
`{"itens": {"1": {"valor": [{"message": "…"}]}}}`. Algumas recusas com código próprio, como `DATA_FUTURA`,
também dizem o campo em `details`. No período dos relatórios e no mês do dashboard e do calendário, o
motivo cita o formato que a pessoa digita (`dd/mm/aaaa` e `mm/aaaa`), e não o da API. O calendário
e o histórico de eventos, o mês do dashboard e o período dos relatórios aceitam os anos de 2000 a 2100.

As recusas de identificador, de data e de campo vazio dizem o que fazer ("Escolha uma opção da lista.",
"Informe uma data válida.", "Preencha este campo."), sem citar UUID nem formato. O `code` delas continua `invalid`
ou `blank`.

Um gasto tem até 100 itens, e uma renegociação, até 60 parcelas. A soma deles respeita o limite de um valor,
R$ 9.999.999.999,99. Acima disso, a recusa é `VALIDATION_ERROR` em `itens` ou em `parcelas`.

| Código | HTTP | Quando |
| --- | --- | --- |
| `NOT_AUTHENTICATED` | 401 | Rota protegida sem sessão |
| `PERMISSION_DENIED` | 403 | Logado, sem permissão (por exemplo, sem ser admin) |
| `CSRF_FAILED` | 403 | Escrita sem o token CSRF válido |
| `VALIDATION_ERROR` | 400 | Campo ausente, mal formatado, arquivo inválido ou senha fora da política |
| `NOT_FOUND` | 404 | Recurso, rota ou ativo de marca desvinculado ou inexistente |
| `MUITAS_TENTATIVAS` | 429 | Limite de tentativas de login ou de requisições por IP; por hora, mais de 5 correções do nome de uma conta ou 20 do mesmo admin, e mais de 3 pedidos de troca de e-mail para a mesma conta ou o mesmo endereço, ou 10 do mesmo admin |
| `INDISPONIVEL` | 503 | O limite de tentativas não pôde ser conferido (login, cadastro, convite, recuperação de senha): nada foi feito, e basta tentar de novo em alguns minutos |
| `CREDENCIAIS_INVALIDAS` | 401 | Identificador ou senha errados, conta inexistente ou inativa |
| `EMAIL_NAO_VERIFICADO` | 403 | Senha certa numa conta que aguarda verificação |
| `CONVITE_INVALIDO` | 404 | Convite usado, expirado, revogado ou inexistente |
| `NOME_DE_USUARIO_EM_USO`, `EMAIL_EM_USO` | 409 | Cadastro com dado já usado; `EMAIL_EM_USO`, também ao pedir ou concluir a troca do e-mail |
| `LINK_INVALIDO` | 400 | Link de verificação, de recuperação ou de troca de e-mail inválido, usado, cancelado ou vencido, sem dizer qual |
| `GOOGLE_INVALIDO` | 401 | Credencial do Google recusada, ou login com Google não configurado |
| `ACESSO_SO_POR_CONVITE` | 403 | Login com Google de quem não tem conta |
| `CONTA_JA_EXISTE` | 409 | Cadastro com Google de um e-mail que já tem conta |
| `NAO_PODE_ALTERAR_A_SI_MESMO` | 422 | Desativar a si mesmo ou tirar o próprio papel de admin |
| `CONVITE_NAO_ESTA_ATIVO`, `CONVITE_NAO_PODE_SER_REGENERADO` | 422 | Ação fora da situação do convite |
| `USUARIO_NAO_ESTA_ATIVO`, `USUARIO_NAO_ESTA_INATIVO`, `USUARIO_JA_E_ADMIN`, `USUARIO_NAO_E_ADMIN` | 422 | Ação fora da situação do usuário |
| `USUARIO_NAO_AGUARDA_VERIFICACAO` | 422 | Reenviar o link ou excluir o cadastro de quem já verificou o e-mail |
| `PRAZO_DE_VERIFICACAO_VENCIDO` | 422 | Reenviar o link de um cadastro com mais de 24 horas |
| `CONTA_ANONIMIZADA` | 409 | Qualquer ação sobre uma conta já anonimizada |
| `CONTA_COM_PENDENCIAS` | 409 | Anonimizar com algo da pessoa em andamento; `details` traz a quantidade de `cobrancas`, `saidas`, `solicitacoes` ou `eventos` |
| `NOME_EM_USO` | 409 | Cargo ou setor com nome já usado (sem diferenciar maiúsculas) |
| `CARGO_EM_USO`, `SETOR_EM_USO` | 422 | Desativar cargo ou setor que usuários ativos têm; `details.usuarios` traz a quantidade |
| `CARGO_INATIVO`, `SETOR_INATIVO` | 422 | Classificar com cargo ou setor inativo |
| `JA_ESTA_ATIVO`, `JA_ESTA_INATIVO` | 422 | Reativar o que está ativo, ou desativar o que está inativo |
| `USUARIO_NAO_ESTA_ATIVO` | 422 | Também ao classificar usuário que não está ativo, ao pedir a troca do e-mail dele e ao corrigir o nome de quem aguarda verificação |
| `ACESSO_TOTAL_SO_PARA_USUARIO` | 422 | Conceder o acesso total a cargo ou setor |
| `CONCESSAO_JA_REVOGADA` | 422 | Revogar uma concessão já revogada |
| `SO_O_SOLICITANTE` | 403 | Retirar, reenviar ou editar a solicitação de outra pessoa |
| `SOLICITANTE_NAO_DECIDE` | 403 | O solicitante tenta decidir o próprio pedido sem a auto-aprovação |
| `APROVADOR_NAO_INDICADO` | 422 | Quem aprovaria o próprio pedido envia sem indicar outro aprovador |
| `APROVADOR_INVALIDO` | 422 | O indicado é o próprio solicitante, inativo, sem cargo ou inexistente; ou indica quem não precisa indicar |
| `NAO_ESTA_EM_ANALISE` | 422 | Retirar, aprovar, contestar ou recusar fora da análise |
| `NAO_ESTA_CONTESTADA_NEM_RETIRADA`, `NAO_ESTA_RECUSADA`, `NAO_PODE_EDITAR`, `NAO_PODE_CANCELAR` | 422 | Reenviar, reabrir, editar ou cancelar fora da situação certa |
| `VERSAO_DESATUALIZADA` | 409 | Aprovar, contestar ou recusar uma versão que já não é a atual: o pedido foi reenviado ou editado depois de lido |
| `COMPLEMENTO_ACIMA_DA_DIFERENCA` | 422 | Complemento acima da diferença entre o gasto e o enviado, ou gasto que diz ser complemento sem ter sido pedido pela saída |
| `TETO_SEM_VALOR` | 422 | Teto sugerido numa solicitação cujo tipo não tem valor |
| `MOTIVO_JA_EXISTE` | 409 | Motivo com o texto de outro do mesmo tipo de decisão, ativo ou inativo (sem diferenciar maiúsculas) |
| `SO_O_DEVEDOR`, `DEVEDOR_NAO_VALIDA`, `DEVEDOR_NAO_DECIDE`, `REGISTRADOR_NAO_VALIDA` | 403 | Ação exclusiva do devedor ou tentativa de autovalidação/autodecisão no financeiro |
| `CATEGORIA_JA_EXISTE` | 409 | Categoria financeira com o mesmo nome e natureza, ou categoria de evento ou de documento com o mesmo nome |
| `CHAVE_PIX_EM_USO`, `CATEGORIA_EM_USO` | 409 | Desativar a chave Pix ou a categoria financeira que recorrências ativas usam; `details.recorrencias` traz a quantidade |
| `CHAVE_PIX_PADRAO_ALTERADA` | 409 | Outra chave Pix foi definida como padrão ao mesmo tempo |
| `CHAVE_PIX_JA_CADASTRADA` | 409 | A chave Pix já está cadastrada, ativa ou desativada, no cadastro ou na edição; ou já há outra igual ativa, na reativação |
| `CHAVE_PIX_PADRAO_NAO_CONFIGURADA`, `CHAVE_PIX_INATIVA`, `CATEGORIA_INATIVA`, `DEVEDOR_INATIVO`, `RECEBEDOR_INVALIDO` | 422 | Dependência ausente ou inativa em cobrança, pagamento, recorrência, entrada ou documento novo |
| `VALOR_INVALIDO`, `VENCIMENTO_NO_PASSADO`, `PARCELAS_INVALIDAS`, `COBRANCA_JA_GERADA` | 422 | Valores inválidos ou duplicidade de competência |
| `NAO_ACEITA_PAGAMENTO`, `NAO_ESTA_EM_VALIDACAO`, `NAO_ACEITA_QUESTIONAMENTO`, `QUESTIONAMENTO_JA_ABERTO`, `SEM_QUESTIONAMENTO_ABERTO`, `NAO_PODE_ISENTAR`, `SEM_CONVOCACAO_ABERTA`, `NAO_ESTA_ATRASADA`, `NAO_ESTA_PAGA`, `SUSPENSAO_JA_ENCERRADA` | 422 | Comando incompatível com a situação atual de cobrança, pagamento, entrada ou suspensão |
| `PAGAMENTO_DESATUALIZADO`, `QUESTIONAMENTO_DESATUALIZADO`, `PRESTACAO_DESATUALIZADA` | 409 | Decidir um pagamento ou um questionamento, ou conferir uma prestação de contas, que já foi trocado por outro depois de lido |
| `SOLICITANTE_NAO_LIQUIDA` | 403 | Quem pediu o gasto tenta conferir ou liquidar a própria saída, ou validar ou rejeitar a devolução da própria sobra |
| `QUEM_PRESTOU_NAO_LIQUIDA` | 403 | Quem prestou contas no lugar do solicitante desativado tenta conferir a prestação ou liquidar a saída |
| `NAO_AGUARDA_ENVIO`, `VALOR_ACIMA_DO_APROVADO` | 422 | Enviar recurso a uma saída, ou a um complemento, que não o espera; enviar mais do que foi aprovado |
| `NAO_AGUARDA_PRESTACAO`, `NAO_ESTA_EM_CONFERENCIA` | 422 | Prestar contas fora da vez; devolver a prestação, pedir complemento ou liquidar uma saída que não está em conferência |
| `NAO_ACEITA_DEVOLUCAO`, `DEVOLUCAO_ACIMA_DO_ENVIADO` | 422 | Devolver sobra fora da situação, ou mais do que foi enviado |
| `NAO_HA_EXCESSO_PARA_COMPLEMENTO`, `COMPLEMENTO_JA_EM_ANDAMENTO` | 422 | Pedir complemento sem ter gasto mais do que recebeu, ou com outro em andamento ou aprovado à espera de envio |
| `DEVOLUCAO_PENDENTE`, `DIFERENCA_NAO_ACERTADA` | 422 | Liquidar com devolução em validação ou com a diferença da prestação sem acerto |
| `NAO_PODE_ESTORNAR` | 422 | Estornar cobrança, entrada ou saída fora da situação que o permite |
| `SOLICITANTE_NAO_ESTORNA`, `REGISTRADOR_NAO_ESTORNA` | 403 | Quem pediu o gasto tenta estornar a própria saída ou a devolução da sobra; quem registrou a entrada tenta estorná-la. Vale também para o admin. Se ninguém mais tem a permissão, a mensagem diz para concedê-la a outra pessoa |
| `COMANDO_DO_MODULO_DONO` | 422 | Enviar, retirar, reenviar, editar, reabrir ou cancelar pela rota do motor uma solicitação de tipo conduzido pelo módulo dono (a do evento) |
| `EVENTO_ENCERRADO` | 422 | Qualquer comando sobre evento realizado ou cancelado |
| `NAO_ESTA_RECUSADO`, `NAO_ESTA_PUBLICADO` | 422 | Reabrir evento que não está recusado; realizar ou responder presença fora de publicado |
| `EVENTO_SEM_CUSTO`, `ORCAMENTO_JA_VINCULADO` | 422 | Orçamento para evento sem custo; segundo orçamento; tirar o custo de evento com orçamento |
| `DATA_FUTURA` | 422 | Data de realização do evento, da reunião de uma ata, do pagamento, da entrada, da devolução ou do envio do recurso no futuro |
| `COMUNICADO_NAO_PUBLICADO`, `COMUNICADO_JA_PUBLICADO`, `COMUNICADO_JA_DESPUBLICADO`, `JA_ESTA_FIXADO`, `NAO_ESTA_FIXADO` | 422 | Editar, fixar, reagir ou comentar em comunicado despublicado; despublicar, republicar, fixar ou desafixar fora da situação |
| `SEM_REACAO`, `COMENTARIO_JA_OCULTO`, `COMENTARIO_NAO_ESTA_OCULTO` | 422 | Retirar a reação que não existe; ocultar o oculto ou reexibir o que não está oculto |
| `DOCUMENTO_ARQUIVADO`, `DOCUMENTO_JA_ARQUIVADO`, `DOCUMENTO_NAO_ESTA_ARQUIVADO` | 422 | Nova versão ou vínculo com documento arquivado; arquivar o arquivado ou desarquivar o vigente |
| `PEDIDOS_EM_ANDAMENTO` | 409 | Pedir um relatório com três pedidos próprios na fila ou gerando |
| `RELATORIO_NAO_DISPONIVEL` | 409 | Baixar o arquivo de um pedido que não está pronto; `details` traz a situação |
| `LIMITE_DE_ESTILOS_ATIVOS`, `NOME_DE_ESTILO_EM_USO` | 409 | Criar ou reativar um estilo com dois ativos; criar, reativar ou renomear um ativo com o nome de outro estilo ativo |
| `APLICATIVO_INVALIDO`, `ASSINATURA_DO_APLICATIVO_INVALIDA`, `APLICATIVO_DE_OUTRO_ENDERECO` | 422 | Publicar um arquivo que não é um APK legível ou é de outro pacote; sem a assinatura do clube ou com o conteúdo mudado; gerado para outro endereço. Nada é guardado |
| `PUBLICACAO_DO_APLICATIVO_DESLIGADA` | 422 | Publicar sem a impressão digital da chave configurada no servidor |
| `VERSAO_DO_APLICATIVO_ANTIGA`, `VERSAO_JA_RETIRADA` | 409 | Publicar um código menor ou igual ao maior já publicado; retirar duas vezes |
| `CHAVE_DE_IDEMPOTENCIA_REUTILIZADA` | 409 | A mesma `Idempotency-Key` com outra rota ou outro conteúdo; nada é gravado |
| `ENVIO_JA_REGISTRADO` | 409 | Repetição de um envio cuja resposta tem um segredo e não é guardada (gerar convite); a lista mostra o convite, que pode ser regenerado |
| `INTERNAL_ERROR` | 500 | Erro inesperado; o detalhe fica só no log, com o `X-Request-ID` da resposta |

Login, recuperação de senha, reenvio de verificação e convite inválido respondem do mesmo jeito exista a conta (ou o
convite) ou não.

### Recursos

| Recurso | Rotas | Quem |
| --- | --- | --- |
| Saúde | `GET health/` | Aberta |
| Sessão | `GET`, `POST`, `DELETE acesso/sessao/`; `POST acesso/sessao/google/` | Aberta (sair exige sessão) |
| Configuração pública | `GET acesso/configuracao/` | Aberta |
| Convites | `GET`, `POST acesso/convites/`; `POST acesso/convites/{id}/regenerar/`, `…/revogar/`; `GET acesso/convites/{id}/historico/` | Admin, ou quem tem a permissão `convites.gerenciar` |
| Consulta de convite | `POST acesso/convites/consultar/` | Aberta |
| Cadastro | `POST acesso/cadastros/`, `POST acesso/cadastros/google/` (`telefone` pode faltar ou vir vazio; `null` é `400`; o mesmo vale nas rotas do app) | Aberta, com convite |
| Verificação de e-mail | `POST acesso/verificacoes/`, `POST acesso/verificacoes/reenviar/` | Aberta |
| Senha | `POST acesso/senhas/recuperar/`, `POST acesso/senhas/redefinir/` | Aberta |
| Usuários | `GET acesso/usuarios/` (`?situacao=AGUARDANDO_VERIFICACAO\|ATIVO\|INATIVO`, `?busca=`); `POST acesso/usuarios/{id}/desativar/`, `…/reativar/`, `…/tornar-admin/`, `…/remover-admin/`, `…/nome/` (só `nome`, até 120 caracteres; conta ativa ou desativada, também a própria; o mesmo nome não faz nada), `…/trocar-email/` (só `email`; `202` sem corpo; só conta ativa), `…/reenviar-verificacao/` (`202` sem corpo) e `…/excluir-cadastro/` (`204`), os dois sem corpo no pedido e só para quem aguarda verificação; `GET acesso/usuarios/{id}/historico/`. Quem aguarda verificação sai com `verificar_ate`, o fim do prazo; os outros, com `null` | Admin |
| Troca de e-mail pelo link | `POST acesso/trocas-de-email/consultar/` (`token`; devolve `exige_senha` e `email_novo`); `POST acesso/trocas-de-email/confirmar/` (`token`, `senha`; `204`; senha errada é `VALIDATION_ERROR` em `senha`) | Aberta, com o link; os mesmos limites do login e das rotas abertas |
| Ações gerais em acesso | `GET acesso/acoes/` (`acoes`: `gerenciar_usuarios`, `gerenciar_convites`). Lista vazia a quem não pode, nunca `403`; sem auditoria (ADR-026). Os usuários do admin trazem `acoes` (entre elas `corrigir_nome`, `trocar_email`, `reenviar_verificacao` e `excluir_cadastro`), `papel` e `com_cargo`, e os convites trazem `acoes` | Usuário ativo, pela sessão do site ou pelo token do app |
| Ações gerais em permissões | `GET permissoes/acoes/` (`acoes`: `gerenciar_cargos`, `gerenciar_setores`, `gerenciar_permissoes`). Lista vazia a quem não é admin, nunca `403`; sem auditoria (ADR-026). Os cargos, os setores, as concessões e o detalhe de um usuário trazem as próprias `acoes` | Usuário ativo, pela sessão do site ou pelo token do app |
| Referências para classificar e conceder | `GET permissoes/referencias/` (cargos e setores ativos e usuários ativos, só `id` e `nome`) | Admin |
| Acesso total de um usuário | `POST permissoes/usuarios/{id}/acesso-total/` (201 se criou, 200 se já tinha); a revogação é a da concessão | Admin |
| Cargos e setores | `GET permissoes/cargos/`, `GET permissoes/setores/` | Admin ou diretor ativo com cargo |
| | `POST permissoes/cargos/` (e `setores/`); `POST …/{id}/renomear/`, `…/desativar/`, `…/reativar/`; `GET …/{id}/historico/` | Admin |
| Catálogo e concessões | `GET permissoes/catalogo/`; `GET`, `POST permissoes/concessoes/` (201 se criou, 200 se já existia); `POST permissoes/concessoes/{id}/revogar/` | Admin |
| Classificação e permissões de um usuário | `GET permissoes/usuarios/{id}/`; `PUT permissoes/usuarios/{id}/classificacao/` (`cargo_id` nulo tira o cargo e os setores) | Admin |
| Minhas permissões | `GET permissoes/minhas/` | Logado: só as próprias |
| Caixa de notificações | `GET notificacoes/` (`?nao_lidas=1`, `?antes=<id da última recebida>&limite=20`, de 1 a 50), `GET notificacoes/resumo/` (`nao_lidas` e `mais_recente_id`), `POST notificacoes/{id}/ler/`, `POST notificacoes/ler-todas/` (`marcadas`). Cada item traz o tipo e o ID do item (`item_tipo`, `item_id`), para o app abrir a própria tela, e o `caminho` do site | Logado: só as próprias. A de outro usuário responde 404 `NOT_FOUND`, inclusive para o admin |
| Preferências de alerta | `GET`, `PUT notificacoes/preferencias/` (`aviso_na_tela`, `email_informativos`, `push`; só as chaves enviadas mudam, e só `true` ou `false`; `push` desligado dispensa todo push) | Logado: só as próprias |
| Aparelho de push | `POST notificacoes/aparelhos/` (`token_de_push`, `plataforma` `ANDROID`; 204, sem corpo): registra o aparelho da sessão do aplicativo atual para receber push | Só com o token de acesso de uma sessão do aplicativo; a sessão do site recebe 403 `PERMISSION_DENIED` |
| Ações gerais em aprovações | `GET aprovacoes/acoes/` (`acoes`: o que quem pergunta pode ver ou iniciar em aprovações; `ver_solicitacoes` e, só ao admin, `gerenciar_motivos`). Quem não vê a gestão recebe a lista vazia, e não `403`; cada comando continua conferido na própria rota (ADR-026) | Usuário ativo, pela sessão do site ou pelo token do app |
| Tipos de solicitação | `GET aprovacoes/tipos/` (`codigo`, `nome`, `tem_valor`) | Admin ou diretor ativo com cargo |
| Solicitações | `GET aprovacoes/solicitacoes/` (`?tipo=`, `?situacao=`, `?minhas=1`, `?busca=`, `?antes=<id>`, `?limite=` de 1 a 50); `GET aprovacoes/solicitacoes/{id}/` (versões, decisões, indicação e `acoes`); `GET …/{id}/historico/`. Cada item da lista traz `setor_nome`, o setor do pedido na versão atual, ou `null` no tipo que não tem setor, e `parada`, verdadeiro só em análise há 3 dias ou mais, o prazo do lembrete (RF-121) | Admin ou diretor ativo com cargo |
| Enviar | `POST aprovacoes/solicitacoes/` (`tipo`, `conteudo`, `aprovador_indicado_id`) | Quem lê gestão e, se o tipo pede, tem a permissão de enviar |
| Comandos do solicitante | `POST aprovacoes/solicitacoes/{id}/retirar/`, `…/reenviar/` (`conteudo`), `…/editar/` (`conteudo`, `justificativa`) | O solicitante |
| Reabrir e cancelar | `POST …/{id}/reabrir/` (`justificativa`, `conteudo` opcional), `…/cancelar/` (`motivo`) | O solicitante, o admin ou quem tem `solicitacoes.reabrir` ou `solicitacoes.cancelar` |
| Decisões | `POST …/{id}/aprovar/`, `…/recusar/` (`versao`, `motivo_id`, `texto`); `…/contestar/` (`versao`, `motivo_id`, `mensagem`, `texto`, `teto_sugerido`). `versao` é a que a pessoa leu; se não for a atual, `VERSAO_DESATUALIZADA` | Quem lê gestão e tem a permissão de aprovar o tipo, ou o indicado; o solicitante só com `solicitacoes.auto_aprovar` |
| Fila de pendências | `GET aprovacoes/fila/` (os mesmos campos da lista, com `setor_nome` e `parada`) | Admin ou diretor ativo com cargo: só o que ele pode decidir |
| Motivos de decisão | `GET aprovacoes/motivos/` (`?tipo_de_decisao=`; `?todos=1` traz os inativos, só para o admin; cada motivo traz as próprias `acoes`) | Admin ou diretor ativo com cargo |
| | `POST aprovacoes/motivos/`; `POST …/{id}/editar/`, `…/desativar/`, `…/reativar/`; `GET aprovacoes/tipos-de-decisao/` | Admin |
| Categorias e chaves Pix | `GET financeiro/categorias/`, `GET financeiro/chaves-pix/` (`?todas=1` admin); `POST`, `renomear/`/`editar/`, `marcar-padrao/`, `desativar/`, `reativar/`, `historico/`. Cada item traz as próprias `acoes` | Leitura: diretor ativo com cargo; escrita e histórico: admin |
| Minhas cobranças | `GET financeiro/minhas-cobrancas/` (`?situacao=`, `?antes=`, `?limite=`). Só nesta lista, cada item traz `pagamento_registrado_em` (quando o pagamento foi enviado) e `data_pagamento` (o dia em que foi pago), do pagamento em validação ou validado; `null` sem pagamento ou com ele rejeitado | Qualquer diretor ativo (com ou sem cargo) |
| Ações gerais no financeiro | `GET financeiro/acoes/` (`acoes`: `ver_cobrancas`, `criar_cobranca`, `criar_cobrancas_em_lote`, `ver_entradas`, `registrar_entrada`, `ver_recorrencias`, `criar_recorrencia`, `ver_suspensoes`, `criar_suspensao`, `ver_saidas`, `ver_lancamentos`, `pedir_gasto`; só ao admin, `gerenciar_categorias` e `gerenciar_chaves_pix`). Lista vazia a quem não vê ou não cria, nunca `403`; sem auditoria (ADR-026) | Usuário ativo, pela sessão do site ou pelo token do app |
| Pessoas para escolha no financeiro | `GET financeiro/pessoas/?finalidade=devedor\|recebedor\|suspensao` (só `id` e `nome`, sem contato; `devedor` para quem cria cobrança; `suspensao` para quem suspende cobranças; `recebedor` para quem tem cobrança própria pagável, listando apenas gestão e admins ativos excluindo o ator; lista vazia fora do escopo; sem auditoria) | Usuário ativo, pela sessão do site ou pelo token do app |
| Cobranças e pagamentos | `GET` (com `?busca=`), `POST financeiro/cobrancas/`, `POST …/lote/`; `GET …/{id}/` (`pix_copia_e_cola`, `qrcode_svg`, `acoes`), `historico/`, `recibo/`; `POST …/pagamentos/`, `validar-pagamento/` e `rejeitar-pagamento/` (`motivo_id`, `texto` e, por enquanto opcional, `pagamento_id`: o que a pessoa conferiu; se não for o atual, `PAGAMENTO_DESATUALIZADO`), `questionar/`, `questionamento/decidir/` (com `questionamento_id`, na mesma regra), `isentar/`, `cancelar/`, `justificar-divida/`, `perdoar/`, `renegociar/`, `manter-divida/`; `GET …/pagamentos/{pag_id}/comprovante/` | Leitura de gestão (`cobrancas/`), devedor nas próprias (`minhas-cobrancas/`, detalhe, pagar, questionar, justificar, comprovante, recibo) e permissões específicas na escrita e no comprovante |
| Recorrências e suspensões | `GET`, `POST financeiro/recorrencias/`, `POST …/{id}/editar/`, `desativar/`, `GET …/historico/`; `GET`, `POST financeiro/suspensoes/`, `POST …/{id}/encerrar/`, `GET …/historico/` | Leitura: diretor com cargo; escrita: `cobrancas.criar` e `cobrancas.suspender` |
| Entradas sem devedor | `GET` (com `?busca=`), `POST financeiro/entradas/`, `GET …/resumo/` (`?busca=`, `?categoria_id=`, `?de=`, `?ate=`), `GET …/{id}/`, `historico/`, `comprovante/`, `POST …/validar/`, `rejeitar/` | Leitura: diretor com cargo; escrita: `entradas.registrar`, `entradas.validar` (≠ registrador) |
| Gastos | `GET financeiro/referencias-gastos/` (categorias, setores, `diretores_ativos`, `precisa_indicar_aprovador` e `aprovadores_elegiveis`); `POST financeiro/cotacoes/` (arquivo), `GET financeiro/cotacoes/{id}/` (download); `POST financeiro/gastos/` abre a solicitação de gasto, que segue pelas rotas de aprovações | Admin ou diretor ativo com cargo |
| Saídas: consultas | `GET financeiro/saidas/` (`?situacao=`, `?categoria_id=`, `?setor_id=`, `?solicitante_id=`, `?evento_id=`, `?de=`, `?ate=`, `?pendentes_envio=`, `?pendentes_prestacao=`, `?atrasadas=`, `?busca=`, `?antes=`, `?limite=`); `GET …/{id}/` (com `acoes`), `historico/`; `GET …/envios/{envio_id}/comprovante/`, `…/prestacoes/{prestacao_id}/comprovante/` | Admin ou diretor ativo com cargo |
| Saídas: comandos | `POST financeiro/saidas/{id}/envios/`; `…/prestacoes/`, `…/devolucoes/`, `…/complementos/`; `…/devolver-prestacao/` e `…/liquidar/` (`prestacao_id`, por enquanto opcional: a que a pessoa conferiu; se não for a vigente, `PRESTACAO_DESATUALIZADA`) | Envio: `saidas.enviar`; prestação, devolução da sobra e complemento: só o solicitante ou, se ele foi desativado, quem tem `saidas.liquidar` (menos o complemento); devolver a prestação e liquidar: `saidas.liquidar`, nunca o solicitante nem quem prestou contas por ele |
| Estornos | `POST financeiro/cobrancas/{id}/estornar/`, `financeiro/entradas/{id}/estornar/`, `financeiro/saidas/{id}/estornar/` (`motivo_id`, `justificativa`); `GET financeiro/estornos/` (`?alvo_tipo=`, `?antes=`, `?limite=`) | Estornar: `financeiro.estornar`, menos quem pediu o gasto, quem registrou a entrada e o devedor da cobrança, também sendo admin; lista: admin ou diretor ativo com cargo |
| Ações gerais em eventos | `GET eventos/acoes/` (`acoes`: `ver_eventos`, `propor_evento` e, só ao admin, `gerenciar_categorias`). Lista vazia a quem não lê a gestão, nunca `403`; sem auditoria (ADR-026) | Usuário ativo, pela sessão do site ou pelo token do app |
| Eventos: consultas | `GET eventos/referencias/` (categorias ativas; `precisa_indicar_aprovador` e `aprovadores_elegiveis`, só `id` e `nome` e sem o próprio usuário, pela regra do motor); `GET eventos/calendario/?mes=AAAA-MM` (publicados e realizados do mês, pela data local); `GET eventos/` (`?situacao=`, `?categoria_id=`, `?de=`, `?ate=`, `?busca=`, `?antes=`, `?limite=`); `GET eventos/{id}/` (dados, solicitações, orçamento, presenças, realização, cancelamento e `acoes`); `GET …/{id}/historico/` | Admin ou diretor ativo com cargo |
| Eventos: comandos | `POST eventos/` (`eventos.propor`); `POST …/{id}/editar/`, `…/reabrir/` (proponente ou `eventos.aprovar`); `…/orcamento/` (`eventos.aprovar`); `…/presenca/` (diretor ativo com cargo); `…/realizar/` (proponente, `eventos.aprovar` ou admin); `…/cancelar/` (proponente, `eventos.cancelar` ou admin) | Conferido na rota e no serviço |
| Categorias de evento | `GET eventos/categorias/` (`?todas=1` só para o admin); `POST eventos/categorias/`, `POST …/{id}/editar/`, `…/desativar/`, `…/reativar/`. Cada categoria traz as próprias `acoes` | Leitura: diretor com cargo; escrita: admin |
| Ações gerais na comunicação | `GET comunicacao/acoes/` (`acoes`: `ver_documentos`, `enviar_documento`, `registrar_ata`, `ver_feed`, `publicar_comunicado`, `ver_despublicados` e, só ao admin, `gerenciar_categorias`). Lista vazia a quem não lê a gestão, nunca `403`; sem auditoria (ADR-026) | Usuário ativo, pela sessão do site ou pelo token do app |
| Comunicação: consultas | `GET comunicacao/referencias/`; `GET comunicacao/comunicados/` (`?tipo=COMUNICADO\|PAUTA`, `?busca=`, `?antes=`, `?limite=`; os fixados vêm em `fixados`, só na primeira página e sob os mesmos filtros); `GET …/despublicados/` (os que o ator pode ver); `GET …/{id}/` (dados, autor, documentos, reações com quem reagiu, `acoes`); `GET …/{id}/comentarios/` (`?depois=`, `?limite=`, do mais antigo ao mais novo; o oculto só para quem pode vê-lo) | Admin ou diretor ativo com cargo |
| Comunicação: comandos | `POST comunicacao/comunicados/` (`comunicacao.publicar`); `POST …/{id}/editar/`, `…/despublicar/`, `…/republicar/` (o autor com `comunicacao.publicar`, ou `comunicacao.gerenciar`); `…/fixar/`, `…/desafixar/` (`comunicacao.gerenciar`); `…/reacao/` (repetir o tipo retira), `…/reacao/retirar/`, `…/comentarios/` (diretor com cargo); `POST comunicacao/comentarios/{id}/editar/`, `…/ocultar/`, `…/reexibir/` (o serviço confere autoria ou `comunicacao.gerenciar`) | Conferido na rota e no serviço |
| Documentos e atas | `GET comunicacao/documentos/` (`?categoria_id=`, `?tipo=`, `?titulo=`, `?arquivados=1`, `?antes=`, `?limite=`); `GET …/{id}/` (versões e comunicados que o indexam); `GET …/{id}/arquivo/` e `…/{id}/versoes/{numero}/arquivo/` (download pela rota autenticada, `nosniff` e `no-store`, sem URL pública); `POST …/` (`comunicacao.enviar_documentos`), `POST …/atas/` (`comunicacao.registrar_atas`), ambos em multipart; `POST …/{id}/versoes/` (multipart), `…/arquivar/`, `…/desarquivar/` (quem enviou, ou `comunicacao.gerenciar`) | Leitura e download: diretor com cargo |
| Perfil | `GET relatorios/perfil/` (o próprio) e `GET relatorios/perfil/{usuario_id}/` (dados, primeira página de cobranças e de eventos, e a contagem de notificações só no próprio); `GET …/cobrancas/` e `…/eventos/` (`?antes=`, `?limite=` até 50), também por usuário. Só leitura: sem rota de escrita em `relatorios` | Dono ou admin, conferido no serviço antes de qualquer consulta; outro diretor recebe `403`, até para ID inexistente; só o admin recebe `404`; a consulta do admin ao perfil de outro é auditada (`PERFIL_CONSULTADO`) |
| Dashboard | `GET relatorios/dashboard/` (`?mes=AAAA-MM`, padrão o corrente; mês futuro ou inválido é `400`): o completo (`tipo: COMPLETO`) com os números do mês e de hoje, próximos eventos, últimos comunicados e as próprias cobranças (`do_mes.proporcao` e `hoje.proporcao`: as duas partes de cada gráfico em milésimos, ou `null` quando não há o que desenhar; `do_mes.saldo_acumulado` é o do mês escolhido, e `hoje.saldo_acumulado`, o de hoje, que não muda com o mês), ou o básico (`tipo: BASICO`) com as próprias cobranças e as notificações não lidas. Só leitura | Usuário ativo; o completo para quem lê gestão, o básico para o ativo sem cargo, escolhido no serviço |
| Relatórios em PDF e CSV | `GET relatorios/tipos/` (os tipos que o usuário pode gerar: código, nome, formatos e a forma dos parâmetros, `PERIODO`, `PERIODO_E_PENDENTES`, `MESES` ou `NENHUM`, e `em_tela`, se também abre na tela); `POST relatorios/pedidos/` (`tipo`, `formato`, `parametros`; `202` com o pedido na fila); `GET relatorios/pedidos/` (`?antes=`, `?limite=` de 1 a 50, padrão 20: os próprios, mais novos primeiro); `GET …/{id}/`; `GET …/{id}/arquivo/` (`attachment`, `nosniff`, `private, no-store`); `POST …/{id}/repetir/` (sem corpo; cria um pedido novo com o mesmo tipo, formato e parâmetros do próprio; `202`; valem as regras de um pedido novo, e o tipo que saiu do catálogo ou o parâmetro que deixou de valer é `400`). O pedido sai com `id`, `tipo`, `tipo_nome`, `formato`, `parametros`, `situacao`, `pedido_em`, `concluido_em`, `expira_em`, `disponivel`, `codigo_da_falha` e `acoes` (`baixar`, `pedir_de_novo`, conforme a situação, a disponibilidade e a permissão de quem pergunta), nunca a chave do arquivo | Usuário ativo; os seis do clube para quem lê gestão, "Meus dados" para todo ativo; pedido de outro ou inexistente é `403`, até para o admin; a permissão do tipo é conferida de novo no download; o pedido é auditado (`RELATORIO_PEDIDO`), o download não |
| Relatório na tela | `GET relatorios/em-tela/` (`?tipo=` e os parâmetros do tipo, os mesmos do pedido: `de`, `ate`, `mes` e `so_pendentes`, `true` ou `false`; `?tabela=`, a posição de uma tabela, com `?a_partir_de=`, para pedir só ela, a partir de uma linha). Traz `tipo`, `titulo`, `parametros` (o texto do período), `resumo` (`rotulo`, `valor` e `tipo`) e `tabelas` (`posicao`, `titulo`, `colunas` com `nome` e `tipo`, `linhas`, `a_partir_de`, `total_de_linhas` e `versao`), sem nada formatado: `DINHEIRO` como texto decimal, `DATA` em ISO, `SIM_NAO` como booleano. Até 100 linhas por tabela em cada resposta. A `versao` muda quando qualquer linha da tabela muda, e o cliente só emenda partes com a mesma. "Meus dados" é `400` em `tipo`, e o período acima de 12 meses, `400` em `ate` | Usuário ativo que lê a gestão, conferido no serviço pela mesma regra do pedido |
| Lançamentos | `GET financeiro/lancamentos/` (`?de=`, `?ate=`, `?categoria_id=`, `?tipo=COBRANCA\|ENTRADA\|SAIDA\|ESTORNO`, `?estado=EM_ABERTO\|EM_VALIDACAO\|REALIZADO\|ENCERRADO_SEM_VALOR\|ESTORNADO`, `?busca=`, `?antes=<tipo>:<id>`, `?limite=` de 1 a 50): cobranças, entradas, saídas e estornos, do mais novo para o mais antigo pela data de referência; o estorno sai negativo e aponta o `original` | Admin ou diretor ativo com cargo |
| Sessão do aplicativo | `POST`, `GET`, `DELETE acesso/app/sessao/`; `POST acesso/app/sessao/google/` | Login aberto; `GET` e `DELETE` só com o token |
| Rotas abertas do app | `POST acesso/app/convites/consultar/`, `acesso/app/cadastros/`, `acesso/app/cadastros/google/` (devolve o token), `acesso/app/verificacoes/`, `acesso/app/verificacoes/reenviar/`, `acesso/app/senhas/recuperar/`, `acesso/app/senhas/redefinir/` | Abertas, sem cookie e sem CSRF; os mesmos limites das do site |
| Minhas sessões do aplicativo | `GET acesso/sessoes-do-aplicativo/` (`id`, `plataforma`, `modelo`, `criada_em`, `ultimo_uso_em`, `atual`); `POST …/{id}/encerrar/` (204, também para a já encerrada); `POST …/encerrar-todas/` (`encerradas`, inclusive a atual) | Usuário ativo, com token ou cookie; só as próprias: a de outro responde `404` |
| Sessões do aplicativo de um usuário | `GET acesso/usuarios/{id}/sessoes-do-aplicativo/`; `POST …/{sessao_id}/encerrar/`; `POST …/encerrar-todas/` | Admin |
| Telefone próprio | `POST acesso/telefone/` só com o campo `telefone` (outra chave é `400`); troca ou, com o texto vazio, apaga, e audita `TELEFONE_ALTERADO` sem o número. `null` ou só separadores é `400` | Usuário ativo, só o próprio |
| Categorias de documento | `GET comunicacao/categorias/` (`?todas=1` só para o admin); `POST comunicacao/categorias/`, `POST …/{id}/editar/`, `…/desativar/`, `…/reativar/`. Cada categoria traz as próprias `acoes` | Leitura: diretor com cargo; escrita: admin |
| Ações gerais em marca | `GET marca/acoes/` (`acoes`: `gerenciar_marca` para quem pode gerenciar a marca, incluindo admin e acesso total). Lista vazia a quem não pode, nunca `403`; sem auditoria (ADR-026) | Usuário ativo, pela sessão do site ou pelo token do app |
| Marca e ativos | `GET`, `PUT marca/`; `POST marca/ativos/`; `GET marca/ativos/{ativo_id}/`; `POST marca/restaurar/`; `GET marca/historico/` (`?antes=<id do último registro recebido>`, `?limite=` de 1 a 50, 20 só com `antes`; do mais novo para o mais antigo, com o `id` de cada registro, `ator_id` e `ator`, `id` e `nome`, nulo quando foi o sistema; um `antes` que não é do histórico da marca é `400`). Sem `antes` nem `limite`, responde como antes das páginas, para o app já instalado: a lista inteira, sem o `id` dos registros. A leitura da marca, e a resposta de quem a altera, trazem `estilos`: só os ativos, com `id`, `nome`, `base`, `cor`, `tokens` e `marca_no_destaque` | Leitura vigente e ativo atualmente vinculado: aberta (ativo desvinculado responde `404`); upload, edição, restauração e histórico: admin ou permissão `marca.gerenciar` |
| Estilos do clube | `GET marca/estilos/` (os ativos e os desativados, com `ativo` e `sinal_parecido`); `POST marca/estilos/` (`nome`, `base` `claro` ou `escuro`, `cor` `#RRGGBB`; `201`); `GET marca/estilos/previa/?base=&cor=` (só calcula); `POST marca/estilos/{id}/editar/` (os três campos), `…/desativar/`, `…/reativar/` (repetir não muda nada nem audita) | Admin ou permissão `marca.gerenciar` |
| Versão do aplicativo | `GET aplicativo/versao-atual/?codigo=` (`versao`, nula se não houver, e `atualizar`, verdadeiro só se o código informado for menor); `GET aplicativo/versoes/{id}/arquivo/` (só a versão atual; quem entrega o arquivo é o proxy) | Usuário ativo, pela sessão do site ou pelo token do app |
| Versões do aplicativo | `GET aplicativo/versoes/?limite=&antes=` (da mais nova para a mais antiga; `antes` é o código); `POST aplicativo/versoes/` (`arquivo`, `novidades`; `201`; até 60 MB, e acima disso o proxy recusa com 413, fora do envelope); `POST aplicativo/versoes/{id}/retirar/` (`motivo`) | Admin |
| Links que o app abre | `GET aplicativo/assetlinks/`, que o proxy entrega em `/.well-known/assetlinks.json`: o pacote do app e a impressão da chave que o assina, no formato do Android. Sem a impressão no servidor, `404` | Aberta |
| Contrato | `GET schema/`, `GET docs/` | Admin |

**Envio repetido (ADR-030).** 27 das 144 rotas `POST` aceitam o cabeçalho opcional `Idempotency-Key`, um UUID
gerado pelo cliente para cada envio; o contrato o declara em cada uma. São as que criam registro sem uma
situação que barre a segunda vez, mais editar comunicado, comentário e evento, e reagir. A autenticação e a
permissão da rota são conferidas antes da chave, que vale por pessoa e por 48 horas.

| Pedido | Resposta |
| --- | --- |
| Sem o cabeçalho | Como em qualquer rota: a repetição cria outro registro |
| Mesma chave, mesma rota e mesmo conteúdo | A resposta original, com o mesmo código, sem criar, auditar nem avisar de novo |
| Mesma chave com outra rota ou outro conteúdo | `CHAVE_DE_IDEMPOTENCIA_REUTILIZADA` |
| Repetição ao gerar convite | `ENVIO_JA_REGISTRADO`: o link nunca é guardado |
| Chave que não é um UUID | `VALIDATION_ERROR` |

Uma recusa não prende a chave: só a resposta de sucesso é guardada. O site e o app mandam a chave já no
primeiro envio e a guardam só em memória, em cada formulário. Quando repeti-la:

- queda, erro 5xx, resposta cortada ou sem o envelope, 401, 403 e 429 não dizem se o envio foi gravado: o
  mesmo conteúdo repete a chave;
- as outras recusas 4xx soltam só a chave daquele conteúdo, e o sucesso solta todas as do formulário;
- cada conteúdo sem resposta guarda a sua chave: quem muda um campo e volta atrás repete a primeira;
- nas rotas que mudam algo que já existe, vale só o último envio sem resposta, porque a chave de um anterior
  traria a resposta guardada sem aplicar a mudança: editar comunicado, comentário e evento, reagir, cadastrar
  chave Pix (que pode trocar a padrão) e enviar nova versão de documento (que troca a vigente);
- mudar o conteúdo, escolher o arquivo de novo ou fechar o formulário é outro envio, com outra chave.

**Busca nas listas (RF-172).** `?busca=` recebe de 2 a 100 caracteres, sem contar os espaços das pontas; fora
disso é `VALIDATION_ERROR`, e vazio é o mesmo que não mandar. Não diferencia maiúscula nem acento ("agua" acha
"água"), e `%` e `_` valem como texto. Soma-se aos filtros, não muda a ordem nem o cursor, e só recorta o que
a lista já mostraria a quem pergunta: a permissão é conferida antes, e a recusa é a mesma com qualquer busca.
O texto não vai para o log.

| Lista | Onde procura |
| --- | --- |
| Solicitações | Resumo da versão atual |
| Lançamentos | Descrição e contraparte, como a linha as mostra |
| Cobranças (gestão) e saídas | Descrição |
| Entradas | Origem |
| Eventos | Título e local |
| Feed | Título e texto |
| Usuários | Nome, nome de usuário e e-mail; nunca o telefone, que a lista não mostra |

Documentos usa `?titulo=`, de até 120 caracteres e sem mínimo, com a mesma comparação no título.

O total do alto de Entradas (`entradas/resumo/`) aceita a mesma `busca` e soma as validadas que a lista
mostra com os mesmos filtros. A situação não entra nele: só a entrada validada conta.

Notificação nunca é apagada, e só muda num caso: quando um nome é corrigido, a que o cita perde o texto
(RN-042). Não há rota `DELETE` nem preferência que desligue o registro; a rota `ler` só preenche `lida_em`
na primeira leitura. A caixa vem da mais recente para a mais antiga, e `tem_mais` diz se há outras depois da
última página; um `antes` que não é do usuário responde 400 `VALIDATION_ERROR`. Um item traz `id`, `tipo`,
`pede_acao`, `titulo`, `texto`, `caminho`, `criada_em` e `lida_em`; o texto é sempre texto, nunca HTML.

Cargo, setor e concessão nunca são apagados: não há rota `DELETE` para eles; só desativar ou revogar. O histórico
de um item (`…/historico/`) vem do mais recente para o mais antigo, com `acao`, `ator` (`id` e `nome`, ou nulo
para o sistema), `justificativa` e `criado_em`.

O token de convite, de verificação, de recuperação e de troca de e-mail vai sempre no corpo, nunca na URL da API.

Solicitação, versão, decisão e motivo nunca são apagados, e versão e decisão nunca mudam (também no banco). A ordem das conferências em toda rota de solicitação é: leitura de gestão (403), entrada (400), existência (404), quem pode (403) e situação (422); quem não lê gestão recebe 403 sem saber se o ID existe. Dinheiro vai e volta como texto com duas casas (`"150.00"`). O `conteudo` de cada versão é do módulo dono do tipo (um objeto JSON de até 64 KB) e o site o mostra como texto. O campo `acoes` do detalhe diz o que quem pergunta pode fazer agora; ele é conveniência do site, e a API confere de novo em cada comando. Não há rota para pôr em execução nem encerrar: isso é do módulo dono do tipo, pela API pública em processo.

Evento, presença e categoria de evento nunca são apagados (também no banco), e o evento realizado ou cancelado
não muda mais. A solicitação do evento é conduzida por `eventos`: as rotas do motor só a decidem. O orçamento
de um evento é uma solicitação de gasto comum, ligada ao evento por um registro do financeiro, e não pelo
conteúdo: a rota de gasto não aceita `evento_id`. Datas e horas do evento vão e voltam com fuso; entrada sem
fuso é lida no fuso do clube (`America/Sao_Paulo`).

## 5. Dados

### Convenções

- Chaves primárias: UUID versão 7, em todos os modelos.
- Referência entre módulos: por ID (campo UUID), sem chave estrangeira; dentro do módulo, chave estrangeira normal.
  A auditoria guarda só IDs.
- Dinheiro: `Decimal` com duas casas no value object `Dinheiro`; `DecimalField` no banco; texto na API (`"150.00"`).
- Nada é apagado: usuário, cargo, setor, concessão, solicitação, versão, decisão, motivo, estilo do clube e
  notificação só se desativam, revogam ou cancelam; comunicado, reação, comentário, documento e categoria de
  documento só se despublicam, retiram, ocultam, arquivam ou desativam, e as versões de comunicado,
  comentário e documento são imutáveis, também por gatilho no banco, que recusa ainda apagar um estilo. A
  trilha de auditoria é só de inserção, recusada também por gatilho no banco.
- O arquivo gerado de um relatório é derivado: expira em 7 dias e sai do armazenamento, e o pedido fica,
  como expirado (ADR-020). Anexos originais e registros do negócio nunca expiram.
- A chave de envio e a resposta guardada com ela são registro técnico, e não dado do clube: vencem em 48
  horas, e uma tarefa de hora em hora as apaga (ADR-030).
- Migrações do Django, versionadas e reversíveis, em `<modulo>/migrations/`.
- A extensão `unaccent` do PostgreSQL entra por migração do `kernel` (RF-172). Ela é confiável: basta o
  usuário do banco poder criar objetos nele. Reverter a migração a remove, sem tocar em dado.

### Aggregates e estados

| Módulo | Aggregate | Estados |
| --- | --- | --- |
| `aprovacoes` | Solicitação (com Versão e Decisão) | `EM_ANALISE`, `RETIRADA`, `CONTESTADA`, `RECUSADA`, `APROVADA`, `EM_EXECUCAO`, `ENCERRADA`, `CANCELADA` |
| `financeiro` | Cobrança | `ABERTA`, `EM_VALIDACAO`, `ATRASADA`, `PAGA`, `ISENTA`, `CANCELADA`, `PERDOADA`, `RENEGOCIADA`, `ESTORNADA` |
| `financeiro` | Saída | `AGUARDANDO_ENVIO`, `RECURSO_ENVIADO`, `EM_CONFERENCIA`, `LIQUIDADA`, `CANCELADA`, `ESTORNADA` |
| `financeiro` | Entrada, Recorrência, Suspensão, Renegociação | `Entrada`: `EM_VALIDACAO`, `VALIDADA`, `REJEITADA`, `ESTORNADA`; `Recorrência`: ativa/inativa; `Suspensão`: `VIGENTE`, `ENCERRADA`; `Renegociação`: imutável após criação |
| `eventos` | Evento | `EM_APROVACAO`, `PUBLICADO`, `RECUSADO`, `REALIZADO`, `CANCELADO` (derivado das duas solicitações por uma função só, `situacao_do_evento`) |

Os módulos de apoio (`acesso`, `permissoes`, `notificacoes`, `auditoria`, `comunicacao`, `marca`,
`relatorios`) usam camadas, sem modelo tático. `relatorios` tem uma tabela, o pedido de relatório (`NA_FILA`,
`GERANDO`, `PRONTO`, `FALHOU`, `EXPIRADO`), com quem pediu por ID e os parâmetros sem dado pessoal. Dados
pessoais tratados: nome, nome de usuário, telefone (opcional; sem ele, texto vazio, nunca nulo), e-mail e senha
(em hash Argon2); convites, verificações e recuperações guardam só o hash do token. Detalhes e pendências de LGPD
em [04-seguranca](04-seguranca.md).

Tabelas da `v1.3.0`:

- `marca_estilodoclube`: nome, fundo, cor e vaga (1 ou 2). Ativo é o que tem vaga. A vaga é única, e o nome também,
  entre os ativos e sem diferenciar maiúsculas.
- `acesso_trocadeemail`: a conta, quem pediu (nulo pelo servidor), as datas e a situação (`PENDENTE`, `CONFIRMADA`,
  `CANCELADA`, `VENCIDA`). Há no máximo uma pendente por conta. O endereço novo só existe enquanto ela está pendente, e
  o antigo, até o aviso sair, por no máximo 24 horas. Uma tarefa de hora em hora vence os pedidos e limpa os endereços.
- `acesso_usuario.anonimizado_em`: a data em que a conta foi anonimizada (RF-180); vazio nas outras. Uma trava do
  banco recusa dado da pessoa que sobre numa conta com essa data.

## 6. Critérios de aceite por marco

| Marco | Entregável | Critério de aceite |
| --- | --- | --- |
| M0 | Arquitetura: avaliação do enunciado e proposta de arquitetura, stack, estrutura e repositório, com decisões registradas | Decisões aprovadas pelo dono e especificações dos marcos seguintes geradas |
| M1 | Fundação: projeto, Docker, banco, CI no GitHub Actions, configuração por ambiente, esqueleto da API e do site | Subir tudo com um comando local e pipeline verde |
| M2 | Identidade e acesso: login Google e usuário/senha, verificação de e-mail, convite de 24 horas, cadastro, desativação | Diretor convidado se cadastra, valida o e-mail e entra pelos dois modos |
| M3 | Permissões e auditoria: catálogo, três origens, cargos, setores, categorias, painel do admin, trilha de auditoria | Admin atribui permissões por cargo, setor e individual, e cada concessão fica auditada |
| M4 | Notificações: tarefas agendadas, e-mail, caixa de notificações no site, preferências de alerta | Evento de teste gera registro, e-mail e item na caixa; usuário não desliga o registro |
| M5 | Motor de aprovações: solicitação genérica com versões, regras por setor, justificativas, reabertura, cancelamento e liquidação | Fluxos de aprovar, recusar, reabrir e editar aprovada passam nos testes, com solicitante nunca aprovando o próprio pedido sem permissão |
| M6 | Financeiro, entradas: categorias, cobranças únicas e recorrentes, mensalidade por diretor, validação, questionamento, isenção, atraso | Cobrança recorrente é gerada sozinha, notificada, paga, validada e liquidada |
| M7 | Financeiro, saídas: solicitação de recurso, envio com comprovante, prestação de contas, estorno e cancelamento | Ciclo completo de uma saída, da solicitação à liquidação, com histórico |
| M8 | Eventos: proposta, regras por tipo, calendário, histórico, encerramento e cancelamento | Evento com custo exige o Financeiro, só aprovado aparece no calendário, editar o tira de lá |
| M9 | Feed, documentos e perfil: comunicados, aba de documentos, perfil privado | Perfil só visível ao dono e ao admin; documentos acessíveis pelo feed |
| M10 | Dashboard e relatórios: dashboard completo e básico, listas e detalhes, relatórios em PDF e CSV | Números batem com os lançamentos validados e relatórios respeitam permissões |
| M11 | Personalização: cadastro de escudo e cores, temas derivados, ícones customizáveis | Sistema nasce em branco e assume a identidade configurada em todas as telas e no PDF |
| M11b | Acabamento visual: fontes locais, contraste WCAG AA em qualquer paleta, container queries, biblioteca de UI em todas as telas e tabelas/calendário responsivos | Todas as telas seguem a direção visual definida, sem estouro horizontal em 375 px, 960 px e 1366 px, com contraste WCAG AA nos três temas e sem regressão nos fluxos e PDFs |
| M12 | Produção: deploy na AWS, backups, rollback, segurança, testes ponta a ponta, documentação, limpeza do protótipo antigo | Sistema no ar na instância única, backup e rollback testados, resquícios do protótipo removidos |
| A1 | Token do app: sessão do aplicativo por senha e por Google, encerramento e rotas abertas do app | O app de teste entra, usa e sai com token; redefinir a senha, desativar ou o admin encerrar tira o acesso na requisição seguinte |
| A2 | Fundação do app: projeto, CI, contrato versionado, login, marca e tema, navegação | O app abre no emulador, entra pelos dois modos contra a API local e aplica a marca; CI verde |
| A3 | Notificações e push: canais, aparelho, preferência, caixa de entrada no app | Notificação de teste gera registro, e-mail, item na caixa do app e push no emulador; desligar o push não desliga o registro |
| A4 | Acesso pelo app: convite, cadastro, verificação, recuperação | Diretor convidado se cadastra e entra só pelo app |
| A5 | Paridade de telas: aprovações (fila, lista, detalhe e decisões) e financeiro (cobranças, pagamentos com foto, arquivo ou em mão, recorrências, suspensões e entradas), abertos também pela notificação | Quem tem acesso faz pelo app o que o site permite nas aprovações, nas cobranças e nos pagamentos, nas entradas, nas recorrências e nas suspensões, pela mesma API e sem regra no app; reenviar e editar uma solicitação ficam para o A6 |
| A6 | Paridade de telas: saídas (caixa, filas, detalhe, envio do recurso, prestação de contas, devolução, liquidação e estorno), estornos registrados, lançamentos, pedido de gasto e de complemento, reenviar e editar a solicitação de gasto, abertos também pela notificação | Quem tem acesso faz pelo app o que o site permite nas saídas e na prestação de contas, com foto, arquivo ou cotação do aparelho, pela mesma API e sem regra no app |
| A7 | Paridade de telas: eventos e calendário (agenda do mês, todos os eventos, detalhe, presença, propor, editar, reabrir, confirmar a realização, cancelar e orçamento), documentos e atas (lista, versões, enviar, registrar ata, nova versão, arquivar) e feed (fixados, reações, comentários, publicar, editar, fixar, despublicar, republicar e moderar), abertos também pela notificação | Quem lê a gestão faz pelo app o que o site permite nos eventos, nos documentos e no feed, com foto, arquivo ou cotação do aparelho, pela mesma API e sem regra no app |
| A8 | Paridade de telas: painel no "Início" com os dois gráficos e os atalhos, perfil próprio e relatórios (pedir, acompanhar, abrir e pedir de novo), também abertos pelo aviso | Quem usa o app vê o painel, o próprio perfil e os próprios relatórios, pela mesma API e sem regra no app |
| A9 | Paridade de telas: painel do admin (usuários, convites, aparelhos no app e no site, perfil de outro com aviso, cargos, setores, classificação, permissões, acesso total, motivos, categorias e chaves Pix) e personalização da marca (identidade, ativos PNG/WebP, restauração e histórico), com o aviso de novo diretor abrindo o usuário | Cada fluxo do admin e da gestão de marca no site é feito pelo app, pela mesma API, sem regra no app |
| A10 | Qualidade e segurança do app | Ponta a ponta dos fluxos críticos no emulador, no CI; revisão de segurança e LGPD da fase |
| A11 | Distribuição (depois do M12) | App instalado nos aparelhos dos diretores, falando com a API de produção por HTTPS |
| — | Etapas futuras "só documentadas" (torcedor e jogador, gestão do time, multi-cliente) | Seção de etapas futuras na documentação, sem implementação |

Critério de aceite de cada requisito: o teste automatizado que o cobre. Onde não há teste, ou ele cobre só uma
parte, a linha diz "sem teste" e o que falta.

### Matriz requisito → teste

| Requisito | Status | Testes que o cobrem |
| --- | --- | --- |
| `RNF-15` | Implementado | `backend/marca/tests/test_dominio_cores.py` (contraste WCAG AA nos três temas e em paletas extremas para `--marca-texto-destaque`, `--texto-sobre-erro`, `--borda-campo`, `--ok`, `--aviso` e `--erro`); `frontend/src/ui.test.tsx`, `frontend/src/moldura.test.tsx`, `frontend/src/notificacoes.test.tsx`, `frontend/src/App.test.tsx`, `frontend/src/dashboard.test.tsx`, `frontend/src/aprovacoes.test.tsx`, `frontend/src/financeiro.test.tsx`, `frontend/src/saidas.test.tsx`, `frontend/src/eventos.test.tsx`, `frontend/src/feed.test.tsx`, `frontend/src/permissoes.test.tsx` e `frontend/src/marcaAdmin.test.tsx`, `frontend/src/modal.test.tsx` (foco, Tab e Esc no diálogo), `frontend/src/contraste.test.ts` e `frontend/src/previaDaMarca.test.tsx` (a letra dos exemplos na pré-visualização da marca); com estilo do clube: `backend/marca/tests/test_estilos_dominio.py` e `frontend/src/estilosDoClube.test.tsx` |
| `RF-083` | Implementado | `backend/financeiro/tests/test_estorno_por_outra_pessoa.py` (quem pediu o gasto ou registrou a entrada não estorna, também sendo admin), `backend/financeiro/tests/test_parte9_estornos_e_caixa.py` (CA-03, CA-27 a CA-29 e CA-32: estorno de cobrança, entrada e saída, com o lançamento ligado ao original), `backend/financeiro/tests/test_parte10_saidas_http.py` (403 na rota da saída e na da cobrança, sem gravar nada na da cobrança, e estorno repetido recusado), `backend/financeiro/tests/test_parte9_estornos_e_caixa.py`, `backend/financeiro/tests/test_estorno_de_devolucao_e_liquidacao.py` (estorno da devolução ao mesmo tempo que a liquidação), `backend/financeiro/tests/test_textos_dos_avisos.py` (o valor em reais no aviso) |
| `RF-054, RF-055, RF-071, RF-075, RF-078` | Implementado | `backend/financeiro/tests/test_data_no_futuro.py` (data do pagamento, da entrada, do envio e da devolução), `frontend/src/comprovanteDaEntrada.test.tsx` (o campo do comprovante esvazia depois de registrar), `frontend/src/pessoasDoFinanceiro.test.tsx` (o recebedor do pagamento em mão) |
| `RF-057, RF-058, RF-062, RF-080, RF-081` | Implementado | `backend/financeiro/tests/test_decisao_sobre_o_que_foi_lido.py` (a decisão vale só para o pagamento, o questionamento ou a prestação que a pessoa conferiu) |
| `RF-076, RF-078, RF-081` | Implementado | `backend/financeiro/tests/test_prestacao_de_gasto_zero.py` (gasto zero com o motivo, devolução do recurso inteiro, liquidação, e o estorno, que não é oferecido porque não há valor a estornar) |
| `RF-012, RF-076, RF-078, RF-081` | Implementado | `backend/financeiro/tests/test_saida_de_solicitante_desativado.py` (outra pessoa presta contas pelo desativado, uma terceira liquida, e o aviso das saídas abertas) |
| `RF-071, RF-078` | Implementado | `backend/financeiro/tests/test_devolucao_da_propria_sobra.py` (quem pediu o gasto não valida nem rejeita a devolução da própria sobra, registrada por outra pessoa) |
| `RF-041, RF-042, RF-074, RF-079` | Implementado | `backend/financeiro/tests/test_aviso_de_nao_enviar.py` (o gasto ou o complemento aprovado que é cancelado, ou volta para análise, avisa quem ia enviar o recurso) |
| `RF-057, RF-063, RF-068, RF-069` | Implementado | `backend/financeiro/tests/test_encerramento_fecha_questionamento.py` (o encerramento fecha o questionamento aberto) |
| `RF-050` | Implementado | `backend/financeiro/tests/test_parte3_recorrencias.py` (CA-24 e CA-25: criar, editar só as próximas e desativar), `backend/financeiro/tests/test_edicao_da_recorrencia_exige_os_campos.py` (a edição exige a chave, a antecedência e o limite), `frontend/src/edicaoAbandonada.test.tsx`, `frontend/src/valorDigitado.test.tsx`, `frontend/src/pessoasDoFinanceiro.test.tsx`, `backend/financeiro/tests/test_rotina_isola_os_erros.py` (o início é em até 5 anos), `backend/financeiro/tests/test_dia_da_semana.py` (na semanal, 1 é segunda-feira e 7 é domingo), `frontend/src/recorrenciaSemanal.test.tsx` e `mobile/src/financeiro/diaDaSemana.test.ts` (o dia da semana por extenso) |
| `RF-026` | Implementado | `backend/auditoria/tests/test_registro.py` (quem, o quê, quando, item e justificativa; alterar e apagar recusados no modelo e no banco), `backend/permissoes/tests/test_historico.py` (CA-29), `backend/financeiro/tests/test_auditoria_do_destino_da_cobranca.py` (chave de destino na criação da cobrança e troca da chave padrão), `backend/financeiro/tests/test_auditoria_da_chave_pix.py`, `backend/financeiro/tests/test_auditoria_da_recorrencia.py` (o que mudou na edição, só pelos nomes) |
| `RF-052` | Implementado | `backend/financeiro/tests/test_dominio.py` (CA-07: Pix copia e cola com o valor e o CRC, e o QR Code), `backend/financeiro/tests/test_parte1_cobrancas.py` (CA-04, CA-07 e CA-08), `backend/financeiro/tests/test_duas_chaves_padrao_ao_mesmo_tempo.py` (duas chaves padrão ao mesmo tempo) |
| `RF-101` | Implementado (site no M9; app no A9) | `backend/relatorios/tests/test_parte1_perfil.py`, `backend/relatorios/tests/test_parte2_http.py`; app: `mobile/src/telas/perfilDeOutroUsuario.test.tsx` |
| `RF-142` | Implementado (o app avisa antes da consulta e não relê sozinho) | `backend/relatorios/tests/test_parte1_perfil.py`, `backend/relatorios/tests/test_parte2_http.py`; app: `mobile/src/telas/perfilDeOutroUsuario.test.tsx` |
| `RF-148` | Implementado | `backend/acesso/tests/test_login_do_app.py`, `backend/acesso/tests/test_autenticacao_por_token.py`, `backend/acesso/tests/test_dominio_sessao_do_aplicativo.py`; app: `mobile/src/telas/entrada.test.tsx`, `mobile/src/sessao/sessao.test.tsx` |
| `RF-149` | Implementado | `backend/acesso/tests/test_login_do_app.py`; app: `mobile/src/telas/entrada.test.tsx`, `mobile/src/sessao/sessao.test.tsx`, `mobile/src/sessao/google.test.ts` |
| `RF-150` | Implementado | `backend/acesso/tests/test_encerrar_sessoes_do_aplicativo.py`, `backend/acesso/tests/test_rotas_abertas_do_app.py`; app: `mobile/src/telas/mais.test.tsx`, `mobile/src/sessao/sessao.test.tsx`, `mobile/src/sessao/saidaSemEspera.test.tsx`, `mobile/src/telas/saidaSemEsperaNaTela.test.tsx` |
| `RF-151` | Implementado | `backend/acesso/tests/test_encerrar_sessoes_do_aplicativo.py`; `frontend/src/acessoPeloApp.test.tsx` (rótulos do histórico); `frontend/src/aparelhos.test.tsx`; app: `mobile/src/telas/meusAparelhos.test.tsx`, `backend/tests/test_push_ao_encerrar_uma_sessao.py` |
| `RF-152` | Implementado | `backend/acesso/tests/test_encerrar_sessoes_do_aplicativo.py`; `frontend/src/aparelhos.test.tsx`; app: `mobile/src/telas/aparelhosDoUsuario.test.tsx`, `mobile/src/telas/aparelhosDepoisDeDesativar.test.tsx`, `backend/tests/test_push_ao_encerrar_uma_sessao.py`, `frontend/src/confirmacaoDoAdmin.test.tsx` |
| `RF-153` | Implementado | `backend/acesso/tests/test_encerramento_pelo_sistema.py`, `backend/acesso/tests/test_login_do_app_cruzado.py` (login que cruza com a troca de senha), `backend/acesso/tests/test_troca_de_email.py` (a troca do e-mail encerra todas) |
| `RN-024` | Implementado | `backend/acesso/tests/test_usuarios_admin.py`; dois admins ao mesmo tempo: `backend/acesso/tests/test_concorrencia_dos_admins.py`, `backend/permissoes/tests/test_concorrencia_das_permissoes.py` |
| `RF-017, RF-018, RF-019` | Implementado | `backend/permissoes/tests/test_cargo_e_setor_com_trava.py` (cargo ou setor desativado ao mesmo tempo), `frontend/src/confirmacaoDoAdmin.test.tsx` |
| `RF-015, RF-016` | Implementado | `backend/permissoes/tests/test_auditoria_de_renomear.py` (nome antigo e novo na auditoria), `frontend/src/confirmacaoDoAdmin.test.tsx` |
| `RF-141` | Implementado | `backend/comunicacao/tests/test_parte4_categorias_e_download.py` (CA-28), `backend/comunicacao/tests/test_edicao_da_categoria.py` (nome antigo e novo na auditoria; mesmo nome em duas edições ao mesmo tempo), `frontend/src/confirmacaoDoAdmin.test.tsx` |
| `RF-002, RF-012, RF-020, RF-023, RF-033, RF-046, RF-047, RF-084` | Implementado | `frontend/src/confirmacaoDoAdmin.test.tsx` (a ação sensível do admin só sai depois de confirmada, e uma vez só) |
| `RF-011` | Implementado | `backend/acesso/tests/test_sessao.py` (CA-23: a sessão acaba no servidor), `frontend/src/sair.test.tsx` (a tela só diz que saiu quando a sessão acabou) |
| `RF-010` | Implementado | `backend/acesso/tests/test_senha.py` (CA-24 a CA-26), `frontend/src/falhaVisivel.test.tsx` (pedido de e-mail sem rede ou com erro da API; as listas de motivos e da cobrança que não carregam) |
| `RF-031` | Implementado | `backend/notificacoes/tests/test_rotas.py` (CA-11 e CA-14), `frontend/src/notificacoes.test.tsx` (clicar marca como lida e leva ao item), `frontend/src/trocaDeItem.test.tsx` (abrir outro item pelo sino não leva o formulário do anterior) |
| `RF-048, RF-049, RF-064` | Implementado | `frontend/src/envioUnico.test.tsx` (clique duplo), `frontend/src/valorDigitado.test.tsx` (vírgula e ponto de milhar), `frontend/src/permissoesDoFinanceiro.test.tsx` (quem tem a permissão vê o formulário), `frontend/src/pessoasDoFinanceiro.test.tsx` (a pessoa é escolhida pelo nome, na lista da finalidade) |
| `RF-134, RF-135` | Implementado | `frontend/src/envioUnico.test.tsx` (clique duplo na reação e no comentário) |
| `RF-136` | Implementado | `frontend/src/edicaoAbandonada.test.tsx` (a edição do comentário recomeça do texto atual) |
| `RF-037, RF-079` | Implementado | `frontend/src/acoesDaSolicitacao.test.tsx` (valor digitado ao reenviar, editar e no teto; motivos e categorias que não carregam) |
| `RF-036, RF-037, RF-038` | Implementado | `backend/aprovacoes/tests/test_versao_lida.py`, `backend/eventos/tests/test_versao_lida_do_evento.py`, `backend/financeiro/tests/test_versao_lida_do_gasto.py`, `frontend/src/versaoLida.test.tsx` (a decisão vale só para a versão que a pessoa leu) |
| `RF-036, RF-055, RF-079` | Implementado | `frontend/src/formularioDaAcao.test.tsx` (a resposta de uma ação só fecha o formulário dela, na solicitação, na cobrança e na saída) |
| `RF-079` | Implementado | `backend/financeiro/tests/test_origem_do_complemento.py` (só o complemento pedido pela saída declara a saída de origem) |
| `RF-104` | Implementado | `backend/financeiro/tests/test_parte14_lancamentos.py` (os quatro tipos, os filtros e quem não pode ver), `frontend/src/carregarMais.test.tsx` (página seguinte uma vez só e do filtro atual) |
| `RF-005` | Implementado | `backend/acesso/tests/test_cadastro.py` (CA-09 e CA-11), `backend/acesso/tests/test_sessao.py` (CA-10: sem o e-mail verificado, não entra), `backend/acesso/tests/test_cadastro_com_a_fila_fora_do_ar.py` (cadastro com a fila fora do ar) |
| `RF-111` | Implementado | `backend/relatorios/tests/test_pedido_perdido_na_fila.py`, `backend/relatorios/tests/test_pedido_com_a_fila_fora_do_ar.py`, `backend/relatorios/tests/test_arquivo_sem_dono.py`, `backend/relatorios/tests/test_pedidos_presos_de_hora_em_hora.py` (pedido perdido na fila e arquivo sem dono) |
| `RNF-10` | Implementado | `backend/financeiro/tests/test_parte3_recorrencias.py` (CA-21), `backend/financeiro/tests/test_parte4_questionamentos.py` (CA-29 e CA-30), `backend/financeiro/tests/test_parte5_inadimplencia.py` (CA-35), `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-12 a CA-15), `backend/eventos/tests/test_parte4_rotina_diaria.py` (CA-18 e CA-25), `backend/aprovacoes/tests/test_lembretes.py` (CA-32), `backend/acesso/tests/test_cadastro.py` (CA-12), `backend/acesso/tests/test_encerramento_pelo_sistema.py` (CA-22), `backend/kernel/tests/test_idempotencia_limpeza.py`, `backend/notificacoes/tests/test_varredura.py`, `backend/notificacoes/tests/test_fila_fora_do_ar.py`, `backend/relatorios/tests/test_parte7_rotina_diaria.py`, `backend/tests/test_fila.py`, `backend/financeiro/tests/test_rotina_repetida_no_dia.py` (três passadas no dia, e duas ao mesmo tempo), `backend/financeiro/tests/test_suspensao_vencida.py` (a suspensão vencida é encerrada uma vez), `backend/financeiro/tests/test_rotina_isola_os_erros.py` (o erro num item ou num passo não impede os outros, entra na contagem e sai na passada seguinte); `backend/tests/test_indisponivel.py` (com o cache dos limites fora, as rotas de acesso respondem 503 e depressa) |
| `RN-025` | Implementado | `backend/acesso/tests/test_sessao.py` (CA-21), `backend/acesso/tests/test_login_do_app.py` (CA-02), `backend/acesso/tests/test_convites.py` (CA-06), `backend/acesso/tests/test_senha.py` (CA-24), `backend/acesso/tests/test_cadastro.py` (reenvio), `backend/acesso/tests/test_links_com_a_fila_fora_do_ar.py` (reenvio e recuperação com a fila fora do ar) |
| `RF-033, RN-018` | Implementado | `backend/tests/test_auditoria_dos_textos_editados.py`, `backend/eventos/tests/test_edicao_da_categoria.py` (texto antigo e novo na auditoria; mesmo nome em duas edições ao mesmo tempo) |
| `RF-075` | Implementado | `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-01 a CA-07), `backend/financeiro/tests/test_parte10_saidas_http.py` (403 sem a permissão e 400 sem o comprovante), `backend/financeiro/tests/test_envio_inicial_simultaneo.py` (envio ao mesmo tempo que o cancelamento ou a edição do pedido) |
| `RF-154` | Implementado | `backend/acesso/tests/test_encerramento_pelo_sistema.py`, `backend/acesso/tests/test_dominio_sessao_do_aplicativo.py` |
| `RF-155, RF-156` | Implementado (API no A1; telas no A4, com RF-143 no app pela troca do telefone) | `backend/acesso/tests/test_rotas_abertas_do_app.py`; app: `mobile/src/acesso/link.test.ts`, `mobile/src/telas/abrirLink.test.tsx`, `mobile/src/telas/esquema.test.tsx`, `mobile/src/telas/cadastro.test.tsx`, `mobile/src/telas/cadastroGoogle.test.tsx`, `mobile/src/telas/verificacao.test.tsx`, `mobile/src/telas/reenvio.test.tsx`, `mobile/src/telas/recuperacao.test.tsx`, `mobile/src/telas/telefone.test.tsx`; telefone opcional: `backend/acesso/tests/test_telefone_opcional.py`, `mobile/src/telas/telefoneOpcional.test.tsx` |
| `RF-157` | Implementado | `backend/notificacoes/tests/test_registro_do_aparelho.py`, `backend/acesso/tests/test_sessao_da_requisicao.py`; app: `mobile/src/telas/permissao.test.tsx`, `mobile/src/notificacoes/sistema.test.ts`, `backend/notificacoes/tests/test_log_do_registro_do_aparelho.py` |
| `RF-158` | Implementado (entrega real conferida no emulador com o build de desenvolvimento) | `backend/notificacoes/tests/test_envio_de_push.py`, `backend/notificacoes/tests/test_fcm.py`, `backend/notificacoes/tests/test_preferencia_de_push.py`, `backend/notificacoes/tests/test_varredura.py`; app: `mobile/src/telas/toque.test.tsx` |
| `RF-159` | Implementado | `backend/notificacoes/tests/test_preferencia_de_push.py`, `backend/notificacoes/tests/test_rotas.py`; `frontend/src/preferenciasDeAlerta.test.tsx`; app: `mobile/src/telas/preferencias.test.tsx` |
| `RF-160` | Implementado (caixa, notificação aberta e destino único no app no A3; telas do item do A5 ao A9) | `backend/notificacoes/tests/test_destino_na_caixa.py`; app: `mobile/src/telas/caixa.test.tsx`, `mobile/src/telas/notificacaoAberta.test.tsx`, `mobile/src/notificacoes/caminho.test.js`, `mobile/src/telas/destinoDaSolicitacao.test.tsx` (solicitação, A5), `mobile/src/telas/destinoDaCobranca.test.tsx` (cobrança, A5), `mobile/src/telas/destinoDaEntrada.test.tsx` (entrada, A5), `mobile/src/telas/destinoDaSaida.test.tsx` (saída, A6), `mobile/src/financeiro/destinoDoRegistro.test.ts` (lançamento e estorno, A6), `mobile/src/telas/destinoDoEvento.test.tsx` (evento, A7), `mobile/src/telas/destinoDoComunicado.test.tsx` (comunicado e comentário, A7), `mobile/src/telas/destinoDoRelatorio.test.tsx` (relatório, A8), `backend/notificacoes/tests/test_tipos_dos_avisos_de_usuario.py` e `mobile/src/telas/destinoDoAvisoDeUsuario.test.tsx` (novo diretor, A9), `mobile/src/links/abertura.test.ts`, `mobile/src/telas/linkDepoisDoPush.test.tsx`, `mobile/src/telas/toqueComLinkAntigo.test.tsx` e `mobile/src/telas/rotasAutomaticas.test.tsx` (link e aviso com o app encerrado, A10), `mobile/src/telas/linkDuranteAAbertura.test.tsx`, `mobile/src/telas/segundoToque.test.tsx` e `mobile/src/telas/avisoDeSaidasEmAberto.test.tsx` (toques durante a abertura e lista de saídas, 1.2.0); `mobile/src/telas/toque.test.tsx` (aviso sobre o próprio acesso, 1.3.0) |
| `RF-161` | Implementado | `backend/notificacoes/tests/test_desativacao_do_aparelho.py`, `backend/tests/test_push_ao_encerrar_sessoes.py`, `backend/notificacoes/tests/test_envio_de_push.py`, `backend/tests/test_push_ao_encerrar_uma_sessao.py` |
| `RN-029` | Implementado | `backend/notificacoes/tests/test_registro_do_aparelho.py`, `backend/notificacoes/tests/test_modelos_de_push.py`, `backend/tests/test_push_ao_encerrar_sessoes.py`; app: `mobile/src/telas/saidaComPush.test.tsx`, `mobile/src/sessao/encerramentoPendente.test.tsx`, `mobile/src/telas/toque.test.tsx`, `mobile/src/telas/pushDaContaSeguinte.test.tsx` |
| `RN-030` | Implementado | `backend/notificacoes/tests/test_catalogo_do_push.py`, `backend/tests/test_push_da_isencao_e_do_cancelamento.py`, `backend/notificacoes/tests/test_envio_de_push.py`, `backend/notificacoes/tests/test_fcm.py`; app (só o ID lido do push): `mobile/src/notificacoes/sistema.test.ts` |
| `RN-031` | Implementado | `backend/financeiro/tests/test_chave_pix_repetida.py`, `backend/financeiro/tests/test_migracao_da_chave_pix_repetida.py`, `backend/financeiro/tests/test_algarismos_da_chave_pix.py`, `backend/financeiro/tests/test_conferir_chaves_pix.py`; `frontend/src/chavePixRepetida.test.tsx`, `frontend/src/cadastroDePixDepoisDaMudanca.test.tsx`; app: `mobile/src/telas/chavePixRepetida.test.tsx`, `mobile/src/telas/cadastroDePixDepoisDaMudanca.test.tsx` |
| `RN-028` | Implementado | `backend/acesso/tests/test_encerramento_pelo_sistema.py`, `backend/acesso/tests/test_instalacao_e_limite.py`; no app, o fim da sessão em qualquer 401: `mobile/src/sessao/sessao.test.tsx`; as telas de acesso só fora da sessão: `mobile/src/telas/esquema.test.tsx` |
| `RNF-17` | Implementado | `backend/acesso/tests/test_auditoria_e_evento_da_sessao_do_aplicativo.py`, `backend/acesso/tests/test_login_do_app.py`, `backend/acesso/tests/test_rotas_abertas_do_app.py`, `backend/kernel/tests/test_sem_cache.py`; aparelho: `mobile/src/sessao/armazenamento.test.ts`, `mobile/src/sessao/sessao.test.tsx`, `mobile/src/telas/seguranca.test.tsx`, `mobile/app.config.test.ts`, `mobile/src/notificacoes/seguranca.test.tsx`, `mobile/src/sessao/encerramentoPendente.test.tsx`, `mobile/src/telas/segurancaDoAcesso.test.tsx`, `mobile/src/telas/camposDoAcesso.test.tsx`, `mobile/src/telas/segurancaDasAprovacoes.test.tsx`, `mobile/src/telas/cotacao.test.tsx`, `mobile/src/api/semCacheEmDisco.test.ts`, `mobile/src/telas/segurancaDasCobrancas.test.tsx`, `mobile/src/telas/segurancaDasEntradas.test.tsx`, `mobile/src/telas/segurancaDasSaidas.test.tsx`, `mobile/src/telas/cotacaoDoGasto.test.tsx`, `mobile/src/telas/orcamentoDoEvento.test.tsx`, `mobile/src/telas/segurancaDosDocumentos.test.tsx`, `mobile/src/telas/segurancaDoFeed.test.tsx`, `mobile/src/telas/segurancaDoPainelEDoPerfil.test.tsx`, `mobile/src/telas/segurancaDosRelatorios.test.tsx`, `mobile/src/telas/segurancaDeUsuariosEConvites.test.tsx`, `mobile/src/telas/segurancaDeCatalogos.test.tsx`, `mobile/src/telas/segurancaDaMarca.test.tsx`, `mobile/src/arquivos/ativosDaMarca.test.ts`, `mobile/src/telas/segurancaDePermissoes.test.tsx`, `mobile/src/telas/anexoEmVooNoFimDaSessao.test.tsx`, `mobile/src/telas/envioEmPreparoNoFimDaSessao.test.tsx`, `mobile/src/telas/limpezaDasFotosNoFimDaSessao.test.tsx`, `mobile/src/telas/aberturaSemSessao.test.tsx`, `mobile/src/telas/confirmacaoAbertaNoFimDaSessao.test.tsx`, `mobile/src/telas/confirmacaoForteSessao.test.tsx`, `mobile/src/telas/bloqueioDeCaptura.test.tsx`, `mobile/src/telas/codigoDosArquivos.test.js`, `mobile/src/arquivos/selecaoNoFimDaSessao.test.ts`, `mobile/src/seguranca/confirmacaoForte.test.ts`, `mobile/src/seguranca/captura.test.tsx` |
| `RNF-18` | Implementado | `backend/tests/test_comando_do_contrato.py`, `backend/tests/test_contrato_da_api.py`; o `contrato-check` do `verify` do backend e do app; `mobile/scripts/contrato.test.js` |
| `RF-162` | Implementado | `mobile/src/marca/tema.test.ts`, `mobile/src/marca/marca.test.tsx`, `mobile/src/ui/ui.test.tsx`, `mobile/src/telas/escudoQueFalhou.test.tsx`, `mobile/src/telas/marcaAtivos.test.tsx`; ícone e abertura, fixados no build: `mobile/app.config.test.ts` |
| `RF-163` | Implementado (fila, lista, detalhe, decisões e comandos no A5; reenviar e editar a solicitação de gasto com o formulário do gasto no A6) | `backend/aprovacoes/tests/test_acoes_gerais.py`; app: `mobile/src/telas/abaAprovacoes.test.tsx`, `mobile/src/telas/pendencias.test.tsx`, `mobile/src/telas/solicitacoes.test.tsx`, `mobile/src/telas/detalheDaSolicitacao.test.tsx`, `mobile/src/telas/comandosDaSolicitacao.test.tsx`, `mobile/src/telas/versaoLidaNaDecisao.test.tsx`, `mobile/src/telas/cotacao.test.tsx`, `mobile/src/aprovacoes/conteudo.test.ts`, `mobile/src/formatos/dinheiro.test.ts`, `mobile/src/telas/reenviarEEditarGasto.test.tsx`, `mobile/src/telas/cotacaoAoReenviar.test.tsx`, `mobile/src/aprovacoes/versaoEditavelDoGasto.test.ts`, `mobile/src/formatos/dinheiroComPonto.test.ts`, `mobile/src/aprovacoes/decisaoAtualizaOutrasAreas.test.tsx`, `backend/aprovacoes/tests/test_teto_digitado.py`, `mobile/src/telas/avisoDaAcaoQueNaoVale.test.tsx` |
| `RF-164` | Implementado (cobranças, pagamentos, Pix, recibo, decisões da gestão, avulsa e lote, entradas sem devedor, recorrências e suspensões no A5) | `backend/financeiro/tests/test_acoes_gerais_e_pessoas.py`; app: `mobile/src/telas/abaFinanceiro.test.tsx`, `mobile/src/telas/minhasCobrancas.test.tsx`, `mobile/src/telas/cobrancasGestao.test.tsx`, `mobile/src/telas/detalheDaCobranca.test.tsx`, `mobile/src/telas/pagamentoDaCobranca.test.tsx`, `mobile/src/telas/acoesDaCobranca.test.tsx`, `mobile/src/telas/criarCobrancaELote.test.tsx`, `mobile/src/financeiro/qrcode.test.ts`, `mobile/src/financeiro/textos.test.ts`, `mobile/src/formatos/data.test.ts`, `mobile/src/telas/navegacaoFinanceiro.test.tsx`, `mobile/src/telas/entradasLista.test.tsx`, `mobile/src/telas/detalheDaEntrada.test.tsx`, `mobile/src/telas/acoesDaEntrada.test.tsx`, `mobile/src/telas/recorrenciasLista.test.tsx`, `mobile/src/telas/formularioDeRecorrencia.test.tsx`, `mobile/src/telas/suspensoesLista.test.tsx`, `mobile/src/telas/novaSuspensao.test.tsx`, `mobile/src/telas/historicosRecorrenciaSuspensao.test.tsx`, `mobile/src/financeiro/textosEntradasRecorrencias.test.ts`, `mobile/src/formatos/valorParaEdicao.test.ts`, `mobile/src/telas/toqueDuploNosEnvios.test.tsx`, `mobile/src/telas/falhaDeMotivosEReferencias.test.tsx`, `mobile/src/telas/nomeLegivelNosAnexos.test.tsx`, `mobile/src/telas/dataFuturaNoCampo.test.tsx` |
| `RF-165` | Implementado (lista, detalhe, envio do recurso, prestação de contas, devolução da prestação e da sobra, liquidação, estorno, estornos registrados, pedir o gasto e pedir o complemento no A6) | `backend/financeiro/tests/test_acoes_gerais_e_pessoas.py`, `backend/financeiro/tests/test_complemento_a_enviar.py`, `backend/financeiro/tests/test_complemento_cancelado.py`, `backend/financeiro/tests/test_complemento_reaberto.py`, `backend/financeiro/tests/test_aviso_do_complemento.py`, `backend/financeiro/tests/test_complemento_em_execucao.py`, `backend/financeiro/tests/test_complemento_simultaneo.py`, `backend/financeiro/tests/test_saldo_do_complemento.py`, `backend/financeiro/tests/test_um_complemento_por_vez.py`, `backend/financeiro/tests/test_complemento_so_da_diferenca.py`, `backend/financeiro/tests/test_formulario_do_gasto_api.py`, `backend/aprovacoes/tests/test_indicacao_de_aprovador.py`; app: `mobile/src/telas/navegacaoSaidasELancamentos.test.tsx`, `mobile/src/telas/saidasLista.test.tsx`, `mobile/src/telas/detalheDaSaida.test.tsx`, `mobile/src/telas/acoesDaSaida.test.tsx`, `mobile/src/telas/enviarRecurso.test.tsx`, `mobile/src/telas/prestarContas.test.tsx`, `mobile/src/telas/devolverSobra.test.tsx`, `mobile/src/telas/estornosRegistrados.test.tsx`, `mobile/src/financeiro/textosSaidasELancamentos.test.ts`, `mobile/src/financeiro/tiposDeDecisao.test.js`, `mobile/src/telas/pedirGasto.test.tsx`, `mobile/src/telas/aprovadorIndicado.test.tsx`, `mobile/src/telas/pedirComplemento.test.tsx`, `mobile/src/financeiro/errosDoGasto.test.ts`, `mobile/src/financeiro/textosFormularioDoGasto.test.ts`, `mobile/src/telas/toqueDuploNosEnvios.test.tsx`, `mobile/src/telas/escritaDepoisDeDesistir.test.tsx`, `backend/financeiro/tests/test_valor_malformado.py`, `backend/financeiro/tests/test_valor_digitado_nos_itens.py`, `backend/kernel/tests/test_dinheiro_digitado.py`, `mobile/src/telas/nomeLegivelNosAnexos.test.tsx`, `mobile/src/telas/cotacaoMantidaDoGasto.test.tsx` |
| `RF-166` | Implementado (eventos e calendário no app no A7: entrada pelo "Início", agenda do mês, todos os eventos, detalhe com as solicitações e a saída do orçamento, presença, propor, editar, reabrir, confirmar a realização, cancelar e abrir o orçamento) | `backend/eventos/tests/test_acoes_gerais_e_indicacao.py`; app: `mobile/src/telas/inicioComEventos.test.tsx`, `mobile/src/telas/areaDeEventos.test.tsx`, `mobile/src/telas/calendarioDeEventos.test.tsx`, `mobile/src/telas/todosOsEventos.test.tsx`, `mobile/src/telas/detalheDoEvento.test.tsx`, `mobile/src/telas/presencaNoEvento.test.tsx`, `mobile/src/telas/acoesDoEvento.test.tsx`, `mobile/src/telas/proporEvento.test.tsx`, `mobile/src/telas/editarEvento.test.tsx`, `mobile/src/telas/toqueDuploNasEdicoes.test.tsx`, `mobile/src/telas/orcamentoDoEvento.test.tsx`, `mobile/src/telas/conteudoDoEventoNaSolicitacao.test.tsx`, `mobile/src/telas/voltarEHojeNosEventos.test.tsx`, `mobile/src/telas/acessibilidadeDosEventos.test.tsx`, `mobile/src/eventos/agenda.test.ts`, `mobile/src/eventos/orcamento.test.ts`, `mobile/src/eventos/textosEventos.test.ts`, `mobile/src/formatos/dataDoEvento.test.ts`, `mobile/src/aprovacoes/conteudoDoEvento.test.ts`, `mobile/src/telas/toqueDuploNosRegistros.test.tsx`, `backend/eventos/tests/test_valor_digitado_no_orcamento.py` |
| `RF-167` | Implementado (documentos e atas e o feed no app no A7: entrada pelo "Início", lista de documentos com filtros, detalhe com as versões e os comunicados que indexam, abertura de qualquer versão no visualizador do sistema, enviar documento, registrar ata, nova versão, arquivar e desarquivar; feed com fixados, detalhe do comunicado com documentos vinculados, reações e quem reagiu, comentários, publicar, editar, fixar, desafixar, despublicar, republicar, despublicados e comentários moderados; o perfil próprio no A8: cadastro, permissões por nome, histórico de pagamentos e eventos relacionados; o perfil de outro usuário no A9, com o painel do admin) | `backend/comunicacao/tests/test_acoes_gerais.py`, `backend/comunicacao/tests/test_acoes_gerais_do_feed.py`; app: `mobile/src/telas/inicioComDocumentos.test.tsx`, `mobile/src/telas/areaDeDocumentos.test.tsx`, `mobile/src/telas/listaDeDocumentos.test.tsx`, `mobile/src/telas/filtrosDeDocumentos.test.tsx`, `mobile/src/telas/detalheDoDocumento.test.tsx`, `mobile/src/telas/abrirVersaoDoDocumento.test.tsx`, `mobile/src/telas/enviarDocumento.test.tsx`, `mobile/src/telas/registrarAta.test.tsx`, `mobile/src/telas/novaVersaoDoDocumento.test.tsx`, `mobile/src/telas/arquivarEDesarquivarDocumento.test.tsx`, `mobile/src/telas/fotoRecuperadaNosDocumentos.test.tsx`, `mobile/src/telas/documentosSemConexao.test.tsx`, `mobile/src/telas/acessibilidadeDosDocumentos.test.tsx`, `mobile/src/telas/segurancaDosDocumentos.test.tsx`, `mobile/src/documentos/textosDocumentos.test.ts`, `mobile/src/documentos/tamanhoDoArquivo.test.ts`, `mobile/src/documentos/rotulosDosDocumentos.test.ts`, `mobile/src/documentos/multipartDeDocumento.test.ts`, `mobile/src/telas/inicioComFeed.test.tsx`, `mobile/src/telas/areaDoFeed.test.tsx`, `mobile/src/telas/listaDoFeed.test.tsx`, `mobile/src/telas/detalheDoComunicado.test.tsx`, `mobile/src/telas/reacoesDoComunicado.test.tsx`, `mobile/src/telas/comentariosDoComunicado.test.tsx`, `mobile/src/telas/publicarComunicado.test.tsx`, `mobile/src/telas/editarComunicado.test.tsx`, `mobile/src/telas/acoesDoComunicado.test.tsx`, `mobile/src/telas/toqueDuploNasEdicoes.test.tsx`, `mobile/src/telas/moderacaoDeComentarios.test.tsx`, `mobile/src/telas/despublicadosDoFeed.test.tsx`, `mobile/src/telas/titulosQueAbremOComunicado.test.tsx`, `mobile/src/telas/segurancaDoFeed.test.tsx`, `mobile/src/comunicados/textosComunicados.test.ts`, `mobile/src/comunicados/rotulosDosComunicados.test.ts`, `mobile/src/ui/itemDeEscolhaComPapel.test.tsx`, `mobile/src/telas/perfilEmMais.test.tsx`, `mobile/src/telas/cadastroDoPerfil.test.tsx`, `mobile/src/telas/acessoDoPerfil.test.tsx`, `mobile/src/telas/historicoDoPerfil.test.tsx`, `mobile/src/telas/eventosDoPerfil.test.tsx`, `mobile/src/telas/perfilVazio.test.tsx`, `mobile/src/telas/perfilSemConexao.test.tsx`, `mobile/src/telas/perfilSemConexaoSemDados.test.tsx`, `mobile/src/telas/segurancaDoPainelEDoPerfil.test.tsx`, `mobile/src/telas/acessibilidadeDoPainelEDoPerfil.test.tsx`, `mobile/src/telas/toqueDuploNosRegistros.test.tsx`, `mobile/src/arquivos/nomeLegivel.test.ts` |
| `RF-168` | Implementado (lançamentos no A6; painel e relatórios no A8) | `backend/financeiro/tests/test_acoes_gerais_e_pessoas.py`, `backend/relatorios/tests/test_contrato_e_proporcao_do_painel.py`; app: `mobile/src/telas/painelCompleto.test.tsx`, `mobile/src/telas/painelAoVoltarAoInicio.test.tsx`, `mobile/src/telas/mesDoPainel.test.tsx`, `mobile/src/telas/hojeNoPainel.test.tsx`, `mobile/src/telas/graficosDoPainel.test.tsx`, `mobile/src/telas/eventosEComunicadosNoPainel.test.tsx`, `mobile/src/telas/minhasCobrancasNoPainel.test.tsx`, `mobile/src/telas/painelBasico.test.tsx`, `mobile/src/telas/painelComErro.test.tsx`, `mobile/src/telas/painelSemConexao.test.tsx`, `mobile/src/telas/atualizacaoDoPainel.test.tsx`, `mobile/src/telas/atalhosDoPainel.test.tsx`, `mobile/src/telas/lancamentos.test.tsx`, `mobile/src/financeiro/destinoDoRegistro.test.ts`, `mobile/src/telas/navegacaoSaidasELancamentos.test.tsx`, `backend/relatorios/tests/test_acoes_do_pedido.py`, `backend/relatorios/tests/test_repetir_pedido.py`, `mobile/src/telas/relatoriosEmMais.test.tsx`, `mobile/src/telas/pedirRelatorio.test.tsx`, `mobile/src/telas/meusRelatorios.test.tsx`, `mobile/src/telas/acompanhamentoDosRelatorios.test.tsx`, `mobile/src/telas/destinoDoRelatorio.test.tsx`, `mobile/src/telas/abrirRelatorio.test.tsx`, `mobile/src/telas/meusDadosNoRelatorio.test.tsx`, `mobile/src/telas/pedirRelatorioDeNovo.test.tsx`, `mobile/src/telas/relatoriosSemConexao.test.tsx`, `mobile/src/telas/acessibilidadeDosRelatorios.test.tsx`, `mobile/src/telas/segurancaDosRelatorios.test.tsx`, `mobile/src/formatos/dinheiroDoPainel.test.ts`, `mobile/src/formatos/mesDoPainel.test.ts`, `mobile/src/formatos/mesDigitado.test.ts`, `mobile/src/painel/textosDoPainel.test.ts`, `mobile/src/relatorios/corpoDoPedido.test.ts`, `mobile/src/relatorios/textosDosRelatorios.test.ts` |
| `RF-169` | Implementado (usuários, convites, aparelhos, perfil de outro usuário, cargos, setores, classificação, permissões, motivos de decisão, categorias financeiras, de evento e de documento, chaves Pix e personalização da marca no app no A9) | `backend/acesso/tests/test_acoes_gerais.py`, `backend/acesso/tests/test_acoes_dos_itens.py`, `backend/notificacoes/tests/test_tipos_dos_avisos_de_usuario.py`; app: `mobile/src/telas/administracaoEmMais.test.tsx`, `mobile/src/telas/convitesDoAdmin.test.tsx`, `mobile/src/telas/linkDoConvite.test.tsx`, `mobile/src/telas/listaDeUsuarios.test.tsx`, `mobile/src/telas/acoesDoUsuario.test.tsx`, `mobile/src/telas/aparelhosDoUsuario.test.tsx`, `mobile/src/telas/historicoDoUsuario.test.tsx`, `mobile/src/telas/perfilDeOutroUsuario.test.tsx`, `mobile/src/telas/destinoDoAvisoDeUsuario.test.tsx`, `mobile/src/telas/usuariosSemConexao.test.tsx`, `mobile/src/telas/segurancaDeUsuariosEConvites.test.tsx`, `mobile/src/telas/acessibilidadeDeUsuariosEConvites.test.tsx`, `backend/permissoes/tests/test_acoes_gerais.py`, `backend/permissoes/tests/test_referencias.py`, `backend/permissoes/tests/test_acoes_e_acesso_total.py`, `mobile/src/telas/permissoesEmMais.test.tsx`, `mobile/src/telas/cargosESetores.test.tsx`, `mobile/src/telas/classificacaoDoUsuario.test.tsx`, `mobile/src/telas/permissoesDoAdmin.test.tsx`, `mobile/src/telas/permissoesNoUsuario.test.tsx`, `mobile/src/telas/segurancaDePermissoes.test.tsx`, `backend/aprovacoes/tests/test_acoes_motivos.py`, `backend/financeiro/tests/test_acoes_catalogos.py`, `backend/eventos/tests/test_acoes_categorias.py`, `backend/comunicacao/tests/test_acoes_categorias.py`, `mobile/src/telas/catalogosEmMais.test.tsx`, `mobile/src/telas/motivosDeDecisao.test.tsx`, `mobile/src/telas/categoriasFinanceiras.test.tsx`, `mobile/src/telas/categoriasDeEventoEDocumento.test.tsx`, `mobile/src/telas/chavesPix.test.tsx`, `mobile/src/telas/segurancaDeCatalogos.test.tsx`, `backend/marca/tests/test_acoes_gerais.py`, `mobile/src/telas/marcaEmMais.test.tsx`, `mobile/src/telas/marcaIdentidade.test.tsx`, `mobile/src/telas/marcaAtivos.test.tsx`, `mobile/src/telas/marcaRestaurarEHistorico.test.tsx`, `mobile/src/telas/segurancaDaMarca.test.tsx`, `mobile/src/ui/itemDeEscolhaDesabilitado.test.tsx`, `mobile/src/arquivos/ativosDaMarca.test.ts`, `mobile/src/telas/confirmacaoForteNasAcoes.test.tsx`, `mobile/src/telas/confirmacaoForteEmPermissoes.test.tsx`, `mobile/src/telas/rolagemEmPermissoes.test.tsx`, `mobile/src/telas/criarComCampoVazio.test.tsx` (o botão "Criar" age igual em todas as telas de gestão) |
| `RF-170` | Implementado (foto, galeria e arquivo PDF/imagem como comprovante de cobrança e de entrada sem devedor no A5; do envio do recurso, da prestação de contas, da devolução da sobra e da cotação do gasto e do complemento no A6; da cotação do orçamento do evento, do documento, da ata e da nova versão de documento no A7; escudo, símbolo secundário e ícones da marca em PNG ou WebP pelo seletor de arquivos no A9) | `backend/kernel/tests/test_anexos.py` e `backend/kernel/tests/test_anexos_rotulo.py` (tipos aceitos, 5 MB e assinatura do arquivo, na API), `mobile/src/telas/pagamentoDaCobranca.test.tsx`, `mobile/src/telas/segurancaDasCobrancas.test.tsx`, `mobile/src/telas/novaEntrada.test.tsx`, `mobile/src/telas/segurancaDasEntradas.test.tsx`, `mobile/src/telas/enviarRecurso.test.tsx`, `mobile/src/telas/prestarContas.test.tsx`, `mobile/src/telas/devolverSobra.test.tsx`, `mobile/src/telas/segurancaDasSaidas.test.tsx`, `mobile/src/telas/cotacaoDoGasto.test.tsx`, `mobile/src/telas/orcamentoDoEvento.test.tsx`, `mobile/src/telas/enviarDocumento.test.tsx`, `mobile/src/telas/registrarAta.test.tsx`, `mobile/src/telas/novaVersaoDoDocumento.test.tsx`, `mobile/src/telas/segurancaDosDocumentos.test.tsx`, `mobile/src/arquivos/ativosDaMarca.test.ts`, `mobile/src/telas/marcaAtivos.test.tsx`, `mobile/src/telas/segurancaDaMarca.test.tsx`, `mobile/src/arquivos/comprovantes.test.ts` |
| `RF-171` | Implementado (base no A2; caixa e preferências no A3; telas do A5 ao A9) | `mobile/src/telas/semConexao.test.tsx`, `mobile/src/telas/falhaNasListasDeEscolha.test.tsx`, `mobile/src/sessao/sessao.test.tsx`, `mobile/src/telas/caixa.test.tsx`, `mobile/src/telas/preferencias.test.tsx`, `mobile/src/telas/toque.test.tsx`, `mobile/src/telas/cadastro.test.tsx`, `mobile/src/telas/verificacao.test.tsx`, `mobile/src/telas/telefone.test.tsx`, `mobile/src/telas/aprovacoesSemConexao.test.tsx`, `mobile/src/telas/cobrancasSemConexao.test.tsx`, `mobile/src/telas/entradasERecorrenciasSemConexao.test.tsx`, `mobile/src/telas/saidasSemConexao.test.tsx`, `mobile/src/telas/formularioDoGastoSemConexao.test.tsx`, `mobile/src/telas/eventosSemConexao.test.tsx`, `mobile/src/telas/documentosSemConexao.test.tsx`, `mobile/src/telas/feedSemConexao.test.tsx`, `mobile/src/telas/painelSemConexao.test.tsx`, `mobile/src/telas/perfilSemConexao.test.tsx`, `mobile/src/telas/perfilSemConexaoSemDados.test.tsx`, `mobile/src/telas/relatoriosSemConexao.test.tsx`, `mobile/src/telas/usuariosSemConexao.test.tsx`, `mobile/src/telas/permissoesSemConexao.test.tsx`, `mobile/src/telas/catalogosSemConexao.test.tsx`, `mobile/src/telas/marcaSemConexao.test.tsx`, `mobile/src/telas/escritaDepoisDeDesistir.test.tsx`, `mobile/src/telas/falhaDeMotivosEReferencias.test.tsx`, `mobile/plugins/escritaSemRepeticao.test.ts`, `mobile/src/telas/barraDeAbas.test.tsx` |
| `RF-172` | Em implementação (API, app e site) | `backend/tests/test_busca_nas_listas.py`, `backend/kernel/tests/test_busca.py`, `backend/aprovacoes/tests/test_busca.py`, `backend/financeiro/tests/test_busca.py`, `backend/financeiro/tests/test_resumo_das_entradas.py`, `backend/eventos/tests/test_busca.py`, `backend/comunicacao/tests/test_busca.py`, `backend/acesso/tests/test_busca.py`, `backend/notificacoes/tests/test_nao_lidas.py`, `mobile/src/telas/buscaNasListas.test.tsx`, `mobile/src/telas/filtrosNovosDasListas.test.tsx`, `frontend/src/buscaNasListas.test.tsx`, `frontend/src/campoDeBusca.test.tsx`, `backend/comunicacao/tests/test_busca_de_documentos.py` |
| `RNF-16` | Implementado no A2 (vale para todo marco do app) | `mobile/src/telas/codigo.test.js` (nenhuma tela decide por cargo, papel de admin ou código de permissão: procura cada código do catálogo, lido das declarações do backend, e qualquer `modulo.acao`; código montado por partes, como `'cobrancas.' + acao`, está sem teste), `mobile/src/financeiro/tiposDeDecisao.test.js`, `mobile/src/telas/navegacao.test.tsx`; ações gerais da API (ADR-026): `backend/aprovacoes/tests/test_acoes_gerais.py`, `backend/financeiro/tests/test_acoes_gerais_e_pessoas.py`, `mobile/src/telas/abaAprovacoes.test.tsx`, `mobile/src/telas/abaFinanceiro.test.tsx`, `mobile/src/telas/codigoDoPainel.test.js`, `backend/acesso/tests/test_acoes_gerais.py`, `backend/permissoes/tests/test_acoes_gerais.py`, `backend/marca/tests/test_acoes_gerais.py`, `mobile/src/telas/administracaoEmMais.test.tsx`, `mobile/src/telas/permissoesEmMais.test.tsx`, `mobile/src/telas/catalogosEmMais.test.tsx`, `mobile/src/telas/marcaEmMais.test.tsx`, `mobile/src/telas/buscaDePessoas.test.tsx`, `mobile/src/telas/inicioSemPedidosRepetidos.test.tsx` |
| `RNF-19` | Implementado (verificação no A2; ponta a ponta no A10) | `npm run verify` em `mobile/` (lint, tipos, contrato, testes com cobertura mínima de 80%); ponta a ponta com Maestro em `mobile/e2e/` e `.github/workflows/mobile-e2e.yml`, na `dev` e por disparo manual; dados em `backend/tests/test_semente_e2e.py`, `mobile/scripts/rotasTipadas.test.js` (rotas tipadas) |
| `RNF-20` | Implementado no A2 (distribuição no A11) | `.github/workflows/mobile.yml` com filtro de caminho, nos runners gratuitos; nenhuma conta paga |
| `RNF-21` | Implementado | `mobile/src/ui/ui.test.tsx` (alvos de 44 e rótulos), `mobile/src/marca/marca.test.tsx`, `mobile/app.config.test.ts` (fontes embutidas), `mobile/src/telas/camposDoAcesso.test.tsx` (rótulo e papel dos tocáveis do acesso), `mobile/src/telas/acessibilidadeDasCobrancas.test.tsx` (tocáveis de cobranças), `mobile/src/telas/acessibilidadeDasAprovacoes.test.tsx`, `mobile/src/telas/acessibilidadeEntradasERecorrencias.test.tsx`, `mobile/src/telas/acessibilidadeDasSaidas.test.tsx`, `mobile/src/telas/acessibilidadeDoFormularioDoGasto.test.tsx`, `mobile/src/telas/acessibilidadeDosEventos.test.tsx`, `mobile/src/telas/acessibilidadeDosDocumentos.test.tsx`, `mobile/src/telas/acessibilidadeDoFeed.test.tsx`, `mobile/src/telas/acessibilidadeDoPainelEDoPerfil.test.tsx`, `mobile/src/telas/acessibilidadeDosRelatorios.test.tsx`, `mobile/src/telas/acessibilidadeDeCatalogos.test.tsx`, `mobile/src/telas/acessibilidadeDaMarca.test.tsx`, `mobile/src/telas/acessibilidadeDeUsuariosEConvites.test.tsx`, `mobile/src/telas/acessibilidadeDePermissoes.test.tsx`, `mobile/src/telas/barraDeAbas.test.tsx`, `mobile/src/telas/buscaDePessoas.test.tsx`, `mobile/src/telas/rolagemDoCadastro.test.tsx`, `mobile/src/telas/rolagemEmPermissoes.test.tsx`, `mobile/src/ui/normalizarBusca.test.ts`, `mobile/src/ui/itemDeEscolhaComObservacao.test.tsx`, `mobile/src/financeiro/QrCodePix.test.tsx`, `mobile/src/telas/abaAtiva.test.tsx` (aba ativa marcada também sem a cor), `mobile/src/telas/cabecalhoDoInicio.test.tsx`, `mobile/src/ui/formas.test.tsx`, `mobile/src/ui/erroAnunciado.test.tsx` (texto de erro anunciado pelo leitor de tela), `mobile/src/ui/opcoes.test.tsx` (a seta das abas não cobre o nome com a letra no máximo), `mobile/src/ui/etiquetaADireita.test.tsx`, `mobile/src/ui/setasDasOpcoes.test.tsx` (as setas das abas, com área de 44), `mobile/src/ui/deslizarNaoAbre.test.tsx`, `mobile/src/ui/separadorSemOrfao.test.tsx` |
| `RNF-22` | Aprovado (trava no A2; comando de release pronto; distribuição no A11) | `mobile/src/config/configuracao.test.ts`, `mobile/src/telas/raiz.test.tsx`; release: `mobile/plugins/enderecoPublico.test.ts`, `mobile/scripts/release/configuracao.test.js`, `mobile/scripts/release/manifesto.test.js`, `mobile/scripts/release/montar.test.js` |
| `RNF-01` | Implementado | `backend/tests/conferencia_do_contrato.py` (o teste de contrato, em toda a suíte do backend), `backend/tests/test_conferencia_do_contrato.py`, `frontend/src/codigosDaApi.test.ts` (os códigos de permissão e de decisão do site existem na API), `frontend/src/respostaPorCima.test.tsx` (uma resposta atrasada não apaga o que chegou depois), `backend/tests/test_datas_extremas.py` (data fora de 2000 a 2100 é recusada, sem erro interno), `backend/kernel/tests/test_mensagens_de_campo.py` (a recusa de campo em frase, com o mesmo código) |
| `RNF-07` | Implementado (revisão final de LGPD no A10 e no M12) | `backend/kernel/tests/test_sem_cache.py` (`Cache-Control: no-store` nas respostas sob `/api/` sem diretiva própria, preservando `private, no-store` em anexos e relatórios e `public, max-age=300` nos ativos públicos da marca); `backend/kernel/tests/test_anexos.py` (formato, tamanho e cabeçalhos); acesso negado a anexo: `backend/financeiro/tests/test_parte2_pagamentos.py` (CA-18 e CA-19), `backend/financeiro/tests/test_parte6_entradas_e_public.py` (CA-42 a CA-45), `backend/financeiro/tests/test_parte10_saidas_http.py` (401, 403 e 404), `backend/comunicacao/tests/test_parte4_categorias_e_download.py` (CA-27), `backend/comunicacao/tests/test_parte6_http.py` e `backend/relatorios/tests/test_parte9_relatorios_http.py` (CA-09 e CA-10); senha com hash forte: `backend/acesso/tests/test_usuario.py`, `backend/notificacoes/tests/test_log_do_registro_do_aparelho.py` (token de push fora do log), `frontend/src/politicaDeConteudo.test.ts` (CSP e HSTS no proxy do site) |
| `RNF-23` | Implementado | API: `backend/tests/test_idempotencia.py`, `backend/tests/test_idempotencia_corridas.py` (dois envios iguais ao mesmo tempo), `backend/tests/test_idempotencia_rotas.py` (toda rota `POST` classificada), `backend/kernel/tests/test_idempotencia_resumo.py`, `backend/kernel/tests/test_idempotencia_limpeza.py`, `backend/kernel/tests/test_migracoes.py`, `backend/acesso/tests/test_idempotencia_do_convite.py`, `backend/relatorios/tests/test_idempotencia_do_pedido.py`; site: `frontend/src/api/chaveDeEnvio.test.ts`, `frontend/src/rotasComChave.test.ts`, `frontend/src/envioComChave.test.tsx`, `frontend/src/api/esquecerEnvios.test.ts`, `frontend/src/acaoSemResposta.test.tsx`, `frontend/src/cliqueDuplo.test.tsx`; app: `mobile/src/envio/useChaveDeEnvio.test.ts`, `mobile/src/envio/rotasComChave.test.tsx`, `mobile/src/telas/envioSemResposta.test.tsx`, `mobile/src/telas/imagemDaMarcaSemResposta.test.tsx`, `mobile/src/comunicados/reagirDepoisDaQueda.test.tsx`, `mobile/src/envio/chaveDepoisDaRecusa.test.ts`, `mobile/src/envio/esquecerEnvios.test.ts`, `mobile/src/envio/voltaAoPrimeiroConteudo.test.tsx`, `mobile/src/telas/recusaDepoisDaQueda.test.tsx` |
| `RN-032` | Implementado (API) | `backend/financeiro/tests/test_desativar_em_uso_pela_recorrencia.py` (a recusa com a quantidade, a corrida com a criação da recorrência, e a parada no log e na contagem) |
| `RN-033` | Implementado (API) | `backend/relatorios/tests/test_limites_da_geracao.py` (o limite de meses, os dois tempos da tarefa, e a falha com aviso quando o tempo acaba no meio de uma consulta) |
| `RN-034` | Implementado (API) | `backend/financeiro/tests/test_competencia_perdida.py` |
| `RF-046` | Implementado | `backend/financeiro/tests/test_parte1_cobrancas.py` (CA-02) |
| `RF-047` | Implementado | `backend/financeiro/tests/test_parte1_cobrancas.py` (CA-03 e CA-08) |
| `RF-048` | Implementado | `backend/financeiro/tests/test_parte1_cobrancas.py` (CA-04 e CA-05: criação, 403 e valores inválidos) |
| `RF-049` | Implementado | `backend/financeiro/tests/test_parte1_cobrancas.py` (CA-06: o lote sai inteiro ou não sai) |
| `RF-051` | Implementado | `backend/financeiro/tests/test_parte3_recorrencias.py` (CA-21 a CA-23: uma cobrança por competência) |
| `RF-053` | Implementado | `backend/financeiro/tests/test_parte1_cobrancas.py` (CA-04: aviso na criação), `backend/financeiro/tests/test_parte4_questionamentos.py` (CA-29: aviso no dia do vencimento), `backend/financeiro/tests/test_rotina_repetida_no_dia.py` (o aviso do dia sai na passada seguinte, uma vez só) |
| `RF-054` | Implementado | `backend/financeiro/tests/test_parte2_pagamentos.py` (CA-11, CA-13 e CA-14) |
| `RF-055` | Implementado | `backend/financeiro/tests/test_parte2_pagamentos.py` (CA-12 a CA-14) |
| `RF-056` | Implementado | `backend/financeiro/tests/test_parte2_pagamentos.py` (CA-11 e CA-12) |
| `RF-057` | Implementado | `backend/financeiro/tests/test_parte2_pagamentos.py` (CA-15 e CA-16: validação, aviso ao devedor e 403 ao próprio devedor; CA-20: duas validações ao mesmo tempo) |
| `RF-058` | Implementado | `backend/financeiro/tests/test_parte2_pagamentos.py` (CA-17) |
| `RF-059` | Implementado | `backend/financeiro/tests/test_parte2_pagamentos.py` (CA-18 e CA-19), `backend/financeiro/tests/test_recibo_pdf.py` (nome e descrição compridos quebram em linhas), `backend/financeiro/tests/test_recibo_pela_largura.py` (letras largas não saem da folha), `backend/financeiro/tests/test_data_local_na_virada.py` (a data do recibo é a do fuso do clube), `backend/financeiro/tests/test_recibo_com_o_nome_do_clube.py` (com acentos e com o nome do clube) |
| `RF-060` | Implementado | `backend/financeiro/tests/test_parte4_questionamentos.py` (CA-30) |
| `RF-061, RF-062` | Implementado | `backend/financeiro/tests/test_parte4_questionamentos.py` (CA-31 a CA-33), `backend/financeiro/tests/test_textos_dos_avisos.py` (a decisão em português no aviso e no e-mail), `backend/financeiro/tests/test_aviso_de_isencao_e_cancelamento.py` (o encerramento direto diz, num aviso só, que o questionamento acabou) |
| `RF-063` | Implementado | `backend/financeiro/tests/test_parte4_questionamentos.py` (CA-34 e CA-46), `backend/financeiro/tests/test_aviso_de_isencao_e_cancelamento.py` (um aviso só ao devedor, também com pedidos simultâneos) |
| `RF-064` | Implementado | `backend/financeiro/tests/test_parte3_recorrencias.py` (CA-26 e CA-27), `backend/financeiro/tests/test_suspensao_vencida.py` (a rotina encerra a suspensão quando o período acaba, uma vez só) |
| `RF-065` | Implementado | `backend/financeiro/tests/test_parte1_cobrancas.py` (CA-10, CA-45 e CA-47), `backend/financeiro/tests/test_datas_em_minhas_cobrancas.py` (as datas do pagamento), `backend/financeiro/tests/test_aviso_de_isencao_e_cancelamento.py` (um aviso só ao devedor, também com pedidos simultâneos) |
| `RF-066` | Implementado | `backend/financeiro/tests/test_parte5_inadimplencia.py` (CA-35) |
| `RF-067` | Implementado | `backend/financeiro/tests/test_parte5_inadimplencia.py` (CA-36) |
| `RF-068` | Implementado | `backend/financeiro/tests/test_parte5_inadimplencia.py` (CA-37), `backend/financeiro/tests/test_textos_dos_avisos.py` (perdão, renegociação e dívida mantida em português) |
| `RF-069` | Implementado | `backend/financeiro/tests/test_parte5_inadimplencia.py` (CA-38 e CA-39), `backend/financeiro/tests/test_recusa_por_item.py`, `backend/financeiro/tests/test_forma_da_recusa_por_item.py` (a parcela recusada), `backend/financeiro/tests/test_soma_acima_do_limite.py` (até 60 parcelas, e a soma no limite de um valor) |
| `RF-070` | Implementado | `backend/financeiro/tests/test_parte5_inadimplencia.py` (CA-40 e CA-41) |
| `RF-071, RF-072` | Implementado | `backend/financeiro/tests/test_parte6_entradas_e_public.py` (CA-42 a CA-45), `backend/financeiro/tests/test_textos_dos_avisos.py` (o aviso abre a entrada certa) |
| `RF-073` | Implementado | `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-01 a CA-07), `backend/financeiro/tests/test_parte10_saidas_http.py` (itens e cotação), `backend/financeiro/tests/test_recusa_por_item.py`, `backend/financeiro/tests/test_forma_da_recusa_por_item.py` (o item recusado); app: `mobile/src/errosPorCampo.test.ts`, `backend/financeiro/tests/test_soma_acima_do_limite.py` (até 100 itens, e a soma no limite de um valor) |
| `RF-074` | Implementado | `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-01 a CA-07), `backend/financeiro/tests/test_versao_lida_do_gasto.py` (a saída nasce com o valor aprovado, que passa a comprometido) |
| `RF-076` | Implementado | `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-12 a CA-15), `backend/financeiro/tests/test_parte10_saidas_http.py` (com comprovante ou só com a justificativa em texto) |
| `RF-077` | Implementado | `backend/financeiro/tests/test_parte13_pendencias.py` (CA-08: aguardando, em atraso e em conferência), `backend/financeiro/tests/test_parte9_estornos_e_caixa.py` (CA-30 e CA-31: filtros das saídas sem envio e atrasadas); `backend/financeiro/tests/test_parte10_saidas_http.py` (filtro das saídas por prestação pendente) |
| `RF-078` | Implementado | `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-16 a CA-25), `backend/financeiro/tests/test_parte10_saidas_http.py` |
| `RF-079` | Implementado | `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-16 a CA-25, e o complemento contestado e reenviado), `backend/financeiro/tests/test_parte10_saidas_http.py` |
| `RF-080` | Implementado | `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-12 a CA-15), `backend/financeiro/tests/test_parte10_saidas_http.py` (403 ao solicitante), `backend/financeiro/tests/test_aviso_da_prestacao_devolvida.py` (quem é avisado, e com que texto) |
| `RF-081` | Implementado | `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-16 a CA-25: o solicitante não liquida a própria saída), `backend/financeiro/tests/test_parte10_saidas_http.py`, `backend/financeiro/tests/test_validar_devolucao_e_liquidar.py` (validar a devolução e liquidar ao mesmo tempo) |
| `RF-082` | Implementado | `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-01 a CA-07), `backend/financeiro/tests/test_parte10_saidas_http.py` (depois do envio, recusa) |
| `RF-123` | Implementado | `backend/financeiro/tests/test_parte4_questionamentos.py` (CA-29), `backend/financeiro/tests/test_dia_do_lembrete.py` |
| `RF-124` | Implementado | `backend/financeiro/tests/test_parte1_cobrancas.py` (CA-10), `backend/financeiro/tests/test_parte12_cobrancas_do_devedor.py` |
| `RF-125` | Implementado | `backend/financeiro/tests/test_parte6_entradas_e_public.py` (diretor desativado com cobrança em aberto) |
| `RF-126` | Implementado | `backend/financeiro/tests/test_parte7_saidas_dominio.py` (CA-14), `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-12 a CA-15), `backend/financeiro/tests/test_data_local_na_virada.py` (o prazo conta do dia do envio no fuso do clube) |
| `RF-127` | Implementado | `backend/financeiro/tests/test_parte9_estornos_e_caixa.py` (CA-03 e CA-32), `backend/financeiro/tests/test_parte10_saidas_http.py` (o aprovador lê o caixa), `backend/financeiro/tests/test_parte13_visao_do_caixa_com_cobrancas.py` |
| `RF-128` | Implementado | `backend/financeiro/tests/test_complemento_a_enviar.py`, `backend/financeiro/tests/test_parte10_saidas_http.py` |
| `RN-011` | Implementado | Solicitação: `backend/aprovacoes/tests/test_decisoes.py` (CA-04: sem motivo, com motivo desativado ou de outro tipo, recusa). Questionamento: `backend/financeiro/tests/test_parte4_questionamentos.py` (CA-33: motivo de outro tipo, recusa). Pagamento, dívida e entrada: `backend/financeiro/tests/test_parte2_pagamentos.py`, `backend/financeiro/tests/test_parte5_inadimplencia.py` e `backend/financeiro/tests/test_parte6_entradas_e_public.py` (decisão sem motivo, ou com ele nulo, recusada sem gravar nada) |
| `RN-012` | Implementado | `backend/aprovacoes/tests/test_decisoes.py` (CA-19 e CA-22 a CA-25: o solicitante não decide o próprio pedido, e a auto-aprovação fica marcada), `backend/financeiro/tests/test_parte2_pagamentos.py` (CA-15 e CA-16: o devedor não valida, nem sendo admin), `backend/financeiro/tests/test_parte4_questionamentos.py` (CA-32 e CA-34) e `backend/financeiro/tests/test_parte5_inadimplencia.py` (CA-37 a CA-41) (o devedor não decide a própria cobrança), `backend/financeiro/tests/test_parte6_entradas_e_public.py` (CA-42 a CA-45: quem registra a entrada não a valida), `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-16 a CA-25: o solicitante não liquida), `backend/financeiro/tests/test_dominio.py`, `backend/financeiro/tests/test_estorno_por_outra_pessoa.py` (quem pediu ou registrou não estorna) |
| `RN-013` | Implementado | `backend/financeiro/tests/test_dominio.py` (INV-COB-02), `backend/financeiro/tests/test_parte7_saidas_dominio.py` (matriz de transições da saída), `backend/financeiro/tests/test_migracoes.py` (também no banco), `backend/aprovacoes/tests/test_ciclo_do_solicitante.py` (CA-16), `backend/eventos/tests/test_modelos.py` (evento encerrado, também no banco) |
| `RN-014` | Implementado | No banco e no modelo: `backend/financeiro/tests/test_migracoes.py`, `backend/aprovacoes/tests/test_modelos.py`, `backend/eventos/tests/test_modelos.py`, `backend/comunicacao/tests/test_modelos.py`, `backend/notificacoes/tests/test_modelos.py`, `backend/auditoria/tests/test_registro.py`; ativos da marca: `backend/marca/tests/test_modelos_e_servicos.py` (CA-07 e CA-08). Para o usuário, ver RN-004 |
| `RN-015` | Implementado | `backend/financeiro/tests/test_parte13_totais.py` (CA-01 e CA-02), `backend/financeiro/tests/test_parte6_entradas_e_public.py` (o resumo soma só as entradas validadas) |
| `RN-016` | Implementado | Isenta: `backend/financeiro/tests/test_parte4_questionamentos.py` (CA-34 e CA-46). A inadimplência conta só a cobrança atrasada: `backend/financeiro/tests/test_parte13_pendencias.py` (CA-07), `backend/financeiro/tests/test_parte15_relatorios.py` (CA-21: a isenta e a cancelada ficam fora). Perdoada, cancelada e renegociada sem aviso de vencimento nem de atraso: `backend/financeiro/tests/test_parte5_inadimplencia.py`; não mudam mais de estado: `backend/financeiro/tests/test_dominio.py` (INV-COB-02), `backend/financeiro/tests/test_aviso_de_isencao_e_cancelamento.py` (o aviso do próprio encerramento sai uma vez) |
| `RN-017` | Implementado | `backend/financeiro/tests/test_parte1_cobrancas.py` (CA-05, CA-06 e CA-09), `backend/financeiro/tests/test_parte3_recorrencias.py` (CA-24 e CA-25) |
| `RN-019` | Implementado | `backend/financeiro/tests/test_parte8_saidas_servicos.py` (CA-01 a CA-07), `backend/financeiro/tests/test_parte7_saidas_dominio.py` (CA-08 e CA-09: envio acima do aprovado, recusa), `backend/financeiro/tests/test_origem_do_complemento.py`, `backend/financeiro/tests/test_complemento_so_da_diferenca.py` |
| `RN-023` | Implementado | Sem teste: é um limite de escopo. O sistema não tem integração com banco |
| `RN-026` | Implementado | `backend/financeiro/tests/test_parte13_totais.py` (CA-03) |
| `RN-027` | Implementado | `backend/financeiro/tests/test_parte13_totais.py` (CA-04), `backend/financeiro/tests/test_parte14_lancamentos.py` (CA-16) |
| `RNF-11` | Implementado | `backend/kernel/tests/test_dinheiro.py`, `backend/kernel/tests/test_dinheiro_digitado.py`, `backend/relatorios/tests/test_dominio_relatorios.py` (ponto flutuante recusado também no arquivo) |
| `RF-001` | Implementado | `backend/acesso/tests/test_convites.py` (CA-03, CA-04 e a validade de 24 horas), `backend/permissoes/tests/test_portas.py` (CA-27: quem tem a permissão), `backend/acesso/tests/test_cadastro.py` (o mesmo convite não serve duas vezes) |
| `RF-002` | Implementado | `backend/acesso/tests/test_convites.py` (CA-07 e a revogação), `backend/permissoes/tests/test_portas.py` (CA-27) |
| `RF-003` | Implementado | `backend/acesso/tests/test_convites.py` (CA-05), `backend/acesso/tests/test_convite_domain.py` |
| `RF-004` | Implementado | `backend/acesso/tests/test_cadastro.py` (CA-09 e CA-13), `backend/acesso/tests/test_telefone_opcional.py` (sem telefone, nas quatro rotas de cadastro), `frontend/src/telefoneOpcional.test.tsx` |
| `RF-006` | Implementado | `backend/acesso/tests/test_sessao.py` (CA-20), `backend/acesso/tests/test_bloqueio_por_lugar.py` (errar a senha de alguém não bloqueia o dono), `backend/acesso/tests/test_senhas_simultaneas.py` (erradas ao mesmo tempo não passam do limite) |
| `RF-007` | Implementado | `backend/acesso/tests/test_google.py` (CA-17), `backend/acesso/tests/test_restos_de_acesso.py` (a senha de quem cadastrou o e-mail de outra pessoa deixa de valer) |
| `RF-008` | Implementado | `backend/acesso/tests/test_google.py` (CA-15 e CA-18) |
| `RF-009` | Implementado | `backend/acesso/tests/test_google.py` (CA-19) |
| `RF-012` | Implementado | `backend/acesso/tests/test_usuarios_admin.py` (CA-28, CA-29 e CA-32), `backend/acesso/tests/test_restos_de_acesso.py` (a sessão do site de antes da desativação não volta com a reativação) |
| `RF-013` | Implementado | `backend/tests/test_notificacoes_de_ponta_a_ponta.py` (CA-20), `backend/notificacoes/tests/test_tratadores.py` (CA-20) |
| `RF-014` | Implementado | `backend/acesso/tests/test_criar_admin.py` |
| `RF-116` | Implementado | `backend/acesso/tests/test_usuarios_admin.py` (CA-31 e CA-32) |
| `RF-117` | Implementado | `backend/acesso/tests/test_usuarios_admin.py` (CA-27), `backend/acesso/tests/test_convites.py` (CA-08) |
| `RF-206`, `RN-057` | Implementado | `backend/acesso/tests/test_cadastro_pendente.py` (o link vale, o prazo não estica, os limites somados e por quem pede), `backend/acesso/tests/test_acoes_dos_itens.py`, `frontend/src/cadastroPendente.test.tsx`, `mobile/src/telas/cadastroPendente.test.tsx` |
| `RF-207`, `RN-056` | Implementado | `backend/acesso/tests/test_cadastro_pendente.py` (nome de usuário e e-mail livres, convite usado, auditoria nos dois itens, e as corridas com a verificação e com o descarte, no PostgreSQL), `frontend/src/cadastroPendente.test.tsx`, `mobile/src/telas/cadastroPendente.test.tsx` |
| `RF-143` | Implementado | `backend/acesso/tests/test_telefone.py` (só o próprio telefone, e a auditoria sem o número), `backend/acesso/tests/test_telefone_opcional.py` (apagar), `frontend/src/telefoneOpcional.test.tsx`, `mobile/src/telas/telefoneOpcional.test.tsx` |
| `RF-185` | Em implementação (site e app) | `frontend/src/avisoDePrivacidade.test.tsx`, `mobile/src/acesso/textos.test.ts`, `mobile/src/telas/cadastro.test.tsx` (o texto, palavra por palavra) |
| `RF-186` | Em implementação (site e app) | `frontend/src/avisoDoComprovante.test.tsx`, `mobile/src/telas/avisoDoComprovante.test.tsx` (os cinco pontos, e a ausência na cotação) |
| `RF-194` | Em implementação (site) | `frontend/src/paginaDePrivacidade.test.tsx` |
| `RF-204` | Em implementação | `mobile/src/telas/privacidadeNoSite.test.tsx` |
| `RF-181` | Implementado (no site, `v1.3.0`; no app, `1.3.0`) | `backend/acesso/tests/test_correcao_do_nome.py`, `backend/acesso/tests/test_acoes_dos_itens.py`, `frontend/src/corrigirConta.test.tsx`; no app: `mobile/src/telas/corrigirConta.test.tsx`, `mobile/src/telas/confirmacaoForteNasAcoes.test.tsx`, `mobile/src/telas/historicoDoUsuario.test.tsx` |
| `RF-182` | Implementado (no site, `v1.3.0`; no app, `1.3.0`) | `backend/acesso/tests/test_troca_de_email.py`, `backend/acesso/tests/test_corridas_da_troca_de_email.py`, `frontend/src/corrigirConta.test.tsx`; no app: `mobile/src/telas/corrigirConta.test.tsx`, `mobile/src/telas/confirmacaoForteNasAcoes.test.tsx` |
| `RF-183` | Em implementação (só no site) | `backend/acesso/tests/test_troca_de_email.py`, `backend/acesso/tests/test_corridas_da_troca_de_email.py`, `backend/acesso/tests/test_base_da_privacidade.py` (a tabela da troca), `frontend/src/confirmarEmail.test.tsx`, `frontend/src/motivoAoRecarregar.test.tsx` (o motivo na tela de entrar ao recarregar); no app, o link abre o site: `mobile/src/telas/linkDaTrocaDeEmail.test.tsx` |
| `RF-180`, `RN-039` | Em implementação (só no site) | `backend/acesso/tests/test_anonimizacao.py`, `backend/financeiro/tests/test_anonimizacao_com_pendencias.py`, `backend/aprovacoes/tests/test_anonimizacao_com_pendencias.py`, `backend/eventos/tests/test_anonimizacao_com_pendencias.py`, `backend/relatorios/tests/test_retirar_arquivos.py`, `backend/tests/test_nome_depois_da_anonimizacao.py`, `backend/tests/test_privacidade_sem_vazamento.py`, `frontend/src/anonimizar.test.tsx`; no app, a conta como ficou: `mobile/src/telas/contaAnonimizada.test.tsx` |
| `RF-184` | Em implementação | `backend/acesso/tests/test_reaplicar_anonimizacoes.py`, `backend/tests/test_roteiro_da_restauracao.py`, `infra/testes/restauracao.sh` (em contêineres, no CI) |
| `RN-041` | Em implementação | `backend/acesso/tests/test_troca_de_email.py` (outro admin com o link não toma a conta), `backend/acesso/tests/test_comando_trocar_email.py` (o comando do servidor) |
| `RN-042` | Em implementação | `backend/notificacoes/tests/test_texto_retirado.py` |
| `RNF-26` | Em implementação | `backend/acesso/tests/test_correcao_do_nome.py`, `backend/acesso/tests/test_troca_de_email.py`, `backend/notificacoes/tests/test_texto_retirado.py` (o nome fora do log), `backend/kernel/tests/test_correio.py` (o endereço fora da falha de envio) |
| `RNF-27` | Em implementação | O contrato só ganhou rotas e campos (`backend/openapi.yaml`); conferido no emulador, em 2026-12-27, com um app anterior à versão |
| `RN-001` | Implementado | `backend/acesso/tests/test_cadastro.py` e `backend/acesso/tests/test_google.py` (CA-19 e o convite inválido) |
| `RN-002` | Implementado | `backend/acesso/tests/test_usuario.py`, `backend/acesso/tests/test_cadastro.py` (CA-13), `backend/acesso/tests/test_google.py` (CA-16 e CA-17) |
| `RN-003` | Implementado | `backend/acesso/tests/test_cadastro.py` (CA-14) |
| `RN-004` | Implementado | `backend/acesso/tests/test_usuarios_admin.py` (CA-28 e CA-29: o desativado volta com o mesmo ID e o histórico; nenhuma rota da API apaga usuário). O modelo recusa apagar: `backend/acesso/tests/test_usuario.py`. O cadastro não verificado no prazo é descartado (ACE-R06): `backend/acesso/tests/test_cadastro.py` (CA-12); antes disso, só pelo admin: `backend/acesso/tests/test_cadastro_pendente.py` |
| `RF-015, RF-016` | Implementado | `backend/permissoes/tests/test_cargos_e_setores.py` (CA-02 e CA-04 a CA-06) |
| `RF-017` | Implementado | `backend/permissoes/tests/test_classificacao.py` (CA-07 a CA-09 e CA-12) |
| `RF-018, RF-019` | Implementado | `backend/permissoes/tests/test_concessoes.py` (conceder, revogar e CA-24), `backend/permissoes/tests/test_consulta.py` (CA-14, CA-15 e CA-17: a permissão passa a valer e deixa de valer) |
| `RF-020` | Implementado | `backend/permissoes/tests/test_concessoes.py` (conceder a um usuário e revogar), `backend/permissoes/tests/test_consulta.py` (CA-16) |
| `RF-021` | Implementado | `backend/permissoes/tests/test_resolucao.py`, `backend/permissoes/tests/test_consulta.py` (CA-14 a CA-17) |
| `RF-022` | Implementado | `backend/permissoes/tests/test_consulta.py` (CA-25) |
| `RF-023` | Implementado | `backend/permissoes/tests/test_acoes_e_acesso_total.py`, `backend/permissoes/tests/test_consulta.py` (CA-21) |
| `RF-024` | Implementado | `backend/permissoes/tests/test_consulta.py` (CA-28), `backend/permissoes/tests/test_cargos_e_setores.py` (CA-06), `backend/eventos/tests/test_parte6_http.py` (403 nos eventos), `backend/comunicacao/tests/test_parte6_http.py` (403 no feed e nos documentos), `backend/relatorios/tests/test_parte3_dashboard.py` (CA-11: só o painel básico) |
| `RF-025` | Implementado | `backend/financeiro/tests/test_acoes_gerais_e_pessoas.py`, `backend/eventos/tests/test_parte6_http.py`, `backend/comunicacao/tests/test_acoes_gerais.py`, `backend/comunicacao/tests/test_parte1_comunicados.py` (CA-02) |
| `RF-027` | Implementado | `backend/acesso/tests/test_historico.py`, `backend/permissoes/tests/test_historico.py`, `backend/aprovacoes/tests/test_consultas.py` (CA-28 e CA-33), `backend/eventos/tests/test_parte6_http.py` (CA-12), `backend/financeiro/tests/test_parte1_cobrancas.py`, `backend/financeiro/tests/test_parte10_saidas_http.py` |
| `RF-118` | Implementado | `backend/permissoes/tests/test_consulta.py` (CA-26) |
| `RN-005` | Implementado | Usuários: `backend/acesso/tests/test_usuarios_admin.py` (CA-32). Cargos, setores, classificação e concessões: `backend/permissoes/tests/test_cargos_e_setores.py` (CA-06), `backend/permissoes/tests/test_classificacao.py` (CA-12), `backend/permissoes/tests/test_concessoes.py` (CA-24). Motivos: `backend/aprovacoes/tests/test_motivos.py` (CA-31). Categorias: `backend/financeiro/tests/test_parte1_cobrancas.py` (CA-02), `backend/eventos/tests/test_parte6_http.py` (CA-01), `backend/comunicacao/tests/test_parte4_categorias_e_download.py` (CA-28) |
| `RN-006` | Implementado | `backend/permissoes/tests/test_consulta.py` (CA-22) |
| `RN-007` | Implementado | `backend/aprovacoes/tests/test_decisoes.py` (CA-24), `backend/permissoes/tests/test_consulta.py` (CA-21) |
| `RN-008` | Implementado | `backend/relatorios/tests/test_parte1_perfil.py`, `backend/relatorios/tests/test_parte2_http.py` (403 a quem não é o dono nem o admin, mesmo com leitura total) |
| `RF-028` | Implementado | `backend/notificacoes/tests/test_notificar.py` (CA-01), `backend/notificacoes/tests/test_email.py` (data do envio), `backend/notificacoes/tests/test_rotas.py` (CA-11: data da leitura) |
| `RF-195` | Proposto | `backend/kernel/tests/test_correio.py` (texto puro igual, escape, link só do site, marca, escudo ou HTML com erro, escudo embutido), `backend/marca/tests/test_marca_para_email.py`, `backend/notificacoes/tests/test_email_em_html.py`, `backend/acesso/tests/test_emails_de_conta.py`, `backend/financeiro/tests/test_destaques_dos_avisos.py` (o valor e o vencimento de cada aviso) |
| `RF-029` | Implementado | `backend/notificacoes/tests/test_email.py` (CA-03, CA-04 e CA-08) |
| `RF-030` | Implementado | `backend/notificacoes/tests/test_rotas.py` (CA-09 e CA-10), `frontend/src/notificacoes.test.tsx` (sino e caixa de entrada) |
| `RF-032` | Implementado | `backend/notificacoes/tests/test_rotas.py` (CA-17 e CA-19), `backend/notificacoes/tests/test_notificar.py` (CA-04 e CA-19) |
| `RF-119` | Implementado | `backend/notificacoes/tests/test_tratadores.py` (CA-21 e CA-22) |
| `RN-009` | Implementado | `backend/notificacoes/tests/test_notificar.py` (CA-19), `backend/notificacoes/tests/test_rotas.py` (CA-09, CA-14 e CA-19), `backend/notificacoes/tests/test_modelos.py`, `backend/notificacoes/tests/test_texto_retirado.py` (a exceção da RN-042) |
| `RF-033` | Implementado | `backend/aprovacoes/tests/test_motivos.py` (CA-30 e CA-31) |
| `RF-034` | Implementado | `backend/aprovacoes/tests/test_envio.py` (CA-01) |
| `RF-035` | Implementado | `backend/aprovacoes/tests/test_envio.py` (CA-20 e CA-21), `backend/aprovacoes/tests/test_notificacoes.py` (CA-21), `backend/permissoes/tests/test_quem_pode_com_muita_gente.py` e `backend/financeiro/tests/test_consultas_com_muita_gente.py` (o número de consultas não cresce com as pessoas) |
| `RF-036` | Implementado | `backend/aprovacoes/tests/test_decisoes.py` (CA-03 e CA-04) |
| `RF-037` | Implementado | `backend/aprovacoes/tests/test_decisoes.py` (CA-04 e CA-07) |
| `RF-038` | Implementado | `backend/aprovacoes/tests/test_decisoes.py` (CA-04 e a recusa com motivo) |
| `RF-039` | Implementado | `backend/aprovacoes/tests/test_ciclo_do_solicitante.py` (CA-09) |
| `RF-040` | Implementado | `backend/aprovacoes/tests/test_ciclo_do_solicitante.py` (CA-10 e CA-11) |
| `RF-041` | Implementado | `backend/aprovacoes/tests/test_ciclo_do_solicitante.py` (CA-14) |
| `RF-042` | Implementado | `backend/aprovacoes/tests/test_ciclo_do_solicitante.py` (CA-16 e CA-17) |
| `RF-043` | Implementado | `backend/aprovacoes/tests/test_consultas.py` (CA-28) |
| `RF-044` | Implementado | `backend/aprovacoes/tests/test_consultas.py` (CA-26), `backend/aprovacoes/tests/test_setor_na_lista.py`, `backend/aprovacoes/tests/test_parada_na_lista.py`, `backend/financeiro/tests/test_setor_do_gasto_na_lista.py` |
| `RF-045` | Implementado | `backend/aprovacoes/tests/test_notificacoes.py` (CA-01, CA-03, CA-07 e a versão nova) |
| `RF-120` | Implementado | `backend/aprovacoes/tests/test_ciclo_do_solicitante.py` (CA-12 e CA-13) |
| `RF-121` | Implementado | `backend/aprovacoes/tests/test_lembretes.py` (CA-32), `backend/aprovacoes/tests/test_parada_na_lista.py` (o mesmo prazo na lista) |
| `RF-122` | Implementado | `backend/aprovacoes/tests/test_consultas.py` (CA-27), `backend/aprovacoes/tests/test_setor_na_lista.py`, `backend/aprovacoes/tests/test_parada_na_lista.py`, `backend/financeiro/tests/test_setor_do_gasto_na_lista.py` |
| `RN-010` | Implementado | `backend/aprovacoes/tests/test_modelos.py` (uma decisão por versão, também no banco), `backend/eventos/tests/test_parte1_proposta_e_publicacao.py` (CA-07: duas solicitações ligadas) |
| `RF-084` | Implementado | `backend/eventos/tests/test_parte6_http.py` (CA-01) |
| `RF-085` | Implementado | `backend/eventos/tests/test_parte1_proposta_e_publicacao.py` (CA-02 e CA-03) |
| `RF-086` | Implementado | `backend/eventos/tests/test_parte1_proposta_e_publicacao.py` (CA-06) |
| `RF-087` | Implementado | `backend/eventos/tests/test_parte1_proposta_e_publicacao.py` (CA-04, CA-05 e CA-07) |
| `RF-088` | Implementado | `backend/eventos/tests/test_parte6_http.py` (CA-11 e CA-12), `backend/eventos/tests/test_consultas_com_muita_gente.py` (o número de consultas não cresce com as pessoas) |
| `RF-089` | Implementado | `backend/eventos/tests/test_parte2_edicao_e_presenca.py` (CA-15 a CA-17) |
| `RF-090` | Implementado | `backend/eventos/tests/test_parte6_http.py` (CA-26, CA-12 e o detalhe do cancelado e do realizado) |
| `RF-091, RF-131` | Implementado | `backend/eventos/tests/test_parte4_rotina_diaria.py` (CA-18: nada no dia, um na manhã seguinte e um no terceiro dia), `backend/eventos/tests/test_dominio.py` |
| `RF-092` | Implementado | `backend/eventos/tests/test_parte3_encerramento.py` (CA-19 e CA-20) |
| `RF-093` | Implementado | `backend/eventos/tests/test_parte3_encerramento.py` (CA-22 a CA-24) |
| `RF-129` | Implementado | `backend/eventos/tests/test_parte2_edicao_e_presenca.py` (CA-13 e CA-14) |
| `RF-130` | Implementado | `backend/eventos/tests/test_parte4_rotina_diaria.py` (CA-25) |
| `RN-018` | Implementado | `backend/financeiro/tests/test_parte1_cobrancas.py` (CA-02), `backend/eventos/tests/test_modelos.py`, `backend/comunicacao/tests/test_parte4_categorias_e_download.py` (CA-28) |
| `RN-020` | Implementado | `backend/eventos/tests/test_parte1_proposta_e_publicacao.py` (CA-05, CA-07 e CA-08) |
| `RN-021` | Implementado | `backend/eventos/tests/test_parte6_http.py` (CA-11 e CA-26) |
| `RF-094` | Implementado | `backend/comunicacao/tests/test_parte1_comunicados.py` (CA-03) |
| `RF-095` | Implementado | `backend/comunicacao/tests/test_parte1_comunicados.py` (CA-10) |
| `RF-096` | Implementado | `backend/comunicacao/tests/test_parte1_comunicados.py` (CA-02 e CA-07) |
| `RF-097` | Implementado | `backend/comunicacao/tests/test_parte1_comunicados.py` (CA-05) |
| `RF-098` | Implementado | `backend/comunicacao/tests/test_parte3_documentos_e_atas.py` (CA-21 e CA-23), `backend/comunicacao/tests/test_parte4_categorias_e_download.py` (CA-27) |
| `RF-099` | Implementado | `backend/comunicacao/tests/test_parte3_documentos_e_atas.py` (CA-22) |
| `RF-132` | Implementado | `backend/comunicacao/tests/test_parte1_comunicados.py` (CA-06 e CA-07) |
| `RF-133` | Implementado | `backend/comunicacao/tests/test_parte1_comunicados.py` (CA-08 e CA-09) |
| `RF-134` | Implementado | `backend/comunicacao/tests/test_parte2_reacoes_e_comentarios.py` (CA-11 a CA-13) |
| `RF-135` | Implementado | `backend/comunicacao/tests/test_parte2_reacoes_e_comentarios.py` (CA-14) |
| `RF-136` | Implementado | `backend/comunicacao/tests/test_parte2_reacoes_e_comentarios.py` (CA-16) |
| `RF-137` | Implementado | `backend/comunicacao/tests/test_parte2_reacoes_e_comentarios.py` (CA-17 a CA-19) |
| `RF-138` | Implementado | `backend/comunicacao/tests/test_parte2_reacoes_e_comentarios.py` (CA-15) |
| `RF-139` | Implementado | `backend/comunicacao/tests/test_parte3_documentos_e_atas.py` (CA-24), `backend/comunicacao/tests/test_parte4_categorias_e_download.py` (CA-27: a versão anterior continua baixável) |
| `RF-140` | Implementado | `backend/comunicacao/tests/test_parte3_documentos_e_atas.py` (CA-26), `backend/comunicacao/tests/test_parte4_categorias_e_download.py` (CA-27: o arquivado continua baixável) |
| `RF-100` | Implementado | `backend/relatorios/tests/test_parte1_perfil.py`, `backend/relatorios/tests/test_parte2_http.py` (o dono vê só o que é dele); preferências: `backend/notificacoes/tests/test_rotas.py` (CA-17) |
| `RF-102` | Implementado | `backend/relatorios/tests/test_parte3_dashboard.py` (CA-06, CA-09 e CA-13), `backend/relatorios/tests/test_parte4_dashboard_http.py` (CA-09 e CA-21), `backend/relatorios/tests/test_saldo_acumulado_de_hoje.py`, `backend/eventos/tests/test_parte8_proximos_eventos.py`, `backend/comunicacao/tests/test_ultimos_comunicados.py` |
| `RF-103` | Implementado | `backend/relatorios/tests/test_parte3_dashboard.py` (CA-11), `backend/relatorios/tests/test_parte4_dashboard_http.py` (CA-11) |
| `RF-105` | Implementado | `backend/relatorios/tests/test_parte8_conteudo.py` (CA-16 e CA-25), `backend/relatorios/tests/test_escritores.py` (PDF e CSV) |
| `RF-106` | Implementado | `backend/relatorios/tests/test_parte8_conteudo.py` (CA-17 e CA-25) |
| `RF-107` | Implementado | `backend/relatorios/tests/test_parte8_conteudo.py` (CA-18 e CA-25) |
| `RF-108` | Implementado | `backend/relatorios/tests/test_parte8_conteudo.py` (CA-19: conteúdo e PDF; CSV com cabeçalho, linha do evento e texto sem fórmula) |
| `RF-109` | Implementado | `backend/relatorios/tests/test_parte8_conteudo.py` (CA-20 e CA-25) |
| `RF-110` | Implementado | `backend/relatorios/tests/test_parte8_conteudo.py` (CA-21 e CA-25) |
| `RF-144` | Implementado | `backend/relatorios/tests/test_parte8_conteudo.py` (CA-22) |
| `RF-145` | Implementado | `backend/relatorios/tests/test_parte5_pedidos.py` (CA-01), `backend/relatorios/tests/test_parte7_rotina_diaria.py` (CA-13) |
| `RF-146` | Implementado | `backend/relatorios/tests/test_parte7_rotina_diaria.py` (CA-13 e CA-14), `backend/relatorios/tests/test_parte9_relatorios_http.py` (CA-09) |
| `RF-147` | Implementado | `backend/relatorios/tests/test_parte9_relatorios_http.py` (CA-09, CA-11 e CA-12) |
| `RF-205`, `RN-058` | Implementado | `backend/relatorios/tests/test_em_tela.py` (cada um dos seis igual ao CSV, com estorno no meio; quem pode; os 12 meses; as partes; nada gravado), `frontend/src/relatorios.test.tsx`, `mobile/src/telas/relatorioNaTela.test.tsx` |
| `RN-022` | Implementado | `backend/relatorios/tests/test_parte5_pedidos.py` (CA-02), `backend/relatorios/tests/test_parte8_conteudo.py` (CA-22), `backend/relatorios/tests/test_parte9_relatorios_http.py` (CA-10) |
| `RF-112` | Implementado | `backend/marca/tests/test_rotas_e_seguranca.py` (CA-09 e CA-14), `backend/marca/tests/test_modelos_e_servicos.py` (CA-05, CA-09 e CA-14) |
| `RF-113` | Implementado | `frontend/src/marca.test.tsx` (CA-21 e CA-22), `backend/marca/tests/test_dominio_cores.py` (três temas derivados das cores base), `frontend/src/iconeDoClube.test.tsx` (escudo no ícone da aba e da tela inicial, e o neutro sem ele) |
| `RF-114` | Implementado | `backend/marca/tests/test_rotas_e_seguranca.py` (CA-09), `backend/marca/tests/test_modelos_e_servicos.py` (CA-05), `frontend/src/marca.test.tsx` (CA-23), `frontend/src/previaDaMarca.test.tsx` (a imagem enviada aparece antes de salvar) |
| `RF-115` | Implementado | `backend/marca/tests/test_rotas_e_seguranca.py` (CA-01 e CA-11), `backend/marca/tests/test_modelos_e_servicos.py` (CA-18), `backend/relatorios/tests/test_escritores.py` (CA-19), `backend/relatorios/tests/test_parte6_geracao.py` (CA-19) |
| `RF-187` | Em implementação (site e app) | `backend/marca/tests/test_estilos_servicos.py`, `backend/marca/tests/test_estilos_rotas.py`, `frontend/src/estilosDoClube.test.tsx`, `mobile/src/telas/estilosDoClube.test.tsx` |
| `RF-188` | Em implementação (site e app) | `backend/marca/tests/test_estilos_rotas.py` (a prévia é igual ao salvo e não grava nada), `frontend/src/estilosDoClube.test.tsx`, `mobile/src/telas/estilosDoClube.test.tsx` |
| `RF-189` | Em implementação (site e app) | `backend/marca/tests/test_estilos_servicos.py`, `backend/marca/tests/test_estilos_rotas.py`, `frontend/src/estilosDoClube.test.tsx`, `mobile/src/telas/estilosDoClube.test.tsx`, `mobile/src/telas/confirmacaoForteNasAcoes.test.tsx` (desativar pede a confirmação do aparelho) |
| `RF-190` | Em implementação (site e app) | `frontend/src/marca.test.tsx`, `frontend/src/moldura.test.tsx`, `mobile/src/marca/estilos.test.tsx`, `mobile/src/telas/mais.test.tsx` |
| `RF-191` | Em implementação (site e app) | `frontend/src/marca.test.tsx` (passa ao fundo e avisa uma vez só), `mobile/src/marca/estilos.test.tsx` |
| `RF-192` | Em implementação (site e app) | `backend/marca/tests/test_estilos_dominio.py` (a distância de cada situação), `backend/marca/tests/test_estilos_servicos.py` (o aviso não impede criar) |
| `RF-193` | Em implementação (site e app) | `backend/marca/tests/test_rotas_e_seguranca.py` (o nome de agora, e nulo para o sistema), `backend/marca/tests/test_estilos_servicos.py` (o estilo no histórico), `backend/marca/tests/test_historico_em_paginas.py` (as páginas, e a lista inteira para o app já instalado), `backend/permissoes/tests/test_nomes_de.py`, `frontend/src/estilosDoClube.test.tsx`, `frontend/src/historicoDaMarca.test.tsx` (as páginas), `mobile/src/telas/marcaRestaurarEHistorico.test.tsx`, `mobile/src/telas/historicoDaMarcaEmPaginas.test.tsx` (as páginas), `mobile/src/telas/estilosDoClube.test.tsx` |
| `RN-043` | Em implementação | `backend/marca/tests/test_estilos_servicos.py`, `backend/marca/tests/test_estilos_concorrencia.py` (duas pessoas ao mesmo tempo, no PostgreSQL) |
| `RN-044` | Em implementação | `backend/marca/tests/test_estilos_dominio.py`, `backend/marca/tests/test_estilos_servicos.py`, `backend/marca/tests/test_estilos_concorrencia.py` (o mesmo nome ao mesmo tempo) |
| `RN-045` | Em implementação | `backend/marca/tests/test_estilos_dominio.py` (as cores de situação não mudam com a cor do estilo), `backend/marca/tests/test_estilos_rotas.py` |
| `RN-046` | Em implementação | `backend/marca/tests/test_estilos_servicos.py` (criar um estilo não muda a marca nem o PDF), `mobile/src/marca/estilos.test.tsx` |
| `RN-047` | Em implementação | `backend/marca/tests/test_estilos_servicos.py` (o modelo, a consulta e o banco recusam apagar; reativar sem vaga ou com o nome em uso) |
| `RNF-28` | Em implementação | `backend/marca/tests/test_estilos_dominio.py` (grade de cores nos dois fundos), `mobile/src/telas/estilosDoClube.test.tsx` (as situações escritas na prévia) |
| `RNF-29` | Em implementação | `frontend/src/marca.test.tsx` (sem a lista ou com a leitura em falha, guarda a escolha), `mobile/src/marca/estilos.test.tsx`. App anterior contra a API nova: conferido no emulador, em 2026-12-27. Sem teste do site anterior |
| `RNF-30` | Em implementação | `backend/marca/tests/test_estilos_rotas.py` (a segunda leitura não calcula de novo) |
| `RF-196` | Em implementação | `backend/aplicativo/tests/test_publicacao.py`, `backend/aplicativo/tests/test_rotas.py`, `frontend/src/versoesDoAplicativo.test.tsx` |
| `RF-197` | Em implementação (falta a tela) | `backend/aplicativo/tests/test_leitura_do_apk.py`, `backend/aplicativo/tests/test_publicacao.py`, `backend/aplicativo/tests/test_conferir_apk.py` |
| `RF-198` | Em implementação | `backend/aplicativo/tests/test_retirada.py`, `backend/aplicativo/tests/test_rotas.py`, `frontend/src/versoesDoAplicativo.test.tsx` |
| `RF-199` | Em implementação | `frontend/src/aplicativo.test.tsx` |
| `RF-200` | Em implementação | `frontend/src/aplicativo.test.tsx`, `backend/aplicativo/tests/test_rotas.py`, `infra/testes/aplicativo.sh` (o arquivo chega idêntico e continua de onde parou) |
| `RF-201` | Em implementação | `mobile/src/versao/aviso.test.tsx` (o endereço aberto é o do build, e não um da resposta) |
| `RF-202` | Em implementação | `mobile/src/versao/aviso.test.tsx` |
| `RF-203` | Em implementação (falta a prova em aparelho) | `backend/aplicativo/tests/test_links_do_app.py`, `infra/testes/aplicativo.sh`; app: `mobile/linksDoSite.config.test.ts`, `mobile/src/acesso/linkRecebido.test.ts`, `mobile/src/telas/linkDoSite.test.tsx`, `mobile/scripts/release/linksDoManifesto.test.js` |
| `RN-048` | Em implementação | `backend/aplicativo/tests/test_assinatura.py` (um byte mudado ou acrescentado, dois blocos, dois assinantes, outra chave, v3 de outra chave), `backend/aplicativo/tests/test_publicacao.py` |
| `RN-049` | Em implementação | `backend/aplicativo/tests/test_publicacao.py`, `backend/aplicativo/tests/test_corridas.py` (duas pessoas ao mesmo tempo, no PostgreSQL) |
| `RN-050` | Em implementação | `backend/aplicativo/tests/test_retirada.py`, `backend/aplicativo/tests/test_rotas.py` |
| `RN-051` | Em implementação | `backend/aplicativo/tests/test_impressao.py`, `backend/aplicativo/tests/test_rotas.py`, `backend/tests/test_infraestrutura_do_aplicativo.py` |
| `RN-052` | Em implementação | `backend/aplicativo/tests/test_rotas.py` (inclusive com acesso total), `backend/aplicativo/tests/test_retirada.py` |
| `RN-053` | Em implementação | `backend/aplicativo/tests/test_publicacao.py` (o modelo e o banco) |
| `RN-054` | Em implementação | `backend/aplicativo/tests/test_publicacao.py` |
| `RN-055` | Em implementação | `backend/aplicativo/tests/test_rotas.py`, `mobile/src/versao/aviso.test.tsx` |
| `RNF-31` | Em implementação | `mobile/src/versao/aviso.test.tsx` |
| `RNF-32` | Em implementação | `infra/testes/aplicativo.sh` |
| `RNF-33` | Em implementação | `backend/aplicativo/tests/test_leitura_do_apk.py`, `backend/aplicativo/tests/test_publicacao.py`, `infra/testes/aplicativo.sh` |
| `RNF-34` | Em implementação | `backend/tests/test_infraestrutura_do_aplicativo.py` |
| `RNF-35` | Em implementação | `mobile/scripts/release/manifesto.test.js`, que já existia; o `package.json` não mudou |
| `RNF-36` | Em implementação | `backend/openapi.yaml` só ganhou rotas e esquemas |
| `RNF-37` | Em implementação | `backend/relatorios/tests/test_em_tela.py` (as partes de 100 linhas e as consultas que não crescem com as pessoas); tempo medido em [03-tasks](03-tasks.md), na versão `v1.5.0` |
| `RNF-38` | Proposto | Sem teste ainda |
| `RNF-02` | Pendente (M12) | `backend/tests/test_infraestrutura.py` (os limites de memória cabem em 2 GB); a medição no servidor fica no M12 |
| `RNF-03` | Pendente (M12) | `backend/tests/test_infraestrutura.py` (toda imagem de produção fixada pelo resumo), `backend/tests/test_roteiros_da_publicacao.py` (só uma tag de versão num commit da `main` publica); `compose.yaml` sobe o ambiente local, e o ponta a ponta do app roda contra ele no CI (`.github/workflows/mobile-e2e.yml`); a publicação no servidor fica no M12 |
| `RNF-04` | Implementado | Sem teste: `.github/workflows/`, com um filtro de caminho por pasta; o consumo de minutos é conferido à mão |
| `RNF-05` | Pendente (M12) | Reversão das migrações: `backend/financeiro/tests/test_migracoes.py`, `backend/aprovacoes/tests/test_modelos.py`, `backend/eventos/tests/test_migracoes.py`, `backend/comunicacao/tests/test_migracoes.py`, `backend/permissoes/tests/test_cargos_e_setores.py`, `backend/auditoria/tests/test_registro.py`, `backend/marca/tests/test_modelos_e_servicos.py`, `backend/relatorios/tests/test_parte5_pedidos.py`, `backend/kernel/tests/test_migracoes.py`, `backend/acesso/tests/test_migracoes.py`, `backend/notificacoes/tests/test_migracoes.py`; cópia e volta: `backend/tests/test_infraestrutura.py`, `backend/tests/test_roteiros_da_publicacao.py` (o disparo manual só volta a uma versão, sem compilar) e `infra/testes/copia.sh` (cópia e restauração em contêiner); o ensaio no servidor fica no M12 |
| `RNF-06` | Implementado | `backend/tests/test_email_url.py` (servidor de e-mail por variável de ambiente); anexos: a suíte roda com o armazenamento em memória no lugar do disco (`backend/config/settings_test.py`) |
| `RNF-08` | Implementado | Sem teste próprio: `uv run poe verify` e `npm run verify` cobram lint, tipos e cobertura mínima no CI |
| `RNF-09` | Implementado | `backend/tests/test_architecture.py`; os contratos do import-linter no `verify` do backend |
| `RNF-12` | Implementado, com as exceções das imagens e do nome do app | A verificação é a revisão de arquitetura por marco; o nome e as imagens do app, em `mobile/app.config.test.ts` |
| `RNF-13` | Implementado | `backend/tests/test_request_id.py`, `backend/tests/test_request_id_na_recusa.py` (toda recusa leva o ID da resposta); auditoria sem o texto digitado: `backend/tests/test_auditoria_sem_texto_digitado.py`; logs sem dado pessoal: `backend/relatorios/tests/test_parte6_geracao.py`, `backend/kernel/tests/test_idempotencia_limpeza.py`, `backend/notificacoes/tests/test_log_do_registro_do_aparelho.py`, `backend/financeiro/tests/test_rotina_isola_os_erros.py` (a falha da rotina vai ao log só com a classe do erro, o lugar e o identificador) |
| `RNF-14` | Pendente (M12) | No app: `mobile/e2e/` (aprovar uma solicitação, pagar em mão e a ação sensível do admin). A validação, a recorrência e o site estão sem teste de ponta a ponta |
