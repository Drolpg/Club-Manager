# Plano técnico

Arquitetura, estrutura de pastas, decisões numeradas, estratégia de testes e a tabela de débitos e melhorias
futuras. Complementa a [constituição](00-constitution.md) e a [spec](01-spec.md).

## 1. Arquitetura

### Contexto

```mermaid
flowchart LR
  admin(["Admin"])
  diretor(["Diretores"])
  system["Club Manager<br/>site, aplicativo e API"]
  google[/"Google (login social)"/]
  email[/"Provedor de e-mail"/]
  push[/"FCM (push no celular)"/]
  fora(["Titular da conta e banco<br/>fora do sistema"])

  admin -->|"gerencia usuários, permissões e cadastros"| system
  diretor -->|"pedem, aprovam, pagam, consultam"| system
  system -->|"valida o login"| google
  system -->|"envia notificações"| email
  system -->|"envia avisos ao aplicativo"| push
  diretor -.->|"pagam e transferem por fora"| fora
```

O banco e o titular da conta não se integram ao sistema: os valores são escriturais (RN-023).

### Containers

| Container | Responsabilidade | Tecnologia | Decisão |
| --- | --- | --- | --- |
| `web` | Servir o site e repassar `/api` | Caddy 2; React 19, Vite 8, TypeScript 7 | ADR-005 |
| `api` | Toda a regra de negócio, permissões e auditoria | Python 3.14, Django 6.1, DRF 3.18, gunicorn | ADR-001, ADR-004 |
| `worker` | Tarefas agendadas e trabalho em segundo plano | Celery 5.7, mesma imagem da `api` | ADR-006 |
| `db` | Dados; schema só por migrações | PostgreSQL 18 | ADR-004 |
| `redis` | Fila do Celery, sem persistência | Redis 8 | ADR-006 |

O diagrama de containers está no README. Em produção nenhuma porta de banco ou Redis é publicada; em
desenvolvimento, só em `127.0.0.1`.

O aplicativo (`mobile/`, ADR-022) não é container: roda no celular, fala com a API pelo mesmo `/api` do `web`
e não entra em nenhuma imagem.

### Módulos e dependências

Um módulo só importa os que estão abaixo dele, e só pelo `public.py`.

```mermaid
flowchart TB
  rel["relatorios"] --> evt["eventos"] --> fin["financeiro"] --> apr["aprovacoes"]
  rel --> com["comunicacao"]
  rel --> mar["marca"]
  apl["aplicativo"] --> ace
  apr --> notif["notificacoes"]
  com --> notif
  mar --> perm["permissoes"]
  notif --> perm --> ace["acesso"] --> aud["auditoria"]
```

`aplicativo`, `aprovacoes`, `comunicacao` e `marca` estão no mesmo nível e não se importam. `aplicativo` guarda e
oferece as versões do app Android, e só importa `acesso` e `auditoria`. `comunicacao` importa a API
pública de `notificacoes`, `permissoes`, `acesso` e `auditoria`, e só delas; o contrato `layers` já permite
isso. `kernel` (erros, saúde, logs, despachante de eventos) não conhece nenhum módulo. `relatorios` é o
módulo de cima e só lê, pela API pública, `acesso`, `permissoes`, `marca`, `aprovacoes`, `financeiro`,
`eventos`, `comunicacao`, `notificacoes` e `auditoria`; o perfil do usuário (M9) e o dashboard (M10) são
features sem tabela, e os relatórios em PDF e CSV (M10) trazem a primeira tabela do módulo, o pedido de
relatório, gerado pelo worker. Os números do dashboard são calculados pelo módulo dono e expostos
por consultas públicas só de leitura; a lista de lançamentos é do `financeiro`.

| Regra | Como é verificada |
| --- | --- |
| Um módulo só importa os que estão abaixo dele | Contrato `layers` do import-linter (`uv run poe imports`) |
| De outro módulo, só se importa `<modulo>.public` | `tests/test_architecture.py` |
| Todo módulo tem `public.py` | `tests/test_architecture.py` |
| `<modulo>.domain` não importa Django, DRF, Celery nem drf-spectacular | `tests/test_architecture.py` |
| `kernel` não conhece nenhum módulo | `tests/test_architecture.py` |
| Rota sem permissão declarada é negada | Permissão padrão do DRF; teste em `tests/test_errors.py` |
| Não há migração pendente | `uv run poe migrations-check` |

Todas rodam em `uv run poe verify`, na máquina e no CI. Ainda sem verificação automática, conferidas na revisão
de cada feature: views e serializers sem regra de negócio; estado de aggregate alterado só pelos métodos dele;
referência entre módulos por ID, sem chave estrangeira.

### Padrões de integração

- **Permissões.** O módulo declara as suas ao iniciar (`permissoes.public.registrar_permissao`, código
  `<recurso>.<acao>`, que nunca muda de significado) e pergunta com `pode`, `quem_pode` e `le_gestao`. Sem cache:
  a mudança vale na requisição seguinte. Um módulo de baixo que precisa da resposta de um de cima define uma
  porta com padrão seguro, registrada pelo de cima ao iniciar.
- **Notificações.** Módulos acima de `notificacoes` declaram os tipos (`registrar_tipo`) e notificam dentro
  da transação do caso de uso (`notificar`), com uma `chave` que identifica o fato e impede a duplicata.
  Módulos abaixo publicam um evento definido no próprio `public.py` (`kernel.events.publish`), tratado por
  `notificacoes` na mesma transação. Eventos de hoje: `CadastroConcluido`, `PapelDeAdminAlterado`,
  `ClassificacaoAlterada`, `ConcessaoIndividualAlterada`, `SessaoDoAplicativoEncerrada` (desativa o aparelho
  de push da sessão) e `NomeDoUsuarioTrocado` (retira o texto dos avisos que citam o nome antigo, RN-042).
  Cada tipo declara também o título e o texto fixos do push (`TextoDoPush`), conferidos contra um catálogo
  por teste. O e-mail e o push só são enfileirados depois do commit; o envio de cada canal trava a linha, e
  uma varredura agendada a cada 15 minutos retoma o que a fila perdeu. O valor e o vencimento vão à parte
  (`destaques`), gravados na notificação: o e-mail nunca os procura no texto, que tem partes escritas por
  pessoas. O push sai pela port `ProvedorDePush` (FCM HTTP v1), com a conta de serviço em
  `FCM_CONTA_DE_SERVICO`; sem ela, o push fica dispensado.
- **E-mail.** Todo e-mail sai por `kernel/correio.py` (ADR-034): quem chama entrega o texto puro e a `Carta`, com as
  mesmas partes, e o `kernel` monta o HTML e envia os dois. A marca chega por uma porta, `registrar_marca`, que
  `marca` preenche ao iniciar; o padrão seguro é o visual neutro, sem escudo. Erro ao ler a marca usa o neutro;
  erro ao pôr o escudo manda o HTML sem ele; erro ao montar o HTML manda só o texto puro. A falha de envio sobe
  como `FalhaNoEnvio`, só com o tipo do erro, porque a mensagem do servidor pode trazer o endereço da pessoa.
- **Motor de aprovações.** O módulo dono de um tipo chama `aprovacoes.public.registrar_tipo(codigo, nome,
  permissao_de_aprovar, tem_valor, preparar, ao_mudar, permissao_de_enviar, so_pelo_modulo_dono, conferir)`.
  `conferir`, opcional, recebe o conteúdo e o ID do pedido antes do `preparar`, para o que depende de qual
  pedido é; `preparar` valida e normaliza o conteúdo; `ao_mudar` recebe cada mudança, na mesma transação. Com
  `so_pelo_modulo_dono`, as rotas do motor só decidem o tipo. Só o módulo dono põe em execução e encerra.
- **Envio repetido.** A rota `POST` que cria registro sem uma situação que barre a segunda vez recebe
  `@idempotente` (`kernel/idempotencia.py`, ADR-030). A chave é a primeira gravação da transação da criação:
  dois envios iguais ao mesmo tempo esperam um pelo outro. `tests/test_idempotencia_rotas.py` falha se uma
  rota `POST` nova não estiver classificada como protegida ou dispensada, com o motivo.
- **Busca nas listas.** O parâmetro `busca` e a condição que ele vira no banco ficam só em `kernel/busca.py`
  (`campo_de_busca` e `contem`), com a extensão `unaccent` do PostgreSQL. O serviço da lista confere a
  permissão e só então soma a condição. O nome de uma pessoa é de `acesso`: os lançamentos o procuram por
  `acesso.public.ids_por_nome`. `backend/gunicorn.conf.py` tira a consulta da URL e a página de origem do log
  de acesso.
- **Depois do commit.** E-mail e trabalho pesado são agendados por `kernel/fila.py`, o único lugar, além da
  guarda do anexo (`kernel/anexos.py`), que usa `transaction.on_commit`; a tarefa recebe só IDs, nunca um
  token. O link de acesso sai antes dos relatórios e dos avisos (`CELERY_TASK_ROUTES`). O anexo de um pedido
  recusado depois de gravado é apagado no fim da requisição. Com a fila fora do ar, a operação já gravada
  não vira erro: o agendamento tem prazo curto, a falha vai para o log só com o nome da tarefa e, na
  mesma transação, as seguintes que uma varredura repõe (`reposta=True`) são puladas, com aviso no log; as
  outras continuam sendo tentadas. Quem repõe é cada módulo: uma varredura, uma rotina ou a própria pessoa,
  pedindo de novo.

- **Quem não pode, mesmo com a permissão.** A segregação do financeiro (RN-012) fica numa função só, por registro,
  usada pelo comando e pelo campo `acoes`: a recusa e o botão que não aparece vêm do mesmo lugar.
- **Nome de quem fez, na marca.** `marca` não importa `acesso`; pede os nomes a `permissoes.public.nomes_de`, numa
  consulta só para a página inteira do histórico.
- **Estilos do clube.** A API calcula todas as cores, e o site e o app só as aplicam. O resultado fica
  memorizado em cada processo, por fundo e cores, porque a leitura da marca é pública. Toda escrita trava o
  registro único da marca, e a vaga e o nome têm índice único. Um estilo nunca substitui o tema padrão.
- **Troca de credencial.** Quem muda o e-mail de uma conta trava a conta e depois o pedido, nesta ordem, a mesma de quem
  desativa. A senha é conferida antes da trava, porque é lenta, e comparada de novo depois dela.

## 2. Estrutura de pastas

