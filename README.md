# Club Manager

Sistema de governança financeira e institucional de um time de futebol, usado pelos diretores: controle de entradas e
saídas, aprovação formal de gastos e eventos, e rastreabilidade de quem fez o quê e quando.

Os valores são escriturais: o sistema registra, e o dinheiro se move por fora, na conta do clube.

## Como rodar

Precisa de Docker Desktop, uv e Node 22. No Windows, rode os comandos num terminal aberto em `C:\…` com a letra
maiúscula.

```text
cd backend
uv sync
uv run python scripts/make_env.py
cd ..
docker compose up --build
```

`make_env.py` cria o `.env` com segredos aleatórios; as variáveis estão descritas em `.env.example`. O site abre em
<http://localhost:8080>, na tela de entrar. O primeiro admin é criado com
`docker compose exec api python manage.py criar_admin`, e ele convida os demais diretores. A marca inicial do
clube pode ser carregada em `/admin/marca` ou com
`docker compose exec api python manage.py carregar_marca --nome … --cor-primaria … --escudo …` (`--help`
lista as opções; os arquivos precisam estar dentro do contêiner, por exemplo copiados com
`docker compose cp`).

O push no celular (FCM) é opcional: com `FCM_CONTA_DE_SERVICO` vazia, o sistema funciona e o push fica
desligado. Para ligar, ponha no `.env` o JSON da conta de serviço do Firebase numa linha, sem aspas em volta
(ela só precisa do papel do Firebase Cloud Messaging), e suba de novo a `api` e o `worker`. A chave nunca vai
para o git.

Publicar versões do aplicativo pela API também é opcional: com `IMPRESSAO_DO_APLICATIVO` vazia, fica desligado. O
valor é o SHA-256 do certificado que assina o APK; o servidor só aceita o arquivo assinado com essa chave.

Para rodar só os testes, suba o banco e o Redis com `docker compose up -d db redis` e use `127.0.0.1` (e não
`localhost`) para acessá-los no Windows.

### O aplicativo (Android)

Precisa do Android Studio com o SDK (Platform-Tools, Build-Tools, Emulator, NDK, a plataforma Android mais
recente e um CMake 3.31 ou mais novo), de um emulador com Google Play ou de um celular com a depuração USB
ligada, e do sistema no ar (`docker compose up --build`). No Windows, ligue os caminhos longos e defina
`ANDROID_HOME` e `ANDROID_CMAKE_DIR` (a pasta do CMake novo, dentro do SDK): o ninja do CMake padrão do
Android não aceita caminhos acima de 260 caracteres.

```text
cd mobile
npm ci
adb reverse tcp:8000 tcp:8000
npm run android
```

`npm run android` gera o projeto nativo a partir do `app.config.ts`, compila o build de desenvolvimento e o
instala no aparelho. O app fala com a API em `http://localhost:8000` (publicada só na máquina pelo
`compose.override.yaml`); o `adb reverse` leva essa porta do aparelho para a máquina, a cada conexão. Para um
celular pela Wi-Fi, use `EXPO_PUBLIC_API_URL=http://<IP da máquina>:8000` e acrescente o IP a
`DJANGO_ALLOWED_HOSTS` no `.env`. Fora do build de desenvolvimento, o app só aceita `https://`.

O push no app usa o projeto Firebase de desenvolvimento. Guarde o `google-services.json` dele fora do
repositório e ponha o caminho em `mobile/.env.local`, numa linha `GOOGLE_SERVICES_JSON=<caminho do arquivo>`;
o `.gitignore` do `mobile/` já ignora os dois. Sem a variável, o build sai sem push e o resto do app funciona
igual. Para receber push no emulador, use uma imagem com Google Play e a API com `FCM_CONTA_DE_SERVICO`; o app
pede a permissão de notificação só quando a pessoa toca em "Ativar", no Início.

O login com o Google no app precisa, no Google Cloud, de um cliente OAuth do tipo Android com o pacote
`app.clubmanager` e a impressão SHA-1 da chave que assina o build, no mesmo projeto do `GOOGLE_CLIENT_ID`. A
chave de debug é pública: esse cliente fica só num projeto de desenvolvimento.

#### Montar a release

A release sai de um comando só, na pasta `mobile/`, no PowerShell (no Git Bash, ponha `winpty` na frente, para a
senha não aparecer). Precisa de `JAVA_HOME` com um JDK 17 e do SDK do Android na pasta padrão ou em
`ANDROID_HOME`.

```text
node scripts/criar-chave.mjs --pasta <fora do repositório> --endereco https://<endereço> --env-local .env.local
node scripts/release.mjs --configuracao <a mesma pasta>/release.conf
```

