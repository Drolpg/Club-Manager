# Tarefas e marcos

Único lugar do repositório com os marcos, o andamento e as pendências. Os marcos M0 a M12 vêm do enunciado da
etapa 1; os marcos A1 a A11 são os da fase 2 (o aplicativo). Seguem a ordem de dependência; um por vez. Cada
marco passa por spec, plano, implementação com evidência, revisão de segurança e auditoria de coerência (ver a
Definition of Done na [constituição](00-constitution.md)).

Legenda do status: `Concluído`, `Em andamento`, `Spec aprovada`, `Pendente`. A coluna "Cartão" recebe o ID do cartão
do board quando ele existir; até lá fica `—`.

## Resumo

| Marco | Entregável | Requisitos | Status | Concluído em | Cartão |
| --- | --- | --- | --- | --- | --- |
| M0 Arquitetura | Avaliação, stack, estrutura, decisões e requisitos | — | Concluído | 2026-11-11 | — |
| M1 Fundação | Projeto, contêineres, banco, CI, esqueleto da API e do site | RNF-01 a RNF-05, RNF-08, RNF-09 | Concluído (`v0.1.0`) | 2026-11-12 | — |
| M2 Identidade e acesso | Convite, cadastro, login, verificação, desativação | RF-001 a RF-014, RF-116, RF-117 | Concluído (`v0.2.0`) | 2026-11-13 | — |
| M3 Permissões e auditoria | Cargos, setores, concessões, painel do admin, trilha | RF-015 a RF-027, RF-118 | Concluído (na `dev`) | 2026-11-13 | — |
| M4 Notificações | Registro, e-mail, caixa de entrada, preferências, agendador | RF-028 a RF-032, RF-119, RNF-10 | Concluído (na `dev`) | 2026-11-13 | — |
| M5 Motor de aprovações | Solicitação com versões, decisões, motivos, fila | RF-033 a RF-045, RF-120 a RF-122 | Concluído (na `dev`) | 2026-11-14 | — |
| M6 Financeiro: entradas | Cobranças, recorrência, Pix, validação, inadimplência, entradas | RF-046 a RF-072, RF-123 a RF-125 | Concluído (na `dev`) | 2026-11-14 | — |
| M7 Financeiro: saídas | Solicitação de gasto, envio, prestação, liquidação, estorno | RF-073 a RF-083, RF-126 a RF-128 | Concluído | 2026-11-15 | — |
| M8 Eventos | Proposta, orçamento, calendário, realização, cancelamento | RF-084 a RF-093, RF-129 a RF-131 | Concluído | 2026-11-20 | — |
| M9 Feed, documentos e perfil | Comunicados, comentários, reações, documentos, atas, perfil | RF-094 a RF-101, RF-132 a RF-143 | Concluído | 2026-11-21 | — |
| M10 Dashboard e relatórios | Dashboards, lista de lançamentos, relatórios em PDF e CSV | RF-102 a RF-111, RF-127, RF-144 a RF-147 | Concluído | 2026-11-27 | — |
| M11 Personalização | Escudo, cores, temas, ícones | RF-112 a RF-115 | Concluído | 2026-11-28 | — |
| M11b Acabamento visual | Fontes locais, contraste WCAG AA em qualquer paleta, biblioteca de UI em todas as telas e responsividade | RNF-15, RF-113 | Concluído | 2026-11-28 | — |
| M12 Produção | Deploy, backup, rollback, segurança, ponta a ponta, limpeza do legado | RNF-02, RNF-05, RNF-07, RNF-14 | Pendente | | — |

Marcos concluídos foram aprovados pelo dono do projeto na data indicada. A fase 2 (o aplicativo) começa antes
do M12: o M12 vem depois do A10 e antes do A11.

### Fase 2: o aplicativo

| Marco | Entregável | Requisitos | Status | Concluído em | Cartão |
| --- | --- | --- | --- | --- | --- |
| A1 Token do app | Sessão do aplicativo por senha e Google, encerramentos, rotas abertas do app, contrato exportável | RF-148 a RF-154, RN-028, RNF-17, RNF-18 | Concluído | 2026-12-04 | — |
| A2 Fundação do app | `mobile/`, CI, cliente gerado do contrato, login, marca e tema, navegação | RF-162, RF-171, RNF-16, RNF-18 a RNF-21 | Concluído | 2026-12-07 | — |
| A3 Notificações e push | Canais de envio, aparelho, push pelo FCM, preferência, caixa de entrada no app | RF-157 a RF-161, RN-029, RN-030 | Concluído | 2026-12-08 | — |
| A4 Acesso pelo app | Convite, cadastro, verificação, recuperação, telefone | RF-155, RF-156 | Concluído | 2026-12-08 | — |
| A5 Aprovações e cobranças | Solicitações e decisões; cobranças, pagamentos, recorrências, suspensões e entradas | RF-163, RF-164, RF-170 | Concluído | 2026-12-10 | — |
| A6 Saídas e lançamentos | Saídas, prestação de contas, lançamentos e formulário do gasto | RF-163, RF-165, RF-168, RF-170 | Concluído | 2026-12-11 | — |
| A7 Eventos e comunicação | Eventos, calendário, feed, documentos e atas | RF-160, RF-166, RF-167, RF-170 | Concluído | 2026-12-18 | — |
| A8 Dashboards, perfil e relatórios | Dashboards, perfil e relatórios | RF-160, RF-167, RF-168 | Concluído | 2026-12-19 | — |
| A9 Painel do admin | Usuários, convites, permissões, motivos, categorias, chaves Pix e marca | RF-101, RF-142, RF-151, RF-152, RF-160, RF-169, RF-170, RF-171 | Concluído | 2026-12-21 | — |
| A10 Qualidade e segurança do app | Ponta a ponta no emulador, revisão de segurança e LGPD da fase | RNF-17, RNF-19, RNF-23 | Concluído | 2026-12-26 | — |
| A11 Distribuição | Release Android por HTTPS, canal de menor custo, guia | RNF-20, RNF-22 | Pendente | | — |