```text
.
├── compose.yaml              Sobe o sistema inteiro
├── compose.override.yaml     Só em desenvolvimento: expõe portas e sobe o Mailpit
├── compose.prod.yaml         Só em produção: imagens prontas, limites de memória, portas 80 e 443
├── .env.example              Variáveis de ambiente, sem valores reais
├── infra/                    Produção: modelos da nuvem, roteiros de operação e o passo a passo (README)
├── backend/                  API e worker (uma imagem, dois comandos)
│   ├── config/               Configuração do Django, rotas de topo, aplicação Celery
│   ├── kernel/               Base técnica; não conhece nenhum módulo
│   ├── auditoria/ acesso/ permissoes/ notificacoes/ marca/ aplicativo/
│   ├── aprovacoes/ comunicacao/ financeiro/ eventos/ relatorios/
│   ├── tests/                Testes da base técnica e de arquitetura
│   └── scripts/              Utilitários de desenvolvimento
├── frontend/src/             api/ (cliente, sem regra), paginas/ (telas), test/
├── mobile/                   Aplicativo (Expo); sem regra de negócio
│   ├── app.config.ts         Nome do clube, pacote neutro, versão, retrato, backup desligado, permissões, plugins
│   ├── assets/               Ícone, abertura e ícone do aviso com o escudo do clube; escudo padrão neutro
│   ├── plugins/              Plugin que aponta o CMake do SDK (variável ANDROID_CMAKE_DIR),
│   │                         plugin que impede o reenvio automático de escritas no Android
│   │                         e plugin que assina a release com a chave própria
│   ├── scripts/              contrato.mjs gera os tipos de backend/openapi.yaml (--conferir falha se
│   │                         divergirem); criar-chave.mjs e release.mjs, a chave e a release do app
│   ├── e2e/                  Fluxos de ponta a ponta do Maestro e o roteiro que os executa
│   └── src/                  app/ (rotas; (acesso)/ fora da sessão; solicitacao/, cobranca/, entrada/,
│                             recorrencia/, suspensao/, saida/, estornos, gasto/, evento/, documento/,
│                             comunicado/, usuario/ sobre abas; eventos, documentos, feed, despublicados,
│                             perfil, relatorios, usuarios, convites, aparelhos, cargos, setores,
│                             permissoes, motivos, categorias-financeiras, categorias-de-evento,
│                             categorias-de-documento, chaves-pix e marca), api/ (cliente gerado), acesso/,
│                             administracao/, aparelhos/, permissoes/, catalogos/, aprovacoes/, financeiro/,
│                             eventos/, documentos/, comunicados/, painel/, perfil/, relatorios/, inicio/,
│                             arquivos/, envio/, links/, formatos/, config/, sessao/, seguranca/, marca/,
│                             notificacoes/, rede/, ui/, versao/, textos.ts
└── docs/sdd/                 Esta documentação
```

Dentro de um módulo (criados quando a primeira feature precisar):

```text
<modulo>/
├── public.py        API pública em processo: o único arquivo que outros módulos importam
├── models.py        Modelos; nos módulos core, os aggregates com os métodos de negócio
├── domain/          Funções de decisão e value objects, sem framework (só nos módulos com regra)
├── services.py      Casos de uso: transação, permissão, aggregate, auditoria
├── http/            Serializers, views e urls; sem regra de negócio
├── handlers.py      Tratadores de eventos de integração de módulos abaixo
├── tasks.py         Tarefas do Celery; só chamam um serviço
├── migrations/      Migrações do Django
└── tests/           Testes do módulo
```

Convenções: chaves primárias UUID v7; rotas sob `/api/v1/`, com recursos e campos em português; erros no envelope
`{"error": {"code", "message", "details"}}`; migrações nomeadas com `--name` descritivo; nenhuma injeção de
dependência (as fronteiras trocam por configuração do Django).

## 3. Stack

| Preocupação | Ferramenta |
| --- | --- |
| Backend | Python 3.14, Django 6.1, DRF 3.18, uv (lockfile versionado), gunicorn, WhiteNoise |
| Banco, fila | PostgreSQL 18; Celery 5.7 e Redis 8 |
| Contrato | drf-spectacular; versionado em `backend/openapi.yaml` (OpenAPI 3.1), conferido no `verify` (`contrato-check`) e contra as respostas dos testes; em `/api/v1/schema/` e `/api/v1/docs/`, só para admin, sem CDN |
| Senhas e sessão | Argon2; sessão do Django no banco, com CSRF, para o site; token opaco da sessão do aplicativo, guardado como hash, no cabeçalho `Authorization: Bearer`, para o app (ADR-023) |
| Google | `google-auth`, atrás da port `VerificadorGoogle` (fake nos testes) |
| PDF | ReportLab 5.1.2 (com Pillow 13), geração direta, sem pacote do sistema na imagem (ADR-019) |
| E-mail | SMTP por `EMAIL_URL`; sem ela, sai no log; em desenvolvimento, Mailpit |
| Qualidade do backend | Ruff (com regras `S`), mypy estrito, pytest, pytest-django, pytest-cov, import-linter, pip-audit |
| Site | React 19, React Router 8, Vite 8, TypeScript 7, Vitest, Testing Library, oxlint, Caddy 2 |
| Aplicativo | Expo SDK 58 (React Native 0.88.2, React 19.3.0), TypeScript 6.0.3, Expo Router, TanStack Query (cache só em memória), tipos gerados do contrato com `openapi-typescript` e chamadas tipadas com `openapi-fetch`, armazenamento seguro do Expo, notificações do sistema e push pelo token nativo do FCM com `expo-notifications` (arquivo do Firebase fora do repositório, por `GOOGLE_SERVICES_JSON`), login do Google com `@react-native-google-signin/google-signin` (versão gratuita), arquivos e mídia de comprovantes com `expo-file-system`, `expo-image-picker`, `expo-document-picker`, `expo-image-manipulator` e `expo-clipboard` (só escrita sensível), confirmação forte do aparelho com `expo-local-authentication` e bloqueio de captura de tela com `expo-screen-capture` (ADR-027), Jest e Testing Library de React Native, oxlint; Maestro no emulador Android (A10). Documentação da versão fixada: <https://docs.expo.dev/versions/v58.0.0/> e <https://reactnative.dev/docs/0.88/>; trocar o SDK é decisão do dono |
| Push | FCM HTTP v1 pelo `google-auth`, atrás da port `ProvedorDePush` (fake nos testes) |
| CI | GitHub Actions, com workflows por pasta: um em `backend/`, um em `frontend/` e três em `mobile/` (verificação, build do Android e ponta a ponta); o de `backend/` também confere os arquivos de `infra/`. O `deploy` começa quando uma tag `vX.Y.Z` é criada num commit da `main`, repete as verificações da API e do site, pede duas aprovações (guardar as imagens e publicar) e publica pelo resumo (`sha256`); push, PR e merge não publicam. O disparo manual só volta a uma versão que já esteve no servidor |

Comandos do dia a dia:

| Para | Comando |
| --- | --- |
| Subir tudo | `docker compose up --build` (na raiz) |
| Subir só banco e Redis, para os testes | `docker compose up -d db redis` |
| Verificação completa do backend | `uv run poe verify` (em `backend/`) |
| Verificação completa do site | `npm run verify` (em `frontend/`) |
| Verificação completa do aplicativo | `npm run verify` (em `mobile/`) |
| Regerar os tipos do aplicativo depois de mudar o contrato | `npm run contrato` (em `mobile/`) |
| Montar e conferir a release do aplicativo | `node scripts/release.mjs --configuracao <arquivo fora do repositório>` (em `mobile/`; a chave se cria uma vez, ver o README) |

## 4. Decisões

Cada decisão registra o que foi escolhido e o que foi descartado. O próximo número é sempre o maior existente + 1.
Só o dono do projeto muda um status para aceito ou resolvido.