O primeiro roda uma vez só: pergunta uma senha nova, cria a chave que assina o app e a configuração da release, e
mostra as impressões públicas. Guarde duas cópias da chave: sem ela, ninguém atualiza o app instalado. O segundo
recusa endereço sem `https://`, gera o projeto nativo do zero, compila, assina e confere o arquivo pronto (pacote,
versão, permissões, esquemas, tráfego sem TLS, assinatura e endereço). Só então o deixa em `prontos/`, ao lado da
configuração, com o mapa do R8, que serve para ler um erro da release. A chave, a configuração e o aplicativo nunca
vão para o git. `--formato aab` gera o arquivo do Google Play, e `--arquiteturas` troca o padrão, `arm64-v8a`. A
cada versão distribuída, suba `version` e `android.versionCode` em `app.config.ts`.

Para cadastrar-se, verificar o e-mail ou trocar a senha pelo app, copie o link do convite (gerado pelo admin
no site ou no app) ou do e-mail (no Mailpit, `http://127.0.0.1:8025`) e cole em "Tenho um convite ou um
link", na entrada; "Esqueci a senha" pede o e-mail de recuperação. Na release, com o site no ar e
`IMPRESSAO_DO_APLICATIVO` gravada antes de o app ser instalado, tocar no link já abre o app. Sem isso, ele abre no
navegador, como sempre.

O admin tem em "Mais" a seção "Administração", com os usuários, os convites, os cargos, os setores e as
permissões; na tela de um usuário, classifica, vê as permissões com a origem e concede ou revoga o acesso
total. Também mantém os motivos de decisão, as categorias financeiras, de evento e de documento e as
chaves Pix do clube. Quem tem permissão de marca (inclusive admin e acesso total) vê "Marca" para editar
nome, cores, tema padrão, escudo, símbolo secundário e ícones em PNG ou WebP, restaurar o padrão neutro e
ler o histórico (`GET marca/acoes/`). Quem só pode gerar convites vê apenas "Convites". "Meus aparelhos"
lista e encerra as sessões do aplicativo, no app e no site.

Quem vê a gestão tem a aba "Aprovações", que a API informa (`GET aprovacoes/acoes/`): a fila, a lista, o
detalhe e as decisões. A cotação de um gasto abre no visualizador de PDF ou de imagem do aparelho; no
emulador, use uma imagem com Google Play, que traz o visualizador de PDF do Drive.

Todo usuário ativo tem a aba "Financeiro" com "Minhas cobranças" (Pix, envio de comprovante por foto, galeria
ou arquivo PDF/imagem e pagamento em mão, recibo em PDF e questionamento); quem vê ou cria cobranças tem
também "Cobranças", "Entradas" (resumo validado, registro com foto ou arquivo, validar, rejeitar e estornar),
"Recorrências" e "Suspensões" conforme `GET financeiro/acoes/`; quem lê a gestão tem ainda "Saídas" (caixa,
filas, pedir gasto e complemento com itens e cotação por foto ou arquivo, envio do recurso, prestação de
contas e devolução da sobra com foto ou arquivo, liquidação, estorno e estornos registrados) e "Lançamentos";
reenviar e editar uma solicitação de gasto ficam no detalhe dela; as opções quebram de linha em telas
estreitas.

Quem lê a gestão vê, no Início, a seção "Clube" com "Eventos" (`GET eventos/acoes/`): o calendário do mês
como agenda agrupada por dia, todos os eventos com filtros, o detalhe com as solicitações, a saída do
orçamento, as presenças ("Vou" e "Não vou") e o histórico; quem pode propõe, edita, reabre, confirma a
realização, cancela e abre o orçamento com itens e cotação por foto ou arquivo. A data e a hora são digitadas
como texto (`dd/mm/aaaa` e `hh:mm`) e vão sem fuso: a API as lê no fuso do clube.

Na mesma seção, quem lê a gestão vê "Documentos" (`GET comunicacao/acoes/`): a lista de documentos e atas
com filtros de categoria, tipo, título e arquivados, o detalhe com as versões e os comunicados que indexam, e
a abertura de qualquer versão no visualizador do sistema, sem guardar o arquivo no aparelho; quem pode envia
documento, registra ata, envia nova versão com motivo, arquiva e desarquiva, com foto, galeria ou arquivo.

Também na seção "Clube", "Feed" (`GET comunicacao/acoes/`): os comunicados e pautas com os fixados primeiro
e a paginação, o detalhe com os documentos vinculados (que abrem o documento), as quatro reações com quem
reagiu, os comentários, e a abertura pela notificação de comunicado novo ou de comentário novo. Quem pode
publica e edita com documentos da aba, fixa, desafixa, despublica com motivo, republica, vê os despublicados
e edita, oculta e reexibe comentários. Todo texto de comunicado e de comentário aparece só como texto, e nada
é guardado no aparelho.

A permissão de câmera é pedida só ao tocar em "Tirar
foto" (microfone desligado e armazenamento externo bloqueado), e as cópias temporárias ficam só no cache
privado do app até o envio ou encerramento.