## Dependências

| Marco | Depende de | Observação |
| --- | --- | --- |
| M2 | M1 | Sequência |
| M3 | M2 | Usuários para receber cargos, setores e concessões |
| M4 | M2, M3 | Destinatários e a consulta "quem pode fazer?" |
| M5 | M3, M4 | Permissão de aprovar, notificação de decisão e auditoria |
| M6 | M3, M4, M5 (só os motivos de decisão) | A feature 1 do M6 não depende do M5 |
| M7 | M5, M6 | A solicitação de gasto é um tipo do motor; a devolução é uma entrada |
| M8 | M5, M7 | Evento sem custo só depende do M5 |
| M9 | M3, M4 | Pode vir logo depois do M4, se convier |
| M10 | M6, M7, M8, M9 | O dashboard básico só depende do M3 |
| M11 | M3 | O PDF com marca depende do M10 |
| M11b | M11 | Aplica a biblioteca de UI e os tokens de contraste em todo o site |
| M12 | Todos | A infraestrutura de deploy pode ser ensaiada a partir do M1 |
| A1 | M2, M4 | Sessão do aplicativo ao lado da sessão do site |
| A2 | A1 | O app entra com o token |
| A3 | A1, A2 | O aparelho é ligado à sessão do aplicativo |
| A4 | A1, A2 | Rotas abertas do app |
| A5 | A2, A3 | Pagar e decidir pede a caixa de entrada e o push |
| A6 | A5 | Componentes de comprovante e de valor |
| A7, A8, A9 | A2 | Podem trocar de ordem; um marco por vez |
| A10 | A1 a A9 | Fecha o app pronto |
| A11 | M12, A10 | Precisa de HTTPS público |

Contratos que mais de um marco consome, fixados na spec técnica do marco que os cria: API pública de permissões
(M3), de auditoria (M3) e de notificações (M4); registro de tipo de solicitação e eventos de decisão (M5); catálogo
de motivos de decisão (M5); abertura de solicitação orçamentária para um evento (M7); consultas públicas de cada
contexto (M6 a M9, consumidas no M10); configuração de marca (M11).

## Marcos

### M0 — Arquitetura

- [x] Enunciado lido e rastreado em entregáveis
- [x] Descoberta do domínio: histórias, eventos e pontos em aberto
- [x] Desenho estratégico: contextos, mapa de contextos e linguagem ubíqua
- [x] Desenho tático dos três módulos core
- [x] Avaliação de arquitetura e decisão de estilo (ADR-001)
- [x] Requisitos numerados e Definition of Ready e Done ([spec](01-spec.md))

### M1 — Fundação

- [x] Estrutura de pastas, um módulo por contexto, com `public.py`
- [x] Contêineres: um comando sobe API, worker, banco, fila e site
- [x] CI por pasta, com a verificação completa e as fronteiras de módulo
- [x] Configuração só por variável de ambiente; `.env.example` versionado
- [x] Revisão de segurança do marco ([04-seguranca](04-seguranca.md), seção 3)
- [x] Auditoria de coerência e tag `v0.1.0`

### M2 — Identidade e acesso

- [x] Auditoria: registro só de inserção
- [x] Usuário, autenticação e comando `criar_admin`
- [x] Sessão: entrar, consultar e sair
- [x] Convites
- [x] Cadastro com senha, verificação e e-mails
- [x] Recuperação de senha
- [x] Administração de usuários
- [x] Google: cadastro e login
- [x] Documentação da API protegida (D-01)
- [x] Site
- [x] Validação final, revisão de segurança (seção 4 de [04-seguranca](04-seguranca.md)) e tag `v0.2.0`

### M3 — Permissões e auditoria

- [x] Catálogo e resolução de permissões
- [x] Cargos e setores
- [x] Classificação, concessões e API pública
- [x] Portas em `acesso` e histórico
- [x] Site
- [x] Validação final e auditoria de coerência

### M4 — Notificações

- [x] Despachante de eventos e eventos publicados
- [x] Registro, `notificar` e preferências
- [x] Tarefa de e-mail
- [x] Tratadores dos quatro eventos
- [x] Rotas da caixa e das preferências
- [x] Site
- [x] Mailpit e validação final

### M5 — Motor de aprovações