| ID | Decisão | Escolhido | Descartado | Status |
| --- | --- | --- | --- | --- |
| ADR-001 | Estilo arquitetural | Monólito modular; DDD tático em `aprovacoes`, `financeiro` e `eventos`; camadas nos demais; fronteira verificada no CI; gatilhos de revisão: dashboard lento (read model só da consulta afetada), segundo cliente real (tenant) | Camadas e ports nas fronteiras, sem DDD; hexagonal completa ou Clean Architecture | Aceita |
| ADR-002 | Repositório e legado | Reaproveitar o repositório; o protótipo antigo fica fora do git, só como consulta, e é removido até o M12 | Repositório novo | Aceita |
| ADR-003 | Integração entre contextos | Para cima, chamada direta à API pública; para baixo, evento de integração em processo, síncrono e na mesma transação; auditoria por chamada direta; adendo: portas de consulta com padrão seguro para módulo de baixo perguntar ao de cima | Só chamadas diretas, aceitando ciclos; eventos assíncronos com outbox | Aceita |
| ADR-004 | Backend | Django 6.1 + DRF 3.18 + PostgreSQL 18 + Python 3.14; views e serializers só validam e formatam; sem `ModelViewSet` nem `ModelSerializer` que gravem direto | FastAPI com Pydantic | Aceita |
| ADR-005 | Site | React 19 + Vite + TypeScript como SPA, atrás do Caddy que repassa `/api`; sem regra de negócio | Next.js | Aceita |
| ADR-006 | Filas e agendamento | Celery com Redis, um worker com agendador embutido, sem backend de resultados, Redis sem persistência; tarefa idempotente que só chama um serviço | Fila no próprio PostgreSQL | Aceita |
| ADR-007 | Repositório, CI e imagens | Um repositório; duas imagens (`club-manager-api`, `club-manager-web`), as mesmas em desenvolvimento e produção; um workflow por pasta; configuração só por variável de ambiente | Dois repositórios; um workflow único que roda tudo sempre | Aceita |
| ADR-008 | Sessão e autenticação | Sessão do Django no banco, cookie `HttpOnly`/`Secure`/`SameSite=Lax` e CSRF, mesma origem; 7 dias sem uso; Google pelo token de identidade validado na API; app futuro com token opaco guardado no servidor | JWT de acesso com token de renovação; biblioteca completa de autenticação social por redirecionamento | Aceita |
| ADR-009 | Permissões | Catálogo de códigos `<recurso>.<acao>` declarados pelos módulos; concessão por cargo, setor ou usuário; permissão efetiva é a união; acesso total não inclui auto-aprovação | Escopo por setor do item | Aceita |
| ADR-010 | Motor de aprovações | Um aprovador por versão; o que exige duas decisões são duas solicitações ligadas; versões e decisões imutáveis, também no banco; tipos se registram no motor | Aprovação por vários setores na mesma solicitação | Aceita |
| ADR-011 | Auditoria | Registro só de inserção, na mesma transação, com gatilho no banco que recusa `UPDATE` e `DELETE`; guarda só IDs | — | Aceita |
| ADR-012 | Primeiro admin | Comando `criar_admin` que lê a senha sem ecoar e não a aceita por argumento; nenhuma senha padrão | Senha ou usuário padrão | Aceita |
| ADR-013 | Estornos e cancelamentos | Lançamento novo ligado ao original; estado final imutável | Edição do registro | Aceita |
| ADR-014 | Armazenamento de anexos | Abstração `STORAGES` do Django (`FileSystemStorage` em `MEDIA_ROOT` com volume `media-data`, download só por rota autenticada da API com `nosniff` e `no-store`; `InMemoryStorage` nos testes) | Armazenamento externo em objeto na etapa 1; `bytea` no banco | Aceita |
| ADR-015 | Provedor de e-mail | SMTP genérico por configuração; escolha do provedor na produção | — | Não bloqueia (M12) |
| ADR-016 | CI/CD, deploy e dimensionamento | CI no plano gratuito do GitHub Actions; deploy, HTTPS, backup e rollback na instância única | — | Pendente (M12) |
| ADR-017 | Aplicativo mobile | Fora da etapa 1; comparar tecnologias na fase própria | — | Substituída pela ADR-022 |
| ADR-018 | Multi-cliente | Fora da etapa 1; nenhuma identidade de clube fixa no código | Coluna de cliente agora | Adiada |
| ADR-019 | Biblioteca de PDF | ReportLab, geração direta, sem pacote do sistema na imagem; texto de pessoa nunca como marcação | fpdf2, WeasyPrint, gerador próprio, Chromium, wkhtmltopdf | Aceita |
| ADR-020 | Arquivos derivados | O arquivo de relatório expira em 7 dias e o pedido fica registrado; anexos originais e registros do negócio nunca expiram | Guardar para sempre; entregar sem guardar | Aceita |
| ADR-021 | Ativos raster e Design System nativo da marca | Ativos exclusivamente PNG e WebP validados com magic bytes e Pillow; tokens CSS nativos derivados em três temas (WCAG AA) e componentes internos em `src/ui/` | Upload de SVG; Tailwind CSS e biblioteca externa de ícones | Aceita |
| ADR-022 | Tecnologia do aplicativo | React Native com Expo, TypeScript, Expo Router, builds de desenvolvimento; Android primeiro, iPhone quando o dono decidir; login do Google com biblioteca gratuita que devolva o ID token | Flutter; Kotlin Multiplatform; nativo; PWA; Capacitor | Aceita |
| ADR-023 | Token do aplicativo | Token opaco aleatório guardado como hash, uma sessão do aplicativo por instalação, `Authorization: Bearer`; rotas abertas próprias do app em `acesso/app/`, sem CSRF porque nunca abrem sessão por cookie; encerramento ao sair, sair de todos, redefinir a senha, desativar e pelo admin; o `aud` do Google continua o client id web | `authtoken` do DRF; JWT; cookie no app; CSRF condicional à ausência de cookie | Aceita |
| ADR-024 | Canais de notificação e push | Push pelo FCM HTTP v1 direto, atrás da port `ProvedorDePush`; aparelho ligado à sessão do aplicativo, token de push único entre os ativos e esvaziado ao desativar; o envio confere a sessão; texto do push sem valor nem nome de terceiro; sem configuração, o push é dispensado | Expo Push Service; tabela única de envios migrando o e-mail | Aceita |
| ADR-025 | Pasta do aplicativo, CI e contrato | `mobile/` com CI próprio por filtro de caminho; esquema OpenAPI versionado e verificado no backend e no aplicativo; cache só em memória, limpo ao sair e em 401; anexos no cache privado do app; release só com HTTPS | Esquema lido da rota de admin; cliente escrito à mão no app; cache persistido no aparelho | Aceita |
| ADR-026 | Ações gerais do usuário por módulo | Cada módulo com área no app expõe `GET <modulo>/acoes/`, com os códigos do que quem pergunta pode ver ou iniciar ali, calculados com as mesmas conferências das rotas; lista vazia a quem não pode, nunca `403`; o app mostra áreas e botões só por essa rota e pelo `acoes` dos itens | O app ler as permissões e repetir as condições do site; mostrar tudo e deixar a API recusar; um campo no usuário da sessão; uma rota única em `relatorios` | Aceita |
| ADR-027 | Confirmação forte do aparelho e bloqueio de captura | No app, as ações sensíveis do admin e da marca pedem a biometria ou a credencial de tela do aparelho antes do pedido, com janela curta só em memória; sem bloqueio de tela, a ação é recusada. É um controle local: a API continua conferindo a permissão e não sabe se houve confirmação. A captura de tela é bloqueada só onde há link, token ou senha | Reautenticação por senha no servidor; manter só o diálogo; bloquear também as telas financeiras ou o app inteiro | Aceita |
| ADR-028 | Ponta a ponta do aplicativo | Maestro num emulador Android contra a API do compose, em workflow próprio, só em `push` na `dev` e por disparo manual (adendo 1: o build passou da meta de 15 minutos); dados de uma semente atrás de flag; nenhum segredo de produção | Rodar em todo pull request; Maestro só local; Detox ou Appium | Aceita |
| ADR-029 | Distribuição, assinatura e release do aplicativo | Release montada na máquina do dono por um comando, com a chave e a configuração fora do repositório e a senha pedida na hora; só `https://`; sem a chave, sai sem assinatura; a primeira versão distribuída é a `1.0.0`, com código 1; canal: o próprio site, para quem entrou (ADR-035) | Google Play agora, que tem custo; Firebase App Distribution, que pede um convite e uma conta para cada diretor; APK enviado direto; credenciais no EAS ou nos segredos do GitHub | Canal aceito pelo dono em 2026-12-27; o resto segue proposto |
| ADR-032 | Limite de senhas erradas no login | Cinco erros em 15 minutos bloqueiam a conta só no lugar de onde vieram (o endereço, ou o prefixo de 64 bits no IPv6); somando todos os lugares, a conta para em 50. Redefinir a senha recomeça a contagem | Só por conta, como era: qualquer um deixava o admin sem entrar; só por endereço: sem teto para quem tenta de muitos; pedir um teste de humano | Proposta; aguarda o aceite do dono |
| ADR-030 | Chave de idempotência nas criações | Chave gerada pelo cliente (`Idempotency-Key`), gravada no banco na mesma transação da criação, por pessoa, com o resumo do conteúdo e a resposta de sucesso; vale 48 horas e é apagada de hora em hora; opcional na API, e o site e o app a mandam sempre | Chave no Redis; recusar criações iguais num intervalo curto; só o texto de erro pedindo para conferir a lista | Aceita |
| ADR-031 | Acerto de contas de quem foi desativado | Quem tem `saidas.liquidar`, ou o admin, presta contas e devolve a sobra pelo solicitante desativado; a auditoria guarda em nome de quem, e quem prestou não confere nem liquida. O complemento segue só do solicitante | Reativar a pessoa só para fechar a conta; o admin liquidar sem prestação; passar a saída para outro solicitante | Proposta; aguarda o aceite do dono |
| ADR-034 | E-mail com a marca do clube | HTML de tabelas com estilo na própria tag, montado por um template do Django no `kernel`, sempre com o texto puro junto; escudo embutido na mensagem, reduzido a 128 px em PNG sobre placa clara; marca lida por uma porta; valor e vencimento gravados à parte na notificação; falha de envio só com o tipo do erro | Escudo por endereço público: só o que está em uso é entregue, então trocar a marca quebraria os e-mails antigos, e abrir o e-mail avisaria o servidor; sem imagem; `notificacoes` importar `marca`, que está acima dela; achar o valor no texto por expressão regular; biblioteca de e-mail | Proposta; aguarda o aceite do dono |
| ADR-035 | Guarda, conferência e entrega do APK | O servidor confere a assinatura v2 (e a v3, se houver) do arquivo inteiro contra a impressão digital da chave, que vem do ambiente, e só depois lê o manifesto e o endereço embutido; código próprio, com a biblioteca padrão e `cryptography`, já instalada pelo `google-auth`; arquivo num volume próprio, fora da cópia diária; a API confere a sessão e responde com `X-Accel-Redirect`, e o Caddy entrega | `apksigner`, que pede Java na imagem; pacote de terceiros que lê o arquivo antes de confiar nele; só comparar o certificado, que qualquer um copia para outro APK; número e link digitados, em que a conta do admin tomada levaria a outro aplicativo; entregar pela API, em que oito downloads lentos parariam o sistema; guardar em `media`, com 28 cópias de cada versão no S3 | Proposta; aguarda o aceite do dono |
| ADR-036 | Relatório na tela | Leitura síncrona, pela própria API, com o mesmo `Documento` tipado que gera o PDF e o CSV, montado de novo a cada parte; período de até 12 meses e 100 linhas por tabela em cada resposta; sem pedido, fila, arquivo nem auditoria | Reaproveitar o pedido em segundo plano e ler o arquivo pronto, que faz a pessoa esperar e enche a lista de pedidos; uma conta própria para a tela, que um dia daria outro número; guardar o documento montado, que envelhece e pede limpeza; mostrar o PDF dentro da página, ilegível no celular; os 60 meses do arquivo, que prenderiam um dos dois processos da API | Aceita pelo dono em 2026-12-31, com o plano da `v1.5.0` |

## 5. Estratégia de testes

