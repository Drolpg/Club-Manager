# Tarefas e marcos

Único lugar do repositório com os marcos, o andamento e as pendências. Os marcos vêm do enunciado da etapa 1 e
seguem a ordem de dependência; um por vez. Cada marco passa por spec, plano, implementação com evidência, revisão
de segurança e auditoria de coerência (ver a Definition of Done na [constituição](00-constitution.md)).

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

Marcos concluídos foram aprovados pelo dono do projeto na data indicada. O próximo é o M12.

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
- [ ] Backup e rollback ensaiados (RNF-05)
- [ ] Medir a memória na instância (risco 1) e conferir o free tier (risco 2)
- [ ] Escolher o provedor de e-mail e configurar SPF e DKIM (ADR-015)
- [ ] Testes de ponta a ponta dos fluxos críticos (RNF-14)
- [ ] Avaliar DAST (D-03) e configurar o login do Google em produção (D-02)
- [ ] LGPD: confirmar a base legal, decidir a anonimização a pedido e o procedimento de incidente
- [ ] Remover os resquícios do legado
- [ ] Revisão de segurança final e auditoria de coerência
- [ ] Merge da `dev` na `main`, com autorização do dono, e tag `v1.0.0`

## Pendências

| Pendência | Quando | Dono |
| --- | --- | --- |
| IDs dos cartões do board para cada marco | Antes de abrir o M6 | Dono do projeto |
| Provedor de e-mail (ADR-015) | M12 | Dono do projeto |
| CI/CD, deploy e dimensionamento da instância (ADR-016) | M12 | Dono do projeto |
| Base legal da LGPD confirmada por alguém qualificado | Antes da produção | Dono do projeto |
| Decisões do enunciado ainda abertas para o marco M12 | Refinamento de cada marco | Dono do projeto |