- [x] Domínio puro
- [x] Modelos e motivos de decisão
- [x] Tipos de solicitação e ciclo do solicitante
- [x] Decisões
- [x] Execução, encerramento e isolamento entre tipos
- [x] Notificações e lembretes
- [x] Consultas
- [x] Site
- [x] Tipo de demonstração e validação final

### M6 — Financeiro: entradas

Maior marco, dividido em seis features, nesta ordem. O critério de aceite (cobrança recorrente gerada sozinha,
notificada, paga, validada e encerrada) é atendido ao fim da terceira.

- [x] Categorias, chaves Pix e cobrança avulsa, com Pix copia e cola e QR Code (RF-046 a RF-049, RF-052, RF-053, RF-065)
- [x] Pagamento, validação, rejeição e recibo (RF-054 a RF-059)
- [x] Recorrência, geração automática e suspensão (RF-050, RF-051, RF-064)
- [x] Atraso, questionamento e isenção (RF-060 a RF-063)
- [x] Inadimplência: convocação, perdão e renegociação (RF-066 a RF-070)
- [x] Entradas sem devedor (RF-071, RF-072)
- [x] Decidir o armazenamento de anexos (ADR-014) antes do primeiro comprovante
- [x] Reavaliar a LGPD com os comprovantes, que podem conter dados bancários de terceiros
- [ ] Testar o Pix copia e cola em aplicativos de banco reais (risco 3)
- [x] Revisão de segurança e auditoria de coerência do marco

### M7 — Financeiro: saídas

- [x] Solicitação de gasto como tipo do motor (RF-073, RF-074)
- [x] Envio do recurso e prestação de contas (RF-075 a RF-077, RF-080)
- [x] Devolução da diferença e complemento (RF-078, RF-079, RF-128)
- [x] Liquidação (RF-081), cancelamento (RF-082) e estorno (RF-083, ADR-013)
- [x] Lembretes e visão de comprometido (RF-126, RF-127)
- [x] Revisão de segurança e auditoria de coerência do marco

### M8 — Eventos

- [x] Categorias e proposta de evento (RF-084, RF-085)
- [x] Solicitação orçamentária ligada ao evento (RF-086)
- [x] Publicação, calendário e histórico (RF-087, RF-088, RF-090)
- [x] Edição, realização e cancelamento (RF-089, RF-091 a RF-093, RF-130, RF-131)
- [x] Confirmação de presença (RF-129)
- [x] Revisão de segurança do marco
- [x] Auditoria de coerência do marco
- [x] Aprovação do marco pelo dono

### M9 — Feed, documentos e perfil

- [x] Refinar a spec: comentários e reações entram; pastas e acesso por cargo ficam no D-16
- [x] Comunicados, fixação e despublicação (RF-094, RF-096, RF-097, RF-132, RF-133)
- [x] Reações e comentários (RF-134 a RF-138)
- [x] Documentos, atas, versões e categorias (RF-095, RF-098, RF-099, RF-139 a RF-141)
- [x] Revisão de segurança da parte do feed
- [x] Perfil próprio e do admin, com o telefone próprio (RF-100, RF-101, RF-142, RF-143)
- [x] Revisão de segurança da parte do perfil
- [x] Auditoria de coerência do marco
- [x] Aprovação do marco pelo dono

### M10 — Dashboard e relatórios

- [x] Dashboard financeiro e básico (RF-102, RF-103), com a visão do caixa corrigida (RF-127, D-23)
- [x] Lista de lançamentos com filtros (RF-104)
- [x] Relatórios em PDF e CSV (RF-105 a RF-110) e "Meus dados" (RF-144)
- [x] Geração em segundo plano, aviso, download e expiração em 7 dias (RF-111, RF-145 a RF-147); biblioteca de
  PDF escolhida e medida (ADR-019, ADR-020, risco 6)
- [x] Revisão de segurança das duas features
- [x] Auditoria de coerência do marco
- [x] Aprovação do marco pelo dono

### M11 — Personalização

- [x] Escudo e cores base (`RF-112`), com padrão neutro no código e carga idempotente via CLI
  (`carregar_marca`)
- [x] Aplicação da marca, Design System do site (`Moldura` responsiva, componentes `src/ui/`, eliminação do
  `D-21`) e temas derivados com WCAG AA (`RF-113`)
- [x] Ícones e símbolos, incluindo símbolo secundário e seis slots de ícones de módulos (`RF-114`)
- [x] Configuração entregue ao site e aos PDFs de relatórios (`RF-115`)
- [x] Revisão de segurança, validação nos contêineres/navegador e auditoria de coerência do marco
- [x] Aprovação do marco pelo dono

### M11b — Acabamento visual

- [x] Contraste WCAG AA em `marca/domain/cores.py` (`--marca-texto-destaque`, `--texto-sobre-erro`,
  `--borda-campo` e ajustes semânticos) para qualquer paleta nos três temas (`RNF-15`)
- [x] Fontes locais (`Plus Jakarta Sans` e `Inter`, arquivos `.woff2` e licenças OFL), tokens, container
  queries em `.conteudo-principal` e biblioteca `src/ui/` ampliada