## Como testar

```text
cd backend
uv run poe verify

cd ../frontend
npm install
npm run verify

cd ../mobile
npm ci
npm run verify
```

Cada `verify` roda lint, tipos e testes com cobertura (o do backend também o formato; o do site, o build; o do
app, a conferência dos tipos do contrato). Vulnerabilidades: `uv run poe audit` em `backend/` e `npm audit` em
`frontend/` e `mobile/`, à parte. O CI roda os dois. Não rode dois `verify` ao mesmo tempo.

O ponta a ponta do app roda cinco fluxos com o Maestro num emulador Android 17, contra a API do compose, no CI
(`mobile-e2e`), em `push` na `dev` e por disparo manual. Para rodar na máquina: API no ar num banco sem
usuários, dados criados por `backend/scripts/semente_e2e.py`, Metro no ar e `mobile/e2e/rodar.sh`, num
aparelho sem bloqueio de tela. As variáveis estão no começo dos dois arquivos.

O `verify` do backend também confere o contrato da API, `backend/openapi.yaml`: mudou uma rota, rode `uv run
poe contrato` em `backend/` e inclua o arquivo no commit. Os testes do backend conferem cada resposta da API
contra esse contrato. O app gera os tipos dele a partir do mesmo arquivo: depois, rode `npm run contrato` em
`mobile/` e inclua `mobile/src/api/esquema.ts` no commit.

## Como o sistema roda

```mermaid
flowchart LR
  user(["Diretores e admin"])
  mobile["Aplicativo<br/>Expo, Android"]
  subgraph app["Uma instância"]
    web["web<br/>Caddy + site React"]
    api["api<br/>Django + DRF"]
    worker["worker<br/>Celery, com agendador"]
    db[("PostgreSQL")]
    redis[("Redis, só fila")]
  end
  google[/"Google<br/>login"/]
  email[/"Servidor de e-mail"/]
  push[/"FCM<br/>push no celular"/]
  user --> web
  user --> mobile
  mobile -->|"/api"| api
  web -->|"/api"| api
  api --> db
  api --> redis
  redis --> worker
  worker --> db
  api -->|"confere o login"| google
  worker --> email
  worker --> push
  push --> mobile
```

Toda regra de negócio, permissão e auditoria fica na API. O site e o aplicativo só chamam e mostram.

Em produção as mesmas imagens rodam com o `compose.prod.yaml`, numa instância só. O código está pronto; a
primeira publicação é do marco M12.

## Como o código é dividido

Um módulo por área de negócio. Um módulo só importa os que estão abaixo dele, e só pela API pública; isso é
verificado em toda execução dos testes.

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

Os três módulos centrais são `aprovacoes`, `financeiro` e `eventos`. O caminho principal do ciclo que eles
implementam (faltam aqui retirar, reabrir, editar e cancelar a solicitação, e devolver a prestação, cancelar e
estornar a saída, que estão na [especificação](docs/sdd/01-spec.md)):

```mermaid
stateDiagram-v2
  direction LR
  state "Solicitação" as S {
    [*] --> EM_ANALISE
    EM_ANALISE --> APROVADA: aprovar
    EM_ANALISE --> CONTESTADA: contestar
    EM_ANALISE --> RECUSADA: recusar
    CONTESTADA --> EM_ANALISE: reenviar
  }
  state "Saída" as G {
    AGUARDANDO_ENVIO --> RECURSO_ENVIADO: enviar o recurso
    RECURSO_ENVIADO --> EM_CONFERENCIA: prestar contas
    EM_CONFERENCIA --> LIQUIDADA: liquidar
  }
  state "Evento" as E {
    EM_APROVACAO --> PUBLICADO: solicitação do evento e orçamento aprovados
    EM_APROVACAO --> RECUSADO: solicitação recusada
    RECUSADO --> EM_APROVACAO: reabrir
    PUBLICADO --> EM_APROVACAO: editar
    PUBLICADO --> REALIZADO: confirmar realização
    EM_APROVACAO --> CANCELADO: cancelar ou a data passou
    PUBLICADO --> CANCELADO: cancelar
  }
  S --> G: gasto aprovado
  S --> E: solicitações do evento decididas
```

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [Constituição](docs/sdd/00-constitution.md) | Princípios, arquitetura, Definition of Done, convenções de Git |
| [Especificação](docs/sdd/01-spec.md) | Requisitos, contrato da API, dados e critérios de aceite |
| [Plano](docs/sdd/02-plan.md) | Arquitetura, estrutura, decisões, testes e débitos |
| [Tarefas](docs/sdd/03-tasks.md) | Marcos, checklists e pendências |
| [Segurança](docs/sdd/04-seguranca.md) | Modelo de ameaças, LGPD e relatórios por marco |
| [Infraestrutura](infra/README.md) | Como criar o servidor, publicar, voltar atrás e restaurar uma cópia |