| Camada | Como | Onde |
| --- | --- | --- |
| Funções de decisão e value objects | Unitários, sem banco e sem framework; tabela de transições testada inteira | `<modulo>/tests/` |
| Casos de uso e aggregates | Integração com o PostgreSQL real (sem SQLite); toda invariante tocada tem teste | `<modulo>/tests/` |
| Rotas | `APIClient` do DRF; ordem de conferência verificada (leitura, entrada, existência, quem pode, situação); acesso negado a anexo | `<modulo>/tests/` |
| Corridas | Duas transações reais no PostgreSQL, uma à espera da trava da outra; o teste confere quem vale, a auditoria e os avisos | `<modulo>/tests/`, por exemplo `test_estilos_concorrencia.py` e `test_corridas_da_troca_de_email.py` |
| Arquitetura | Fronteiras de módulo, `domain` sem framework, `public.py` obrigatório, migrações pendentes | `backend/tests/`, `poe imports`, `poe migrations-check` |
| Tarefas agendadas | Cada tarefa roda duas vezes e não duplica efeito; nos testes, rodam na hora, sem worker | `<modulo>/tests/` |
| Site | Vitest e Testing Library, com a API simulada; nenhum teste de regra de negócio | `frontend/src/**/*.test.tsx` |
| Aplicativo | Jest com o preset do Expo e Testing Library de React Native; fronteiras falsas só no armazenamento seguro, no Google, na rede, nas notificações do sistema, nos arquivos/mídia, na área de transferência e na API; nenhum teste de regra de negócio | `mobile/src/**/*.test.ts(x)` |
| Aplicativo, ponta a ponta | Maestro num emulador Android 17 contra a API do compose: entrar e sair, aprovar uma solicitação, pagar uma cobrança em mão, ação sensível do admin (sem bloqueio, cancelada e com PIN) e abrir uma notificação. Os dados vêm de uma semente atrás de flag, num banco sem usuários; cada fluxo repete no máximo uma vez | `mobile/e2e/`, `backend/scripts/semente_e2e.py`, `mobile-e2e.yml` na `dev` e por disparo manual (RNF-19, ADR-028) |
| Fluxos críticos | Aprovação, validação, permissões e recorrência com teste de ponta a ponta (RNF-14), a consolidar no M12 | CI |
| Sistema no ar | Subir os contêineres e percorrer o fluxo antes de fechar um marco; o CI não faz isso | Manual, com evidência |

Regras: banco real nos testes de integração; fakes só em fronteiras reais (e-mail, armazenamento, Google); sem
rede real em testes unitários; hash de senha de custo mínimo nos testes. Cobertura mínima de 80%, com ramos,
no backend, no site e no aplicativo.

Verificação completa, a mesma na máquina e no CI:

- backend: formato, lint, tipos, fronteiras de módulo, migrações pendentes, contrato e testes com cobertura;
  no CI, também `uv run poe audit`, que ignora só o aviso aceito da Pillow (D-69);
- site: lint, tipos, testes com cobertura, build e `npm audit --audit-level=high`.
- aplicativo: lint, tipos, conferência dos tipos do contrato e testes com cobertura; no CI, também a
  compatibilidade com o SDK do Expo, conferida contra a tabela do `expo` instalado (`EXPO_OFFLINE=1`), para o
  CI não quebrar a cada patch que a Expo publica (os patches entram num checkpoint planejado), e
  `npm audit --audit-level=critical`, com as falhas altas revistas no início de cada marco (D-67).

Os conjuntos não rodam ao mesmo tempo na mesma máquina: os testes do site ficam instáveis. No Windows, os
comandos do site rodam num terminal aberto em `C:\…` com a letra maiúscula, e o banco e o Redis de desenvolvimento
são acessados por `127.0.0.1`, porque `localhost` tenta IPv6 primeiro.

## 6. Riscos técnicos

| # | Risco | Status |
| --- | --- | --- |
| 1 | API, banco, fila e worker não cabem com folga na instância única | Pendente de análise; medir no M1 e no M12 |
| 2 | As regras do free tier da AWS para a conta do dono diferem do que se supõe | Pendente de análise |
| 3 | O Pix copia e cola gerado sem integração bancária não é aceito por algum aplicativo de banco | Parcialmente mitigado: BR Code EMV + CRC16 validados em testes e nos contêineres; teste em aplicativos reais pendente do dono |
| 4 | Um tratador de evento em processo com erro desfaz a operação de quem publicou | Mitigado: tratadores curtos e testados |
| 5 | A tarefa de geração de cobranças roda duas vezes e duplica cobranças | Mitigado: unicidade por recorrência, devedor e competência |
| 6 | Geração de PDF pesa na instância pequena | Mitigado (M10): ReportLab (ADR-019); medido nos contêineres com ~800 lançamentos num mês: extrato de 20 páginas em até 1,1 s e o worker até ~41 MiB acima do repouso (limites: 10 s e 150 MB) |
| 7 | E-mails caem em spam ou o provedor gratuito limita o envio | Pendente |
| 8 | "Nada é apagado" entra em conflito com direitos do titular na LGPD | Pendente; ver [04-seguranca](04-seguranca.md) |
| 9 | O escopo do M6 cresceu com inadimplência, renegociação, suspensão e Pix | Mitigado: o M6 é dividido em seis features |
| 10 | Em desenvolvimento, os links dos e-mails saem quebrados no log | Mitigado: Mailpit no compose de desenvolvimento |
| 11 | Cancelar um evento ao mesmo tempo em que alguém decide a solicitação dele, ou decide ou cancela o orçamento dele, dá impasse de bloqueio no PostgreSQL | Aceito (M8; estendido ao orçamento no A10): o banco desfaz uma das duas, o estado final continua coerente (teste com duas transações na solicitação do evento), nenhum dinheiro sai e quem perdeu recebe `INTERNAL_ERROR` e tenta de novo; vazão de poucos eventos por mês |
| 12 | O recurso do orçamento pode ser enviado antes de o evento ser publicado (ordem livre entre as aprovações) | Aceito (M8): se o evento for recusado ou cancelado, a saída segue a prestação de contas, e quem liquida é avisado |
| 13 | A biblioteca gratuita de login do Google do app usa o SDK legado do Google no Android, marcado como obsoleto | Aceito (A2): gatilho de troca na ADR-022; alternativa, um módulo próprio sobre o Credential Manager |
| 14 | O build nativo do app no Windows esbarra no limite de 260 caracteres de caminho do ninja do CMake padrão | Mitigado (A2): o plugin do app aponta um CMake mais novo do SDK pela variável `ANDROID_CMAKE_DIR` (passo a passo no README) |
| 15 | O cliente HTTP do Android e o navegador (visto no Chrome) reenviam sozinhos uma escrita quando a conexão cai antes da resposta, e ela é gravada mais de uma vez | Mitigado no Android (A10): plugin do app que marca toda escrita como de uso único, conferido no emulador. Depende do OkHttp 4.9.2 do React Native 0.88: rever o plugin a cada troca do SDK. O envio de arquivo próprio do `expo-file-system` (`FileSystemUploadTask`) não passa pela fábrica do plugin: enviar só pelo cliente da API, como hoje. O iOS não foi conferido. No site, a página não tem como impedir o reenvio: a chave de envio (ADR-030) vai já no primeiro pedido, e a API devolve o registro já criado em vez de criar outro. Nas rotas sem chave, a situação do registro ou o nome único recusa a segunda vez, ou repetir deixa o mesmo estado |

## 7. Débitos e melhorias futuras

Débito é desvio que já existe no código; melhoria é evolução deixada fora do escopo atual, com o gatilho para
retomar. Uma decisão em aberto que bloqueia trabalho fica na tabela da seção 4, não aqui.