- [x] Aplicação uniforme do Design System, variantes de botão, tabelas responsivas com papéis ARIA e
  calendário cronológico móvel em todas as telas (`RNF-15`, `RF-113`)
- [x] Revisão de segurança, acessibilidade WCAG AA, auditoria de coerência e validação nos contêineres em
  375 px, 960 px e 1366 px
- [x] Aprovação do marco pelo dono

### M12 — Produção

- [ ] Deploy na instância única, HTTPS e publicação das imagens (ADR-016)
  - [x] Código da infraestrutura, da publicação por tag na `main` e das cópias, conferido por teste e por
    revisão de segurança; nenhuma versão publicada
- [x] Servir `https://<domínio>/.well-known/assetlinks.json` (JSON, sem redirecionamento) com o pacote do app
  e a impressão SHA-256 do certificado que assina o app instalado, para os App Links do Android (`RF-203`)
- [ ] Backup e rollback ensaiados (RNF-05)
- [ ] Medir a memória na instância (risco 1) e conferir o free tier (risco 2)
- [ ] Escolher o provedor de e-mail e configurar SPF e DKIM (ADR-015)
- [ ] Testes de ponta a ponta dos fluxos críticos (RNF-14)
- [ ] Avaliar DAST (D-03) e configurar o login do Google em produção (D-02)
- [ ] LGPD: confirmar a base legal e o procedimento de incidente
- [ ] Remover os resquícios do legado
- [ ] Revisão de segurança final e auditoria de coerência
- [ ] Merge da `dev` na `main`, com autorização do dono, e tag `v1.0.0`

### A1 — Token do app

- [x] Sessão do aplicativo com token guardado como hash e ID de instalação (ADR-023)
- [x] Login do app por senha e por Google em rotas abertas próprias, sem cookie e sem CSRF
- [x] Sair, sair de todos, encerrar pelo admin, encerrar ao redefinir a senha e ao desativar, prazo sem uso
- [x] Esquema OpenAPI versionado, com o Bearer e o envelope de erro, verificado no `verify`
- [x] Revisão de segurança e auditoria de coerência

### A2 — Fundação do app

- [x] Constituição com o escopo `mobile` (já estava); `mobile/` com Expo SDK 58, oxlint, `tsc`, Jest e
  cobertura de 80%
- [x] `mobile.yml` com filtro de caminho; tipos gerados do esquema e verificados
- [x] Login pelos dois modos, token no armazenamento seguro, marca e tema da API, navegação, sem rede
- [x] Biblioteca gratuita de login do Google escolhida por teste de prova e registrada (adendo 1 da ADR-022)
- [x] Build de desenvolvimento no emulador Android contra a API local
- [x] Revisão de segurança
- [x] Auditoria de coerência

### A3 — Notificações e push

- [x] Envio por canal (e-mail e push), port `ProvedorDePush` com FCM e fake (ADR-024)
- [x] Aparelho ligado à sessão do aplicativo; token de push único e esvaziado ao desativar
- [x] Preferência de push; texto do push por tipo; varredura de envios pendentes
- [x] Caixa de entrada, push e notificação aberta no app (a tela do item vem do A5 ao A9)
- [x] Rever o context map, porque os eventos de integração passaram de um punhado (gatilho da ADR-003, adiado
  do A1 para cá)
- [x] Revisão de segurança
- [x] Auditoria de coerência

### A4 — Acesso pelo app

- [x] Colar o link do convite ou do e-mail no app, com o token só em memória; o esquema do app e a rota
  inexistente sem token
- [x] Consulta de convite, cadastro com senha e com Google, verificação, reenvio, recuperação e telefone
- [x] Revisão de segurança
- [x] Auditoria de coerência

### A5 a A9 — Paridade de telas

- [x] A5: aprovações; cobranças, pagamentos com foto, recorrências, suspensões e entradas
  - [x] Aprovações no app: ações gerais da API (ADR-026), fila, lista, detalhe, decisões, comandos, cotação
    no cache privado e a solicitação aberta pela notificação
  - [x] Cobranças no app: ações gerais (`GET financeiro/acoes/`) e pessoas por finalidade
    (`GET financeiro/pessoas/`), aba Financeiro ("Minhas cobranças" e "Cobranças"), detalhe com QR Code Pix
    local e cópia sensível, envio multipart de foto/galeria/arquivo e em mão, decisões da gestão com motivos,
    cobrança avulsa e lote, recibo/comprovante no cache privado e cobrança aberta pela notificação
  - [x] Entradas, recorrências e suspensões no app: ações gerais ampliadas, pessoas para suspensão e
    `acoes` nos itens (ADR-026), aba Financeiro com cinco opções, entradas com resumo, detalhe, decisões,
    estorno e registro com foto/galeria/arquivo, entrada aberta pela notificação, recorrências (criar,
    editar, desativar, histórico) e suspensões (criar, encerrar, histórico)
  - [x] Revisão de segurança
  - [x] Auditoria de coerência
- [x] A6: saídas, prestação de contas e lançamentos; reenviar e editar a solicitação do gasto com o formulário
  do gasto
  - [x] Saídas e lançamentos no app: ações gerais `ver_saidas` e `ver_lancamentos` e o complemento a enviar
    no detalhe da saída (ADR-026), aba Financeiro com sete opções, saídas com caixa, filas, filtros, detalhe e
    histórico, envio do recurso, prestação de contas e devolução da sobra com foto/galeria/arquivo, devolução
    da prestação, liquidação e estorno, estornos registrados, lançamentos e saída aberta pela notificação
  - [x] Formulário do gasto no app: `pedir_gasto` nas ações gerais, a indicação do aprovador pela regra do
    motor (`aprovacoes.public`) e a lista dos elegíveis nas referências do gasto (ADR-026), pedir gasto com
    itens, cotação por foto/galeria/arquivo e aprovador indicado quando exigido, pedir complemento na saída,
    reenviar e editar a solicitação de gasto
  - [x] Revisão de segurança
  - [x] Auditoria de coerência
- [x] A7: eventos e calendário; feed, documentos e atas
  - [x] A regra de quem precisa indicar aprovador no pedido do evento vem da API do motor de aprovações, e não
    é repetida no módulo de eventos
  - [x] Eventos e calendário no app: ações gerais `ver_eventos` e `propor_evento` (ADR-026) e os elegíveis do
    aprovador indicado nas referências dos eventos, seção "Clube" no "Início", agenda do mês, todos os eventos
    com filtros, detalhe com as solicitações e a saída do orçamento, presença, propor, editar, reabrir,
    confirmar a realização, cancelar, orçamento com o formulário do gasto e a cotação, evento aberto pela
    notificação e o conteúdo do evento na solicitação
  - [x] Documentos e atas no app: ação geral `GET comunicacao/acoes/` (`ver_documentos`, `enviar_documento`
    e `registrar_ata`, ADR-026), entrada "Documentos" na seção "Clube", lista com filtros, detalhe com as
    versões e os comunicados que indexam, abertura de qualquer versão no visualizador do sistema, enviar
    documento e registrar ata com foto, galeria ou arquivo, nova versão com motivo, arquivar e desarquivar
  - [x] Feed e comunicados no app: ações gerais `ver_feed`, `publicar_comunicado` e `ver_despublicados`
    (ADR-026), entrada "Feed" na seção "Clube", feed com fixados e paginação, detalhe do comunicado com
    documentos vinculados, reações e quem reagiu, comentários (comentar, editar, ocultar e reexibir), publicar
    e editar com documentos da aba, fixar, desafixar, despublicar, republicar, despublicados, comunicado e
    comentário abertos pela notificação e títulos de "Comunicados que indexam" abrindo o comunicado
  - [x] Revisão de segurança
  - [x] Auditoria de coerência
- [x] A8: dashboards, perfil e relatórios
  - [x] Painel no "Início" (completo e básico), com os dois gráficos, mês, atalhos com filtro e a proporção
    calculada pela API
  - [x] "Meu perfil": cadastro, permissões por nome, histórico de pagamentos e eventos relacionados
  - [x] Revisão de segurança do painel e do perfil
  - [x] Relatórios no app: entrada em "Mais", pedir, acompanhar, abrir PDF, CSV e ZIP (com pergunta
    antes de "Meus dados"), pedir de novo, destino do aviso e sem conexão; `acoes` e rota `repetir` na
    API
  - [x] Revisão de segurança dos relatórios no app
  - [x] Auditoria de coerência
- [x] A9: painel do admin e marca
  - [x] Meus aparelhos no app: as próprias sessões do aplicativo, com encerrar, junto das sessões de outro
    usuário
  - [x] Usuários e convites no app: "Administração" em "Mais", convites com o link, lista e ações do
    usuário, histórico, perfil de outro usuário com aviso, o aviso de novo diretor abrindo o usuário e
    as sessões do aplicativo no site
  - [x] Revisão de segurança dos usuários e convites
  - [x] Classificação e permissões no app: "Cargos", "Setores" e "Permissões" em "Administração"; na tela do
    usuário, cargo, setores, permissões com as origens e acesso total
  - [x] Revisão de segurança da classificação e das permissões
  - [x] Catálogos do clube no app: "Motivos de decisão", "Categorias financeiras", "Categorias de evento",
    "Categorias de documento" e "Chaves Pix" em "Administração"
  - [x] Revisão de segurança dos catálogos
  - [x] Marca no app: "Marca" em "Administração" (admin, `marca.gerenciar` e acesso total), nome, cores
    `#RRGGBB` com amostra e tema padrão, avisos de contraste, escudo, símbolo e ícones em PNG/WebP pelo
    seletor de arquivos, restauração ao padrão neutro com confirmação e histórico; `GET marca/acoes/` na API
  - [x] Revisão de segurança da marca no app
  - [x] Auditoria de coerência

### A10 — Qualidade e segurança do app

- [x] Ponta a ponta dos fluxos críticos com Maestro no emulador, no CI (só em `push` na `dev` e por disparo
  manual, não nos pull requests): cinco fluxos contra a API do compose, verdes no runner
- [x] Revisão de segurança e LGPD da fase (token, push, anexos, perda do aparelho): feita na leitura do código
  e no emulador, com a digital, a câmera, os arquivos e o push de cobrança conferidos num celular em
  2026-12-24; o relatório é a seção 39 de [04-seguranca](04-seguranca.md)