| ID | Item | Tipo | Por que ficou fora | Gatilho para retomar | Status |
| --- | --- | --- | --- | --- | --- |
| D-01 | Contrato e documentação da API abertos e dependentes de CDN | Débito | Não havia autenticação no M1 | — | Resolvido no M2: rotas só para admin e arquivos da página servidos pela imagem |
| D-02 | Login com o Google exercitado só com fake | Débito | Depende do ID de cliente do dono | Configurar o Google Cloud antes da produção | Resolvido no app: a entrada com o Google de verdade passou no app `1.2.0` de release, no celular, em 2026-12-29. O botão do site com a conta real não fez parte desse teste |
| D-03 | DAST não executado | Débito | Sem ferramenta escolhida | Avaliar no M12, guiado pelo contrato | Aberto |
| D-04 | Aplicativo mobile, com push e caixa de entrada | Melhoria | Só depois de o site estar completo | Decisão do dono: o aplicativo começa antes da produção (M12) | Em andamento: marcos A1 a A11 em [03-tasks](03-tasks.md) |
| D-05 | Torcedor e jogador, com cadastro aberto | Melhoria | A etapa 1 é só para diretores | Novo enunciado de fase | Futuro |
| D-06 | Gestão do time como um todo | Melhoria | Além da governança financeira e institucional | Novo enunciado de fase | Futuro |
| D-07 | Multi-cliente: deploy por cliente ou SaaS | Melhoria | Só se decide ao escalar | Segundo cliente real | Futuro |
| D-08 | Recebimento automático por plataforma de pagamento | Melhoria | Valores escriturais; só o ponto de extensão | Decisão do dono de integrar | Futuro |
| D-09 | Importação de CSV | Melhoria | Não prevista | Pedido do dono | Futuro |
| D-10 | Aprovação da mesma solicitação por dois ou mais setores | Melhoria | Um aprovador por solicitação; casos com duas decisões são solicitações ligadas | Primeiro caso real que não caiba em solicitações ligadas | Futuro |
| D-11 | Votação de diretores para decidir questionamentos ou dívidas | Melhoria | Decide quem tem a permissão | Pedido do dono | Futuro |
| D-12 | Confirmação, no sistema, de quem recebeu dinheiro em mão | Melhoria | O validador consulta por fora | Disputa sobre um recebimento em mão | Futuro |
| D-13 | Confirmação do admin antes de uma indicação de aprovador valer | Melhoria | Basta histórico e aviso ao admin | Abuso da indicação | Futuro |
| D-14 | Pagamento parcial de uma cobrança; juros e multa em cobrança atrasada | Melhoria | Não pedidos; a renegociação em parcelas cobre o caso | Pedido do dono no M6 | Futuro |
| D-15 | Envio do recurso em mais de uma transferência; bloquear novos pedidos de quem tem prestação atrasada; reembolso sem pedido prévio | Melhoria | Não pedidos | Pedido do dono no M7 | Futuro |
| D-16 | Pastas em árvore e acesso restrito por cargo nos documentos; resposta encadeada a comentário, menção e aviso a quem já comentou; reação a comentário; comunicado para parte dos diretores | Melhoria | Comentários e reações entraram no M9; o resto não foi pedido | Pedido do dono | Futuro |
| D-17 | Evento recorrente; lista de presença; lembrete a quem confirmou; aprovação diferente por categoria | Melhoria | Fora do mínimo escolhido | Pedido do dono no M8 | Futuro |
| D-18 | Notificações em tempo real; preferência por tipo; resumo diário por e-mail | Melhoria | Escolhidas a consulta a cada minuto e uma chave só | Pedido do dono | Futuro |
| D-19 | Prazos de lembrete configuráveis; trocar o aprovador indicado depois do envio; avisar o admin quando o indicado é desativado | Melhoria | Prazos fixos e o aviso dos 7 dias ao admin bastam | Pedido do dono | Futuro |
| D-20 | Teste do M6 que falha às vezes: o apoio `novo_diretor` gera um sufixo aleatório, e o validador de senha pode achar a senha de teste parecida com o nome | Débito | Achado no M8; fora do escopo do marco | Próxima mudança em `financeiro/tests` | Consolidado no D-50, que descreve a mesma causa |
| D-21 | O cabeçalho do admin fica mais largo que a tela a 375 px e a página rola na horizontal (o `innerWidth` medido foi 470); o menu de comunicação e o link "Meu perfil" do M9 o agravam | Débito | Achado na auditoria do M9; anterior ao marco | M11 (Design System e responsividade da `Moldura`) | Resolvido no M11: a 375 px a página não rola na horizontal e o menu fica numa gaveta lateral |
| D-22 | Testes do site que estouram os 5 s com a máquina ocupada: `saidas.test.tsx` ("executa envio, prestação, devolução, complemento, liquidação e estorno") e `App.test.tsx` ("entra com a credencial devolvida pelo Google"); passam sozinhos | Débito | Achado no PR do perfil (M9); fora do escopo do marco | Próxima mudança em `frontend/src/saidas.test.tsx` | Consolidado no D-57: o caso do Google foi corrigido (PR #86), e resta o de `saidas.test.tsx` |
| D-23 | A visão do caixa (RF-127) somava só as entradas sem devedor e deixava de fora as cobranças pagas | Débito | Achado no M10: o código diverge do glossário ("uma cobrança paga é uma entrada") e do CA-32 do M7, cujo teste só usava entrada sem devedor | M10, feature `relatorios/dashboard-e-lancamentos` | Resolvido no M10: a visão do caixa usa o cálculo único do realizado e conta as cobranças pagas |
| D-24 | O log JSON do kernel (`JsonFormatter`) grava só a mensagem e descarta os campos de `extra`: os IDs dos erros das rotinas e as medidas da geração de relatório (`duracao_ms`, `linhas`, `memoria_max_kb`) não chegam ao log | Débito | Achado no M10, ao medir a memória nos contêineres; a correção muda o log do projeto inteiro | Decisão do dono: incluir os campos de `extra` no JSON, só com IDs e medidas | Resolvido em 2026-12-25: incluídos os IDs e as medidas de uma lista fechada; outro campo é ignorado |
| D-25 | A consulta `historico_da_marca` retorna todos os snapshots sem paginação e faz uma consulta por ativo vinculado (N+1) | Débito | Achado na revisão do M11; o histórico da marca cresce devagar na etapa 1 | Quando o histórico da marca crescer ou na próxima alteração do módulo `marca` | Resolvido em 2026-12-28: o site e o app pedem 20 por vez, com "Carregar mais", e o número de consultas não cresce com as páginas. Sem `antes` nem `limite`, a rota ainda responde a lista inteira, que o app anterior à 1.2.0 lê; isso sai quando ninguém mais o usar |
| D-26 | O 401 das requisições com token sai sem o cabeçalho `WWW-Authenticate`, como o da sessão do site | Débito | O tratador de erros do `kernel` monta só o envelope; incluir o cabeçalho mudaria todas as rotas | Um cliente que dependa do cabeçalho, ou a próxima mudança no tratador comum de erros | Resolvido em 2026-12-25: o tratador comum repassa `WWW-Authenticate` e `Retry-After` |
| D-27 | O teste de contrato só confere as respostas que a suíte exercita, e os erros de cada rota são declarados por regra geral, podendo listar códigos que a rota nunca dá | Débito | A conferência valida as respostas dos testes de API contra o esquema, sem gerar casos novos | Um erro de tipo no app que o contrato não previu, ou uma rota nova sem teste de resposta | Aberto |
| D-28 | Anonimização a pedido do modelo, da plataforma e do ID de instalação das sessões do aplicativo | Débito | Anonimizar a conta troca o modelo e o ID de instalação de todas as sessões dela (RF-180); a plataforma fica, porque não identifica ninguém | — | Resolvido |
| D-29 | O `npm audit` do app aponta 40 vulnerabilidades em 2026-12-23, nenhuma crítica: 21 moderadas (19 em ferramentas de teste e de build, mais `css-what` e `react-native-svg`) e 19 altas: 12 na cadeia `plist`, `simple-plist`, `xcode` e `@expo/config-plugins` (leitura de arquivo `plist` no prebuild), 5 na cadeia `parse5`, `jsdom` e `jest-environment-jsdom` (teste) e 2 em dependências do `react-native-svg` (`domutils` e `css-select`) | Débito | O SDK do Expo fixa essas versões; corrigir à força ou com `overrides` quebraria o preset de testes e a geração do projeto nativo. As cadeias `plist` e `parse5` não vão no aplicativo; o `react-native-svg` vai, mas o app não importa o trecho vulnerável (`react-native-svg/css`) | Uma correção publicada pelo SDK do Expo, a troca do SDK, ou a distribuição do app (A11) | Aberto; revisto no A10: altas e moderadas aceitas pelo dono (`04-seguranca.md`). Em 2026-12-24, 28 avisos, nenhum crítico: 22 moderados e 6 altos, sem os da cadeia `plist`; os altos são da cadeia `parse5` e do `react-native-svg` |
| D-30 | Nenhum passo do CI compila o app nativo: um defeito de build (dependência nativa nova, caminho longo, CMake) só aparece na máquina de quem constrói; o build sem o arquivo do Firebase também só é conferido pelos testes | Débito | O build do Android no CI gasta minutos e exige o SDK; o CI do app roda lint, tipos, contrato, testes e auditoria | O A10 (decisão do dono no A3: o build nativo fica fora do CI até lá, e a evidência do A3 é o build de desenvolvimento local) | Resolvido no A10: o workflow `mobile-build.yml` compila o Android de desenvolvimento, sem segredo; 17 min 22 s com cache quente, acima dos 15 min da ADR-028, por isso o ponta a ponta do app nasce só na `dev` e por disparo manual (aceito pelo dono em 2026-12-26) |
| D-31 | As rotas tipadas do Expo Router não estão ligadas: um `href` com rota inexistente só falha em execução | Melhoria | Os tipos das rotas são gerados pelo servidor de desenvolvimento, que não roda no CI | O A10 (build no CI, onde o servidor de desenvolvimento pode gerar os tipos), ou um `href` inválido chegar à `dev`. O gatilho anterior disparou no A3 (terceira aba e a rota da notificação aberta); hoje o `caminho.test.js` confere os destinos da caixa | Resolvido no A10: `typedRoutes` ligado e conferido no `verify` e no CI (aceito pelo dono em 2026-12-26) |
| D-32 | Com dois ou mais avisos na bandeja, o Android os agrupa, e o toque no resumo do grupo abre o app sem dados: vai ao Início, e não à caixa | Melhoria | O resumo é do sistema e não leva dado de nenhum aviso; o app não distingue essa abertura da abertura pelo ícone; as telas de item do A5 não mudam isso | Queixa de quem usa, ou a troca do SDK do Expo | Aberto |
| D-33 | A notificação aberta pelo push usa `unstable_settings` do Expo Router, uma opção marcada como instável, para "Voltar" levar sempre à caixa | Débito | É a forma que a documentação do SDK 58 dá para a âncora da pilha; o `initialRouteName` está obsoleto | A troca do SDK do Expo, ou o teste de navegação da notificação aberta falhar | Aberto |
| D-34 | O acesso pelo app não foi conferido no aparelho em quatro pontos: o gesto de colar e o texto colado com quebras de linha; a fonte do sistema no maior tamanho em "Verifique seu e-mail", "Verificação", "Nova senha" e no telefone em "Mais"; a lista de aparelhos do site depois do cadastro pelo Google (só pelo banco); o esquema `clubmanager://` em build de release | Débito | O roteiro no emulador digitou os links pelo `adb`, e a área de transferência da máquina não estava acessível à sessão que o executou | O A11, na versão de release. Passou do A10 por decisão do dono em 2026-12-26 | Aberto. No celular (Android 14), em 2026-12-26, o esquema `clubmanager://` abriu as telas do app no build de desenvolvimento, e um link antigo não reabriu depois de o sistema encerrar o app. Faltam nele o colar, a fonte no maior tamanho, a lista de aparelhos do site depois do cadastro pelo Google e o esquema na release. No app `1.2.0` de release, no celular (Android 14), em 2026-12-29, pelo roteiro de 14 pontos, passaram os links do clube, com o app aberto e encerrado, e o cadastro e "Mais" com a letra no maior tamanho. Faltam o colar, a lista de aparelhos do site depois do cadastro pelo Google e o esquema `clubmanager://` na release |
| D-35 | Com a fonte do sistema mudada enquanto o app está aberto, o fim do cadastro fica fora da rolagem e o "Voltar" não é alcançado até reabrir o app | Débito | Achado no roteiro do emulador; com o app reaberto, tudo cabe. Causa vista no A10: mudar a fonte recria a tela, porque o manifesto do Android não lista `fontScale` em `configChanges`; o app volta para "Entrar", o formulário se perde e o fim do cadastro segue cortado, mesmo sem teclado, até reabrir o app | A11 | Resolvido em 2026-12-26: mudar a letra não recria mais a tela, o texto fica, e as medidas mudam na hora; provado no emulador |
| D-36 | O histórico financeiro do site mostra o código cru da auditoria em vários casos: o mapa de rótulos (`frontend/src/mensagens.ts`) tem chaves que a API não grava (por exemplo `PAGAMENTO_VALIDADO`, em vez de `COBRANCA_PAGAMENTO_VALIDADO`) e não tem nove códigos que a cobrança grava (`COBRANCA_QUESTIONADA`, `COBRANCA_DEVEDOR_CONVOCADO` e outros) nem três da saída (`COTACAO_ENVIADA`, `ORCAMENTO_DE_EVENTO_CANCELADO`, `PRESTACAO_ATRASADA_NOTIFICADA`). O app tem catálogo próprio com os códigos reais | Débito | Achado ao especificar o app; o site estava fora do escopo do A5 | O A6 (a saída no app mostra o mesmo histórico), ou queixa de quem usa o site | Resolvido: o mapa tem os códigos que a API grava e um teste confere os dois lados |
| D-37 | Três divergências menores entre o site e a API nas entradas: o texto do erro de quem registrou a entrada e tenta validá-la (o site omite "nem rejeitá-la"); o contador de filtros da lista de entradas conta `De` e `Até`, que a tela não tem campos para preencher; um teste do site usa o tipo de decisão `financeiro.entrada.rejeitar` (com ponto) em vez de `financeiro.entrada_rejeitar` | Melhoria | Achados ao especificar o app, que usa os valores certos; mexer no site e em teste existente pede autorização | M12. O gatilho anterior, a próxima mudança em `frontend/`, aconteceu no A10 sem que o débito fosse tratado | Resolvido em 2026-12-26: o texto do erro está completo, a tela tem os campos `De` e `Até`, e o teste usa `financeiro.entrada_rejeitar` |
| D-38 | O A5 não foi conferido no aparelho em oito pontos: o push real de solicitação, cobrança e entrada; aprovar uma solicitação (só contestar e cancelar foram exercitados); a cotação em imagem e o comprovante abertos no visualizador do sistema (no emulador não abriram); rejeitar e estornar uma entrada; galeria e PDF na entrada e galeria e pagamento em mão na cobrança; o modo avião real (o emulador manteve a rede ligada); a fonte do sistema no maior tamanho nas telas de cobrança, recorrência e suspensão; o aparelho físico e a release | Débito | O emulador não tem visualizador de imagem nem push real, e a rede virtual não cai; o que ficou sem prova manual está coberto por teste. No A8, com o app passando a esperar a gravação do arquivo antes de chamar o visualizador, um PDF de relatório e um comprovante em PDF abriram no emulador; a causa das falhas anteriores não foi isolada, e a imagem não foi tentada | O A11, na versão de release. Passou do A10 por decisão do dono em 2026-12-26 | Aberto. No celular (Android 14), em 2026-12-24, passaram o push de cobrança, com o app em segundo plano e fechado, o toque que abre a cobrança e a falta de conexão. Em 2026-12-26, o push de cobrança passou de novo, com a tela bloqueada e vibrando, e "Aprovações" e "Nova entrada" abriram sem texto cortado, com a fonte comum. Faltam nele o push de solicitação e de entrada, o comprovante em imagem, a galeria na entrada e na cobrança, a fonte no maior tamanho e a release. No app `1.2.0` de release, no celular (Android 14), em 2026-12-29, pelo roteiro de 14 pontos, passaram o push de cobrança e de entrada, que abrem o item certo, a galeria no comprovante da cobrança, com a abertura da imagem, o modo avião e uma cobrança com a letra no maior tamanho. Faltam o push de solicitação e a galeria na entrada |
| D-39 | A barra de abas inferior (desde o A2) trunca os rótulos com a fonte do sistema em 200% ("Apro…", "Finan…", "Notifi…"), e o seletor de pessoas das cobranças e das suspensões mostra a lista inteira, sem busca; com sete opções a barra interna da aba Financeiro ocupa cinco linhas a 360 dp com a fonte em 200%, e o filtro de solicitante das saídas também mostra a lista inteira, sem busca; com a fonte em 200%, o número do selo de notificações também some | Melhoria | A barra é do A2 e o seletor é um componente das cobranças; a lista só tem pessoas ativas | O A10, ou queixa de quem usa o app, ou a lista de pessoas passar de algumas dezenas | Resolvido no A10: abas com rótulo inteiro e selo legível, barra do Financeiro em uma linha e busca de pessoas, conferidos no emulador a 360 dp e 200% (aceito pelo dono em 2026-12-26) |
| D-40 | O pedido de gasto e o de complemento do site erram para quem aprova gastos: o campo "Aprovador indicado (opcional)" com "Qualquer aprovador" leva a `APROVADOR_NAO_INDICADO` (quem precisa indicar e deixa em branco) ou a `APROVADOR_INVALIDO` (quem tem auto-aprovação e escolhe alguém); o pedido de complemento não oferece o campo, e quem aprova gastos sem auto-aprovação não consegue pedi-lo; a cotação é enviada de novo a cada tentativa do pedido, o que grava cotações órfãs e um `COTACAO_ENVIADA` por tentativa | Débito | Achados ao especificar o app, que decide o campo pela API (`precisa_indicar_aprovador` e `aprovadores_elegiveis` em `referencias-gastos/`) e reaproveita a cotação; o site estava fora do escopo | Queixa de quem usa o site, ou o A10 (antes de distribuir o app) | Resolvido: o pedido de gasto e o de complemento mostram o campo "Aprovador indicado", obrigatório e com os elegíveis da API, só quando `precisa_indicar_aprovador` é verdadeiro; a cotação aceita é reaproveitada na nova tentativa com o mesmo arquivo; testes novos conferem os dois casos |
| D-41 | Acabamento do site nas saídas e nos lançamentos: o filtro de categoria dos lançamentos pede `categorias/?todas=true`, só do admin, e fica vazio para os demais (o `403` é engolido); o selo trata `AGUARDANDO_PRESTACAO`, situação que não existe, e deixa `RECURSO_ENVIADO` sem tom; `NAO_AGUARDA_ENVIO`, `NAO_AGUARDA_PRESTACAO` e `NAO_ACEITA_DEVOLUCAO` não têm texto no mapa de mensagens; `aprovadores_gastos` lista quem aprova gastos sem conferir a leitura de gestão e inclui o próprio usuário (o site o tira no navegador); a saída não mostra `total_devolvido_pendente`; reenviar e editar um complemento deixam trocar categoria e setor | Melhoria | Achados ao especificar o app, que usa os valores certos; mexer no site e em teste existente pede autorização | M12. O gatilho anterior, a próxima mudança em `frontend/`, aconteceu no A10 sem que o débito fosse tratado (junto do D-37) | Resolvido em 2026-12-26: o site está corrigido, os três códigos sem texto próprio mostram a mensagem da API, e `aprovadores_gastos` e `aprovadores_eventos`, que ninguém mais lia, saíram da API |
| D-42 | Os botões "Abrir comprovante ({nome})", "… do envio", "… da prestação", "Abrir cotação ({nome})" e o nome do arquivo de cada versão de documento e de ata mostram o nome gerado do arquivo da câmera, um identificador sem sentido para quem lê (por exemplo "eeaf278b-….jpg"); o pagamento da cobrança mostra só "Abrir comprovante" | Melhoria | O nome vem do arquivo escolhido (`arquivos/comprovantes.ts`) e a API o grava; o A5 já mostrava assim, e o A6 e o A7 mantiveram o padrão | O A10, ou queixa de quem usa o app | Resolvido no A10: nome gerado não aparece mais; a foto da câmera vai como "foto.jpg" (aceito pelo dono em 2026-12-26) |
| D-43 | Editar uma solicitação de gasto aprovada cancela a saída aberta sem aviso, na API, no site e no app: quem edita não vê o efeito e quem envia o recurso perde o item da fila sem saber | Melhoria | Comportamento da API desde o M7; a saída só existe aguardando envio nesse caso e volta quando a nova versão é aprovada; um aviso certo depende de a API dizer quando vale | Queixa de quem usa, ou a próxima mudança na edição do gasto. O gatilho anterior, o A10, passou sem que fosse tratado | Resolvido em 2026-12-26: quem envia o recurso é avisado, e o site e o app dizem o efeito no formulário de editar |
| D-44 | O A6 não foi conferido no aparelho em oito pontos: o push real de saída; o comprovante, a cotação e o recibo em imagem abertos no visualizador do sistema (no emulador não abriram); a galeria como comprovante (envio, prestação, devolução) e como cotação (gasto e complemento); a recuperação real da foto pendente depois de o Android fechar o app (e o "Não manter atividades"); o modo avião real; a auto-aprovação e o complemento com aprovador indicado; a fonte do sistema no maior tamanho nas telas de lista, detalhe, ações, estornos, lançamentos, complemento, reenviar e editar; o aparelho físico e a release | Débito | O emulador não tem visualizador de imagem nem push real, e a rede virtual não cai; o que ficou sem prova manual está coberto por teste. No A8, com o app passando a esperar a gravação do arquivo antes de chamar o visualizador, um PDF de relatório e um comprovante em PDF abriram no emulador; a causa das falhas anteriores não foi isolada, e a imagem não foi tentada | O A11, na versão de release. Passou do A10 por decisão do dono em 2026-12-26 | Aberto. No celular (Android 14), em 2026-12-24, passaram a câmera na cotação do gasto, com o envio e a abertura, e a falta de conexão. Em 2026-12-26, só a lista "Saídas" foi vista, sem texto cortado. Faltam nele o push de saída, a galeria como comprovante e como cotação, a fonte no maior tamanho e a release; a foto depois de o Android fechar o app é o D-68. No app `1.2.0` de release, no celular (Android 14), em 2026-12-29, pelo roteiro de 14 pontos, passaram o push de saída, a câmera e a galeria na cotação do gasto, com a abertura, e o modo avião. Com a letra no máximo, a seta das abas cobria o fim de "Saídas": corrigido no app `1.3.0`, à espera de conferência no celular. Faltam a galeria como comprovante da saída e as outras telas dela com a letra no maior tamanho |
| D-45 | Comentários, docstrings, nomes de teste e tabelas citam IDs de spec de feature (`CA-nn`, `Pn`), que ficam fora do git: 296 linhas com `CA-nn` em 134 arquivos do `backend/` (97 em 49 arquivos fora de testes, entre eles `financeiro/domain/autorizacao.py` e `financeiro/services/consulta.py`), 64 no `frontend/`, 50 na `04-seguranca.md` e cerca de 38 comentários com `Pn` no `backend/` | Melhoria | Anteriores à lição do A1; o A6 não acrescentou nenhuma. Quem só tem o repositório não consegue abrir o que eles citam | A limpeza do M12, ou a próxima mudança em cada arquivo | Aberto |
| D-46 | O orçamento do evento do site não oferece o aprovador indicado: quem aprova eventos e também aprova gastos sem auto-aprovação recebe `APROVADOR_NAO_INDICADO` e não consegue abrir o orçamento; o formulário do evento monta a lista de "Aprovador indicado" com `aprovadores_eventos`, que inclui o próprio usuário, e a API recusa essa escolha | Débito | Mesmo defeito do D-40, achado ao especificar os eventos no app, que decide o campo pela API (`precisa_indicar_aprovador` e `aprovadores_elegiveis` em `eventos/referencias/` e em `referencias-gastos/`) | Queixa de quem usa o site, ou o A10 (antes de distribuir o app) | Resolvido: o formulário do evento oferece os elegíveis da API; o orçamento mostra o campo "Aprovador indicado", obrigatório e com os elegíveis da API, só quando `precisa_indicar_aprovador` é verdadeiro, e do contrário o corpo não leva o aprovador; testes novos conferem os dois casos, e os dados falsos de `eventos.test.tsx` ganharam `aprovadores_elegiveis`, com autorização do dono |
| D-47 | O mapa de mensagens do site (`frontend/src/mensagens.ts`) fixa o código `DATA_FUTURA` no texto da ata, fazendo a confirmação de realização de um evento com data futura mostrar a mensagem da reunião em vez da mensagem da API | Débito | Achado ao especificar os documentos no app | A próxima mudança em `frontend/` | Resolvido: o site mostra a mensagem da API para `DATA_FUTURA`, certa para o evento e para a ata; teste novo confere os dois casos |
| D-48 | Depois de comentar um comunicado com mais de uma página de comentários, o site acrescenta o comentário novo ao fim da lista já carregada e passa a usá-lo como ponto de partida de "Carregar mais": os comentários do meio, que ainda não tinham sido carregados, não aparecem até recarregar a página | Débito | Achado ao especificar o feed no app, que consulta de novo a partir do último comentário mostrado; o site estava fora do escopo | M12. O gatilho anterior, a próxima mudança em `frontend/`, aconteceu no A10 sem que o débito fosse tratado; ou, antes disso, queixa de quem usa o site | Resolvido em 2026-12-26: o comentário recém-enviado não serve de ponto de partida para "Carregar mais", com teste |
| D-49 | O A7 não foi conferido no aparelho em oito pontos: o push real de evento e de comunicado; o rótulo que quebra de linha e o marcador quadrado da escolha de documentos depois dos ajustes (só teste de estilo); reações, comentar, moderar e as ações dos documentos sem rede (só teste de tela); o usuário só com a permissão de gerir; a galeria em enviar documento e na cotação do orçamento; o modo avião real e o "Voltar" de uma tela aberta a frio por link; a fonte do sistema no maior tamanho no detalhe e nos formulários de eventos, em enviar documento e registrar ata, e nos despublicados e nos botões da gerência; o aparelho físico e a release | Débito | O emulador não tem push real, a rede virtual não cai e o servidor de desenvolvimento do build não abre links a frio; o que ficou sem prova manual está coberto por teste | O A11, na versão de release. Passou do A10 por decisão do dono em 2026-12-26 | Aberto. No celular (Android 14), em 2026-12-24, passaram enviar um PDF e uma imagem da galeria em "Documentos", com a abertura, e a falta de conexão. Em 2026-12-26, "Eventos" e "Documentos" abriram por link, sem texto cortado. Faltam nele o push de evento e de comunicado, a galeria na cotação do orçamento, a fonte no maior tamanho e a release. No app `1.2.0` de release, no celular (Android 14), em 2026-12-29, pelo roteiro de 14 pontos, passaram o push de evento e de comunicado, que abrem o item certo, e o modo avião. Faltam a galeria na cotação do orçamento e as telas de eventos e de documentos com a letra no maior tamanho |
| D-50 | Um teste do financeiro, de antes da fase 2 (`test_ca18_ca19_acesso_privado_ao_comprovante_e_recibo_pdf`), falhou uma vez na `dev` ao criar um diretor de teste (`Os dados enviados são inválidos`) e passou nas execuções vizinhas: o nome de usuário leva um sufixo aleatório e a senha fixa de teste pode ser recusada pelo validador de semelhança com os dados do usuário. Absorve o D-20 | Débito | Instabilidade pontual de teste; o A7 não o tocou. Corrigir pede mudar o auxiliar de teste, que é existente (autorização do dono) | Se falhar de novo, ou a limpeza do M12 | Resolvido em 2026-12-25: o sufixo aleatório passou a ter só algarismos |
| D-51 | O A8 não foi conferido em: aparelho físico, com a prova dos relatórios (abrir um PDF, um CSV e o ZIP de "Meus dados" num aplicativo), adiada do fechamento do A8 e pendente da confirmação do dono do projeto; build de release; leitor de tela; push real do relatório pronto; aviso de falha e de expirado, limite de três e arquivo indisponível fora dos testes; erro do painel e de uma página do perfil no aparelho | Débito | O emulador não tem push real nem aplicativo para CSV e ZIP; o que ficou sem prova manual está coberto por teste | O A11, na versão de release. Passou do A10 por decisão do dono em 2026-12-26 | Aberto. No celular (Android 14), em 2026-12-24, um relatório em PDF e um em CSV abriram. Em 2026-12-26, o "Início" e "Relatórios" abriram sem texto cortado. Faltam nele o ZIP de "Meus dados", o push do relatório pronto, o leitor de tela e a release. No app `1.2.0` de release, no celular (Android 14), em 2026-12-29, pelo roteiro de 14 pontos, passaram o ZIP de "Meus dados", aberto em outro aplicativo, e o push do relatório pronto. Falta o leitor de tela |
| D-52 | A forma de pagamento aparece como "Em mão" no detalhe da cobrança e "Em mãos" no perfil, no site e no app | Melhoria | O app repete o texto de cada tela do site; alinhar muda os dois e testes existentes | O redesenho do site e do app, que refaz os textos. O gatilho anterior, o A10, passou | Resolvido em 2026-12-26: "Em mão" nos dois lugares, no site e no app |
| D-53 | As mensagens da API para período inválido citam os formatos `AAAA-MM-DD` e `AAAA-MM`, em campos que pedem `dd/mm/aaaa` e `mm/aaaa` no app. Corrigido na API, nos relatórios, no dashboard e no calendário. Os filtros `de` e `ate` das listas ainda citam `YYYY-MM-DD`, o texto padrão do framework | Melhoria | O app mostra a recusa como a API manda | Queixa de quem usa, ou a próxima mudança nas validações de período. O gatilho anterior, o A10, passou | Resolvido em 2026-12-28: os filtros das listas respondem "Informe uma data válida", com teste em todas as listas com período |
| D-54 | O teste do site `aprovadorIndicadoDoEvento.test.tsx` escolhe o setor antes de as opções chegarem e falhou uma vez | Débito | Instabilidade de teste; corrigir muda teste existente (autorização) | Se falhar de novo, ou o M12. O gatilho anterior, a próxima mudança em `frontend/`, aconteceu no A10 | Resolvido no A10: os testes do arquivo esperam a opção do setor antes de escolhê-la, como em `eventos.test.tsx` (PR #88, na `dev`) (aceito pelo dono em 2026-12-26) |
| D-55 | No painel do site, o gráfico "Composição do saldo" decide pelo saldo acumulado do mês escolhido, e não pelo de hoje; com entradas ou saídas negativas, o gráfico do mês sai quebrado | Débito | Achado ao especificar o painel no app, que usa a proporção da API | M12. O gatilho anterior, a próxima mudança em `frontend/`, aconteceu no A10 sem que o débito fosse tratado | Resolvido em 2026-12-26: o gráfico usa a proporção de hoje, que vem da API |
| D-56 | A 360 dp com a fonte do sistema em 200%, os rótulos da barra de abas do app truncam ("Apro…", "Finan..", "Notifi..") | Débito | A barra é anterior à feature em que foi visto; ajustar muda a navegação de todas as telas | A10 | Consolidado no D-39, que passou a citar "Notifi…" |
| D-57 | Amplia o D-22: testes antigos do site passam do limite de 5 s com a máquina carregada e passam sozinhos (`App.test.tsx`, `saidas.test.tsx`, `financeiro.test.tsx`, `aprovadorIndicadoDoEvento.test.tsx`, cuja falha distinta segue no D-54) | Débito | Instabilidade de teste; corrigir muda teste ou configuração de teste (autorização) | Se um dos arquivos que restam falhar no CI, ou o M12. O gatilho anterior aconteceu no A10 | Resolvido em parte no A10: os dois casos de `App.test.tsx` que falharam no CI eram corrida do próprio teste, e não lentidão, e passaram a esperar o que usam: a credencial do Google, citada também no D-22 (PR #86), e o "ou" da entrada (PR #88). Parte das falhas de `saidas.test.tsx` e `financeiro.test.tsx` também era corrida, corrigida com esperas nos testes e no PR #91. Restam os dois e `aprovadorIndicadoDoEvento.test.tsx`, pelo limite de 5 s com a máquina carregada, que esperar o dado não muda |
| D-58 | `npx expo install --check` aponta versões de correção pendentes de `expo`, `expo-router` e mais quatro pacotes do SDK 58 (`expo-dev-client`, `expo-file-system`, `expo-notifications`, `jest-expo`) | Débito | Atualizar pede build nativo e nova prova no emulador, fora do escopo da feature | A10 | Resolvido no A10: os seis pacotes (PR #62) e, em 2026-12-26, os cinco que saíram depois entraram em versão exata, com build nativo e prova no emulador (aceito pelo dono em 2026-12-26) |
| D-59 | O histórico do usuário mostra o código no lugar de um rótulo, no site e no app, em `CADASTRO_CONCLUIDO`, `SENHA_REDEFINIDA`, `TELEFONE_ALTERADO` e `PERFIL_CONSULTADO`; o do convite, em `CONVITE_USADO`. A API manda só o código, e o rótulo nasce no catálogo de cada lado: `ACAO_AUDITADA`, em `frontend/src/mensagens.ts`, e `administracao.acoesDoHistorico`, em `mobile/src/textos.ts` | Melhoria | O rótulo falta desde a fase 1 nos dois catálogos; o app repete os do site | O redesenho do site e do app. O gatilho anterior, o A10, passou | Resolvido em 2026-12-26: os cinco rótulos estão nos dois catálogos |
| D-60 | No site, a classificação esconde o setor desativado que o usuário ainda tem e o reenvia ao salvar: a API recusa (`SETOR_INATIVO`) e o admin não consegue tirá-lo sem reativar o setor. O app já mostra o setor como inativo e deixa desmarcar | Débito | A correção é em `frontend/`, fora do escopo da feature | O M12, antes de haver dados reais. O gatilho anterior, mudar a classificação do site, aconteceu no A10 (PR #97) sem que fosse tratado | Resolvido em 2026-12-26: o setor desativado aparece como inativo para quem ainda o tem, e o admin pode tirá-lo |
| D-61 | A tela "Permissões" do app desenha de uma vez o catálogo, a lista de pessoas e todas as concessões ativas; numa primeira medição o emulador levou segundos por quadro. A nova medição, com a compilação `speed`, 136 pessoas ativas, 26 itens de catálogo e 76 concessões ativas, não repetiu isso: conteúdo visível entre 1,9 e 2,9 s na segunda abertura e rolagem com mediana de 65 a 69 ms por quadro (percentil 90 de 93 a 117 ms), não pior que a da tela "Mais" no mesmo emulador | Débito | O porte de um clube é menor e a medição de desempenho é do A10 | A medição no build de release (A11) | Resolvido: no app `1.2.0` de release, no celular, em 2026-12-29, "Permissões" e "Usuários" abriram sem passar de 3 segundos, o limite do roteiro. Antes disso: No celular (Android 14), em 2026-12-24, com o build de desenvolvimento, "Permissões" levou de 4,2 a 4,8 s para aparecer inteira, e "Usuários", de 4,2 a 5,7 s, em três aberturas cada, com precisão de cerca de 0,7 s. Depois, as listas longas passaram a montar só as linhas perto da tela, e em 2026-12-26 o dono achou boa a velocidade das duas no mesmo celular, sem tempo medido |
| D-62 | Não conferidos no emulador em classificação e permissões: concessão a uma pessoa pela tela "Permissões"; a fonte em 200% no diálogo de salvar, nos setores da classificação e no histórico; "Sem cargo" na lista depois de tirar o cargo; recusa no plural em setor; setor inativo na classificação; modo avião; cache depois do roteiro e depois de sair | Débito | O `adb` parou de responder; os comportamentos têm teste automatizado, menos o desenho em fonte grande | A10 | Resolvido no A9: todos os itens conferidos no emulador, a fonte em 200% a 360 dp; o cache tem os mesmos arquivos depois do uso e depois de sair (diário HTTP vazio, imagens e uma fonte), sem conta de teste |
| D-63 | O "Início" do app pede as quatro rotas `acoes/` de aprovações, financeiro, eventos e comunicação duas vezes na entrada (visto no teste do app, com a API falsa) | Débito | O comportamento é anterior a esta feature e só custa pedidos repetidos | A10 | Resolvido no A10: as rotas de ações gerais são pedidas uma vez, conferido por teste (aceito pelo dono em 2026-12-26) |
| D-64 | Em "Permissões" no app, depois de escolher uma pessoa na lista longa do formulário de concessão, a lista fecha mas a rolagem permanece dentro de "Concessões ativas", longe do botão "Conceder" | Melhoria | Achado menor de usabilidade na prova completa da feature de classificação e permissões; não impede o uso | O A10, ou queixa de quem usa o app | Resolvido no A10: depois da escolha, a pessoa e "Conceder" ficam à vista, conferido no emulador a 100% e 200% (aceito pelo dono em 2026-12-26) |
| D-65 | O A9 não foi conferido manualmente em: aparelho físico, iOS, build de release e leitor de tela; folha de compartilhamento do convite (não capturada para não expor o link); "Revogar acesso total" sem rede no emulador; troca visual de tema claro e escuro pelo padrão do clube no emulador (que tinha escolha pessoal fixa) | Débito | Limitações do emulador e do roteiro; os comportamentos estão cobertos por testes automatizados | O A11, na versão de release. Passou do A10 por decisão do dono em 2026-12-26 | Aberto. No celular (Android 14), em 2026-12-24, a digital cancelou e confirmou a desativação de um usuário, a segunda ação em menos de dois minutos não a pediu de novo, e o PIN valeu no lugar dela. Em 2026-12-26, "Usuários" e "Permissões" abriram sem texto cortado e em velocidade boa para o dono (D-61). Faltam nele a folha de compartilhamento do convite, "Revogar acesso total" sem rede, o leitor de tela e a release. No app `1.2.0` de release, no celular (Android 14), em 2026-12-29, pelo roteiro de 14 pontos, passou a folha de compartilhamento do convite. Faltam "Revogar acesso total" sem rede e o leitor de tela |
| D-66 | O `expo-router` 58.1.1 avisa em execução que o `redirectTo` de um `Protected` com caminho de rota (`/entrar`, em `app/_layout`) é um link, que está obsoleto e será removido: a tela protegida fica vazia até o redirecionamento | Débito | O aviso é novo da atualização de patch do A10; o comportamento atual segue correto e mexer na proteção de rotas está fora do escopo da base nativa | A feature de links do A11, que volta a mudar `app/_layout`, ou a troca do SDK. O gatilho anterior (a próxima mudança em `app/_layout`) disparou no A10 numa correção que não tocava a proteção de rotas | Aberto; mantido no A10 |
| D-67 | O passo `npm audit --audit-level=high` de `mobile.yml` já sai com código 1 na `dev` desde antes do A10, por 12 avisos altos em ferramenta de build (cadeia `plist`); a atualização do `jest-expo` somou 4 (cadeia `parse5`). O passo, que a decisão P1 manteve bloqueante, fica vermelho em todo PR do app | Débito | Corrigir exige `overrides` ou `npm audit fix --force`, proibidos sem decisão do dono; não há correção sem quebrar o SDK 58 | Decisão do dono em 2026-12-22 (opção A): aceitar as 16 altas por escrito (`04-seguranca.md`) e passar o passo para `--audit-level=critical`. Reabrir na próxima troca de SDK, se `plist` ou `parse5` passar a ir no app, ou se surgir versão corrigida na mesma versão maior; as altas são revistas no início de cada marco. Em 2026-12-23 eram 17 nas duas cadeias (12 e 5), mais 2 do `react-native-svg`, aceitas à parte | Risco aceito pelo dono em 2026-12-22 |
| D-68 | Se o Android recriar a tela ou encerrar o app com a câmera ou a galeria aberta, a foto não volta ao formulário, sem aviso, e a pessoa precisa tirá-la de novo; se só a tela foi recriada, o primeiro toque seguinte em "Tirar foto" também não faz nada, e o segundo funciona | Débito | Defeito do Expo no SDK 58 (`expo-modules-core`), presente desde a primeira versão do app e sem correção publicada até a 58.2.4; as propostas <https://github.com/expo/expo/pull/55057> e <https://github.com/expo/expo/pull/55058> estão abertas. Descartados: aplicar as propostas como remendo, porque mexem no núcleo de todos os módulos do Expo, e uma câmera própria, que pede dependência nova e não cobre a galeria. Mudar o tamanho da fonte com a câmera aberta também recria a tela (D-35) | Correção publicada na série 58, troca de SDK ou queixa de quem usa o app; conferir no início de cada marco do app | Aberto. Conferido em 2026-12-31: a 58.2.4 continua a última da série |
| D-69 | A Pillow 13.0.0, usada na validação das imagens da marca e no escudo dos relatórios, tem um aviso de gravidade média sem versão corrigida (CVE-2026-137940): uma conta inteira no `ImageMath` pode derrubar o processo | Débito | Nem o projeto nem as bibliotecas instaladas usam o `ImageMath`, e a API só aceita PNG e WebP. O `poe audit` ignora só este código; qualquer outro aviso continua barrando o CI. Descartado esperar a correção, que não tem data e pararia toda mudança do backend | Versão corrigida da Pillow, uso do `ImageMath` ou formato novo de imagem; conferir no início de cada marco | Risco aceito pelo dono em 2026-12-23. Conferido em 2026-12-31: a 13.0.0 continua a última |
| D-70 | No Android, com o app encerrado pelo sistema: reabri-lo pelos recentes abre de novo o item do último push já tocado, também depois de trocar de conta (a API recusa o item, e nada é mostrado); e um segundo push tocado abre o item do primeiro. O segundo aviso continua na caixa | Débito | Corrigir pede código nativo na atividade principal, APK novo e prova em aparelho | A feature de links do A11, que mexe no mesmo ponto | Resolvido no código: em 2026-12-26, a volta pelos recentes, com prova no emulador; em 2026-12-28, o segundo push tocado, sem prova em aparelho |
| D-71 | Um link tocado nos cerca de 150 ms entre o roteador do app começar a ouvir e a primeira tela montar é perdido, e o app abre o item anterior; tocar de novo resolve | Débito | Visto por leitura do código; nada é exposto | A feature de links do A11 | Resolvido no código em 2026-12-28: o link espera a sessão ser conferida e abre uma vez. Sem prova em aparelho |
| D-72 | Com o Redis fora do ar, as rotas com limite de tentativas (login, cadastro, convite, recuperação) respondem 500 em vez de um aviso de indisponível; se ele aceita a conexão e não responde, em cerca de 5 segundos. Quem já entrou no site continua | Débito | Corrigir acrescenta um código ao contrato | Decisão do dono, antes da produção | Resolvido em 2026-12-25: as rotas respondem 503 `INDISPONIVEL`, e o cache tem prazo curto. Não se libera a tentativa sem contar; o dono revê |
| D-73 | No site, as listas longas fora das já corrigidas não têm "Carregar mais", e a cobrança em lote não tem busca por nome; o app tem os dois | Melhoria | Acabamento, fora do escopo do A10 | O redesenho do site, que refaz essas telas | Resolvido em 2026-12-26: as listas longas têm "Carregar mais", e a cobrança em lote tem busca por nome |
| D-74 | A rotina diária do financeiro difere do que foi especificado em dois pontos: o lembrete sai com três dias ou menos, e não só no terceiro; e a convocação sai no dia em que o limite acaba, e não no seguinte | Débito | Achado na auditoria do A10; o código é do M6 e nunca foi questionado | Decisão do dono: acertar a especificação ou o código. O terceiro ponto, o devedor desativado, foi decidido em 25/12/2026: ele segue atrasado e convocado, sem receber aviso, porque o financeiro só perdoa ou renegocia a dívida convocada (RF-066) | Resolvido em 2026-12-28: fica o comportamento do código, e a especificação passou a dizê-lo (RF-066 e RF-123), porque o limite conta dias inteiros depois do vencimento, como o site e o app explicam, e porque a cobrança criada em cima da hora também é lembrada. O título do lembrete agora diz os dias que faltam, em vez de sempre "3 dias" |
| D-75 | A mesma chave Pix de CPF, CNPJ ou telefone, digitada com algarismos Unicode que não são os comuns (por exemplo, de largura cheia), passa pela validação e pela conferência de repetição (RN-031) e é gravada assim. Corrigido na API: a chave com esses algarismos é recusada, em todos os tipos. Falta conferir se alguma já gravada os tem | Débito | Só o admin cadastra, e só colando um texto incomum. Achado na leitura de segurança da regra: reproduzido com CPF; CNPJ e telefone, por leitura do código | A próxima mudança nas chaves Pix, ou o M12, antes dos dados reais | Resolvido em 2026-12-28: o comando `conferir_chaves_pix` confere as já gravadas, sem mostrá-las; rodá-lo no servidor está no [passo a passo](../../infra/README.md) |