- [x] Auditoria de coerência
- [x] Bloquear a captura de tela onde há link, token ou senha visível (miniatura de apps recentes do Android):
  conferido no emulador e, na tela de entrada, no celular, com a miniatura coberta
- [x] Prova num celular com Android 14, em 2026-12-24 e 2026-12-26: push de cobrança, digital e PIN, câmera,
  galeria, abertura de PDF e CSV, falta de conexão e navegação. O que ela não cobriu passou ao A11 por decisão
  do dono (débitos D-34, D-38, D-44, D-49, D-51 e D-65)
- [x] Rever o risco aceito pelo dono em 2026-12-19 para as ações do admin e a gestão da marca pelo celular
  (biometria ou reautenticação): confirmação forte implementada (ADR-027) e conferida no emulador (recusa
  sem bloqueio de tela, cancelamento, biometria simulada, PIN e janela) e, com a digital e o PIN reais, no
  celular
- [x] Atualizar os seis pacotes do SDK 58 com correção pendente, com build nativo e nova prova no emulador
  (débito D-58, resolvido)
- [x] Ligar as rotas tipadas do Expo Router, conferidas no `verify` (débito D-31, resolvido)
- [x] Compilar o app Android de desenvolvimento no CI, sem segredo (débito D-30, resolvido)
- [x] Rever o `npm audit` do app com a decisão do dono por aviso (débito D-29, revisto)
- [x] Passo `npm audit` do CI do app passa a barrar só falhas críticas; as 16 altas de ferramenta ficam como risco
  aceito pelo dono em 2026-12-22 (D-67); a contagem de 2026-12-23, com 19 altas, está no D-29
- [x] Conferir a notificação aberta pela bandeja do sistema: no celular, com push real de cobrança, o toque
  abriu o item certo com o app em segundo plano e fechado
- [x] Fazer o aviso que pede ação vibrar: um canal novo vibra, provado no celular em 2026-12-26 com a tela
  bloqueada e o som ligado; no modo vibrar, a prova não foi repetida e passou ao A11
- [x] Rever o aviso do `redirectTo` com link no `expo-router`: mantido como débito, com o gatilho na feature
  de links do A11 ou na troca do SDK (D-66)
- [x] Rever o desempenho da tela "Permissões", os pedidos repetidos de ações gerais no "Início" e a
  rolagem até "Conceder" depois de escolher uma pessoa (débitos D-63 e D-64, resolvidos; o D-61 espera a
  medição no build de release)
- [x] Barra de abas inferior sem truncar os rótulos com a fonte do sistema em 200% (débito D-39, resolvido)
- [x] Rever o risco de o comprovante, o recibo ou a cotação copiados pelo visualizador do sistema (aceito em
  2026-12-09): mantido pelo dono em 2026-12-26; a prova no celular abriu os arquivos, mas não verificou se
  fica cópia
- [x] A API passar a mandar `Cache-Control: no-store` nas respostas JSON: um middleware em `kernel/` que põe o
  cabeçalho em toda resposta de `/api/` sem `Cache-Control`, preservando os que existem, com teste
- [x] Não criar outro registro quando um envio se repete (`RNF-23`, ADR-030): a API reconhece a chave em 25
  rotas; o site e o app a mandam em toda rota protegida que usam. Conferido com a conexão cortada depois de
  gravar, no navegador e no emulador
- [x] Decidir só a versão que a pessoa leu, na API, no site e no app (`RF-036` a `RF-038`)
- [x] Complemento de gasto que segue o pedido até o envio, um de cada vez e nunca acima da diferença
  (`RF-079`, `RF-128`)
- [x] Corridas entre pessoas e fila fora do ar: dois admins, login, estorno e liquidação, envio e
  cancelamento, relatório preso (`RN-024`, `RN-025`, `RNF-10`)
- [x] Confirmação em diálogo das ações sensíveis do admin no site, como no app
- [x] Primeiro lote do novo desenho do app: formas, aba ativa e cabeçalho do "Início"; a aparência nos três
  temas e com a fonte em 200% foi conferida no emulador
- [x] A mesma chave Pix não se cadastra duas vezes, na API, no site e no app (`RN-031`)
- [x] Prova completa no emulador (três passadas) e no navegador (duas), com os defeitos achados corrigidos:
  aviso aberto depois de um link, recusa mostrada no campo certo, classificação que trocava a escolha e
  identificador do pedido no log das recusas
- [x] Ação sem resposta no site: a tela diz que ela pode ter sido feita e busca a situação atual
- [x] Link tocado com o app encerrado abre o item certo, e um endereço sem tela não derruba o app
- [x] Fila fora do ar: a ação espera uma vez só, e a varredura repõe os avisos (`RNF-10`)
- [x] Rotina diária do financeiro às 6h15, 9h15 e 12h15, sem repetir aviso (`RF-053`, `RNF-10`)
- [x] Suspensão de cobranças encerrada pela rotina quando o período acaba, com auditoria (`RF-064`)

### A11 — Distribuição

- [ ] Build de release Android só com HTTPS (depois do M12)
  - [x] Comando que cria a chave e comando que monta, assina e confere a release, com a versão `1.0.0`, código 1
    (ADR-029, ainda proposta); conferido com chave descartável
  - [ ] Abrir a release num aparelho, com a chave definitiva, antes de distribuir
- [ ] Login do Google de produção com outro client id web e o SHA-1 da chave de release; o cliente Android da
  chave de debug fica só no projeto Google de desenvolvimento
- [ ] Canal de distribuição de menor custo escolhido pelo dono: o site, em 2026-12-27 (ADR-029); falta o guia para os
  diretores
- [x] App Links do Android no código: o `app.config.ts` declara o filtro com verificação automática para
  `https://<domínio>` e os caminhos `/convite/`, `/verificar/` e `/redefinir-senha/`; o `+native-intent.ts` os leva ao
  fluxo do link colado, com o token só em memória, sem criar uma tela por caminho (`RF-203`)
  - [ ] Conferir no aparelho, com o site no ar: `adb shell pm get-app-links app.clubmanager` (domínio `verified`)
- [x] Com a sessão confirmada, um link de convite, verificação ou redefinição não age sobre ela: o app mostra
  "Este link é para usar fora da sua conta. Saia do app para continuar." com "Cancelar" e descarta o token
- [x] Impressão SHA-256 do `assetlinks.json`: a da chave de release, a mesma que confere o APK publicado, lida da
  configuração do servidor
- [ ] Rever o risco de o link ficar no histórico da área de transferência do teclado, se o app passar a lê-lo
  automaticamente
- [x] Segundo push e link tocados enquanto o app abre (débitos D-70 e D-71); falta a prova em aparelho
- [ ] Conferir no celular, na versão de release, o que a prova do A10 não cobriu (débitos D-34, D-38, D-44,
  D-49, D-51 e D-65): letra a 200%, leitor de tela, avisos que não são de cobrança, ZIP de "Meus dados",
  galeria em cobrança, gasto e orçamento, compartilhar convite e o aviso no modo vibrar
- [ ] Medir "Permissões" e "Usuários" no build de release (débito D-61)
- [ ] iPhone, se o dono decidir: Universal Links, com o arquivo `apple-app-site-association` no mesmo domínio
  (exige a conta Apple); o colar do link funciona igual

### v1.2.0 — Ajustes de privacidade

Decisão do dono de 2026-12-26, antes de convidar os diretores. O código está em branches próprias.

- [x] Telefone opcional no cadastro e no perfil, na API, no site e no app (`RF-004`, `RF-143`, `RF-156`)
- [x] Aviso do cadastro novo, igual no site e no app (`RF-185`)
- [x] Aviso para cobrir CPF, agência e conta antes de anexar um comprovante, no site e no app (`RF-186`)
- [x] Anonimização no aviso do cadastro (`RF-185`) e caminho do app para a página do site, no cadastro e em "Mais"
  (`RF-204`)
- [ ] Página pública `/privacidade` no site (`RF-194`): código e testes escritos; falta fechar a verificação
- [x] Escudo do clube no ícone, na abertura e no aviso do app, e no ícone da aba e da tela inicial do site (já na
  `v1.1.0`)
- [ ] Integração na `dev`, a API antes do app, e conferência do app instalado contra a API nova
- [ ] Revisão de segurança e auditoria de coerência
- [ ] Aprovação do dono

### v1.3.0 — Estilos do clube, regras do financeiro e correção de conta

- [x] Estilos do clube, até dois ativos, na API, no site e no app (`RF-187` a `RF-192`)
- [x] Quem fez cada mudança no histórico da marca, no site e no app (`RF-193`)
- [x] Aviso ao devedor na isenção e no cancelamento direto (`RF-063`, `RF-065`)
- [x] Estorno só por outra pessoa, também para o admin (`RF-083`, `RN-012`)
- [x] Correção do nome pelo administrador, no site, e texto retirado dos avisos que citam o nome antigo (`RF-181`,
  `RN-042`)
- [x] Troca do e-mail com link e senha, no site, e comando do servidor para quem perdeu os dois (`RF-182`, `RF-183`)
- [x] Roteiro para recomeçar sem os lançamentos do teste (`infra/README.md`)
- [x] Repetir a prova do roteiro em contêineres (`infra/testes/recomecar.sh`), que ganhou a tabela da troca de e-mail: no CI
- [x] Provar a troca do e-mail com o sistema em contêineres, o e-mail recebido na caixa de testes e a tarefa que vence os
  pedidos, chamada pela fila
- [ ] Provar no app: criar e editar um estilo, letra grande, leitor de tela e um celular
- [x] Conferir um app anterior à versão contra a API nova (`RNF-27`, `RNF-29`), no emulador
- [x] Quebrar a palavra longa nas listas do celular, que escondia os dados de todas as linhas
- [x] Dizer o motivo na tela de entrar também a quem recarrega a página depois da troca do e-mail
- [ ] Revisão de segurança por outra pessoa e auditoria de coerência
- [ ] Aprovação do dono

Fora desta versão: a anonimização de contas, os e-mails com a marca do clube e o Pix automático.

### E-mails com a marca do clube — versão a definir

Proposta, à espera de aprovação. Fora da `v1.3.0`; já inclui os e-mails da correção de conta.

- [x] Envio único em texto puro e HTML, com a marca por uma porta (`RF-195`, ADR-034)
- [x] Falha de envio sem o endereço da pessoa no log, em todo e-mail, e escudo com erro sem impedir o envio
- [x] Confirmação do e-mail, nova senha e todos os avisos no modelo novo
- [x] Valor e vencimento gravados à parte na notificação, com migração reversível
- [ ] Conferir no Gmail de verdade, em tela clara e escura, e se a mensagem cai em spam
- [x] Passar ao modelo os quatro e-mails da correção de conta (`v1.3.0`)
- [ ] Aprovação do dono

### Versões do aplicativo — versão a definir

O site guarda e oferece o APK, e o app avisa que há versão nova (ADR-035).

- [x] Conferência da assinatura e leitura do APK, sem biblioteca nova (`RF-197`, `RN-048`), e o comando `conferir_apk`
- [x] Publicar, listar, retirar e oferecer pela API (`RF-196`, `RF-198`, `RN-049` a `RN-055`)
- [x] Entrega pelo proxy, volume fora da cópia e impressão digital no servidor (`RNF-32` a `RNF-34`)
- [x] Aviso no "Início" e em "Mais" do app (`RF-201`, `RF-202`)
- [x] Página "Aplicativo" e tela "Versões do aplicativo", no site (`RF-196`, `RF-198` a `RF-200`)
- [ ] Conferir com `conferir_apk` um APK assinado com a chave definitiva
- [ ] Gravar a impressão digital no servidor, com `infra/segredos.sh`, antes da primeira publicação
- [ ] Publicar, baixar no celular, instalar por cima e ver o aviso com um segundo arquivo, de código maior
- [x] O filtro dos App Links não cobre `/aplicativo`: o botão do aviso voltaria para o próprio app
- [ ] Aprovação do dono

### v1.5.0 — Relatórios na tela e cadastro pendente (app 1.3.0)

Plano aprovado pelo dono em 2026-12-31, com os achados do teste no celular de 2026-12-29. Sem migração.

Decisões dele: relatórios na tela no site e no app; corrigir o nome e pedir a troca do e-mail também no app, com a
anonimização só no site; excluir de vez o cadastro que não verificou o e-mail; e o primeiro aviso de realização na
manhã seguinte ao evento.

- [x] API: reenviar o link e excluir o cadastro que aguarda verificação (`RF-206`, `RF-207`, `RN-056`, `RN-057`)
- [x] API: relatório na tela (`RF-205`, `RN-058`, ADR-036). Medido em 2026-12-31 na máquina de testes, sem os
  contêineres, com 341 pessoas e cerca de 800 lançamentos por mês: extrato do mês, 0,08 s; de 12 meses (8.805 linhas),
  0,41 s; balancete de 12 meses, 0,33 s; fluxo de caixa de 12 meses, 0,36 s; os outros, até 0,05 s
- [x] Repetir a medição do `RNF-37` nos contêineres, com o limite de memória de produção: até 0,89 s, na seção 41 de
  [04-seguranca](04-seguranca.md)
- [x] API: aviso de realização sem a etapa do próprio dia (`RF-091`, `RF-131`)
- [x] App: a seta das abas não cobre o nome com a letra no máximo
- [x] App: o aviso de permissão, de classificação, de papel de admin e de diretor desativado leva ao lugar certo
- [x] App: corrigir o nome e pedir a troca do e-mail (`RF-181`, `RF-182`)
- [x] Site: as telas do cadastro pendente e do relatório, sem o que sobrou de `aprovadores_gastos`
- [x] App: as telas do cadastro pendente e do relatório, sem o que sobrou de `aprovadores_gastos`
- [x] Atualizar os débitos com o que o teste no celular provou
- [ ] Conferir o app `1.2.0` contra a API nova (`RNF-38`). O contrato da `v1.4.0` foi comparado com o novo em 2026-12-31:
  só há acréscimos. Falta abrir o app instalado contra a API nova
- [x] QA e revisão de segurança por quem não escreveu o código, em 2026-12-31: nenhum defeito alto ou médio
- [x] Os dois defeitos leves dessa conferência: o cadastro pendente que já saiu, agora com o motivo no lugar do texto
  geral, e a emenda do relatório na tela quando uma linha sai e outra entra
- [ ] Conferir as telas novas em navegador e em aparelho
- [ ] Aprovação do dono

## Pendências

| Pendência | Quando | Dono |
| --- | --- | --- |
| IDs dos cartões do board para cada marco | Antes de abrir o M6 | Dono do projeto |
| Provedor de e-mail (ADR-015) | M12 | Dono do projeto |
| CI/CD, deploy e dimensionamento da instância (ADR-016) | M12 | Dono do projeto |
| Base legal da LGPD confirmada por alguém qualificado | Antes da produção | Dono do projeto |
| Decisões do enunciado ainda abertas para o marco M12 | Refinamento de cada marco | Dono do projeto |
