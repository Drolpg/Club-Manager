# Peças dos roteiros que rodam no computador do dono (Windows com Git Bash). Carregado com `source`.
# shellcheck shell=bash
set -euo pipefail

INFRA="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOCAL="$INFRA/local"
# O serviço de orçamentos é global; a pilha dele fica sempre nesta região.
REGIAO_DOS_ALERTAS=us-east-1

falhar() {
  printf 'ERRO: %s\n' "$*" >&2
  exit 1
}

# O Git Bash trocaria "/club-manager/…" por um caminho do Windows; MSYS_NO_PATHCONV impede. O arquivo é lido
# e a saída é escrita em UTF-8: na codificação do Windows, a CLI quebraria num caractere como "→". O "\r" que ela
# põe no fim das linhas no Windows é retirado.
nuvem() {
  MSYS_NO_PATHCONV=1 AWS_CLI_FILE_ENCODING=UTF-8 AWS_CLI_OUTPUT_ENCODING=UTF-8 AWS_PAGER="" \
    aws --profile "$PERFIL" --region "$REGIAO" "$@" | tr -d '\r'
}

# Caminho no formato que a CLI do Windows entende.
arquivo_da_nuvem() {
  if command -v cygpath >/dev/null 2>&1; then
    printf 'file://%s' "$(cygpath -m "$1")"
  else
    printf 'file://%s' "$1"
  fi
}

caminho_nativo() {
  if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi
}

confirmar() {
  local resposta=""
  printf '\n%s\nPara confirmar, digite: %s\n> ' "$1" "$2"
  read -r resposta || true
  [ "$resposta" = "$2" ] || falhar "Não confirmado. Nada foi feito a partir daqui."
}

# Lê só as chaves conhecidas, sem executar o arquivo.
carregar_valores() {
  local arquivo="$LOCAL/$PERFIL.env" linha chave valor
  [ -f "$arquivo" ] || falhar "Falta $arquivo. Copie infra/exemplo.env para lá e preencha."
  CONTA="" PROJETO=club-manager REGIAO=sa-east-1 EMAIL_DOS_ALERTAS="" AVISO_DE_TESTE=nao ENDERECO=""
  REPOSITORIO="" BRANCH_DE_PUBLICACAO=main VERSAO_DO_COMPOSE="" SHA256_DO_COMPOSE="" ASSUNTO_DO_OIDC=""
  PROVEDOR_OIDC_EXISTENTE=""
  while IFS= read -r linha || [ -n "$linha" ]; do
    linha="${linha%$'\r'}"
    case "$linha" in "" | \#*) continue ;; esac
    chave="${linha%%=*}"
    valor="${linha#*=}"
    case "$chave" in
      CONTA | PROJETO | REGIAO | EMAIL_DOS_ALERTAS | AVISO_DE_TESTE | ENDERECO | REPOSITORIO | \
        BRANCH_DE_PUBLICACAO | VERSAO_DO_COMPOSE | SHA256_DO_COMPOSE | ASSUNTO_DO_OIDC | PROVEDOR_OIDC_EXISTENTE)
        printf -v "$chave" '%s' "$valor"
        ;;
      *) falhar "Linha desconhecida em $arquivo: $chave" ;;
    esac
  done <"$arquivo"
  [[ "$CONTA" =~ ^[0-9]{12}$ ]] ||
    falhar "Preencha CONTA em $arquivo com os 12 números da conta da AWS, sem traço."
  [[ "$PROJETO" =~ ^[a-z][a-z0-9-]{2,30}$ ]] || falhar "PROJETO só aceita minúsculas, números e hífen."
  [[ "$REGIAO" =~ ^[a-z]{2}-[a-z]+-[0-9]$ ]] || falhar "REGIAO tem a forma sa-east-1."
  PILHA_DOS_ALERTAS="$PROJETO-alertas"
  PILHA_DO_SERVIDOR="$PROJETO-servidor"
}

exigir_valor() {
  local chave
  for chave in "$@"; do
    [ -n "${!chave}" ] || falhar "Preencha $chave em infra/local/$PERFIL.env"
  done
}

# Separa `--perfil`, carrega os valores e mostra em que conta se está. O resto fica em ARGUMENTOS.
iniciar() {
  PERFIL="" ARGUMENTOS=()
  while [ $# -gt 0 ]; do
    case "$1" in
      --perfil)
        [ $# -ge 2 ] || falhar "Diga o perfil: --perfil <nome>"
        PERFIL="$2"
        shift 2
        ;;
      *)
        ARGUMENTOS+=("$1")
        shift
        ;;
    esac
  done
  [[ "$PERFIL" =~ ^[A-Za-z0-9_-]+$ ]] || falhar "Diga o perfil da AWS: --perfil <nome>"
  command -v aws >/dev/null 2>&1 || falhar "A CLI da AWS não está instalada."
  carregar_valores

  local identidade conta quem
  identidade="$(nuvem sts get-caller-identity --query '[Account,Arn]' --output text)" ||
    falhar "Sem acesso. Entre de novo: aws login --profile $PERFIL"
  read -r conta quem <<<"$identidade"
  # O `aws login` usa a sessão aberta no navegador, que pode ser de outra conta.
  [ "$conta" = "$CONTA" ] ||
    falhar "O perfil $PERFIL está na conta $conta, e infra/local/$PERFIL.env espera $CONTA. Nada foi feito."
  case "$quem" in *:root) falhar "Este é o usuário raiz. Use o usuário próprio do projeto." ;; esac
  printf 'Perfil:  %s\nConta:   %s\nUsuário: %s\nRegião:  %s (alertas: %s)\n' \
    "$PERFIL" "$conta" "$quem" "$REGIAO" "$REGIAO_DOS_ALERTAS"
}

# Situação da pilha, ou INEXISTENTE. Outro erro (rede, sessão vencida) para o roteiro: não é "não existe".
situacao_da_pilha() {
  local saida
  if saida="$(nuvem cloudformation describe-stacks --stack-name "$1" \
    --query 'Stacks[0].StackStatus' --output text 2>&1)"; then
    printf '%s' "$saida"
  elif [[ "$saida" == *"does not exist"* ]]; then
    printf 'INEXISTENTE'
  else
    falhar "Não consegui consultar a pilha $1: $saida"
  fi
}

saida_da_pilha() {
  nuvem cloudformation describe-stacks --stack-name "$1" \
    --query "Stacks[0].Outputs[?OutputKey=='$2'].OutputValue" --output text
}

alertas_de_pe() {
  local situacao
  situacao="$(REGIAO="$REGIAO_DOS_ALERTAS" situacao_da_pilha "$PILHA_DOS_ALERTAS")"
  case "$situacao" in
    CREATE_COMPLETE | UPDATE_COMPLETE | UPDATE_ROLLBACK_COMPLETE) return 0 ;;
    *) return 1 ;;
  esac
}

# Preenche PILHA, MODELO, PARAMETROS e, nos alertas, troca REGIAO.
preparar_pilha() {
  case "${1:-}" in
    alertas)
      exigir_valor EMAIL_DOS_ALERTAS
      REGIAO="$REGIAO_DOS_ALERTAS"
      PILHA="$PILHA_DOS_ALERTAS"
      MODELO="$INFRA/alertas.yaml"
      PARAMETROS=(
        "ParameterKey=Projeto,ParameterValue=$PROJETO"
        "ParameterKey=EmailDosAlertas,ParameterValue=$EMAIL_DOS_ALERTAS"
        "ParameterKey=AvisoDeTeste,ParameterValue=$AVISO_DE_TESTE"
      )
      ;;
    servidor)
      exigir_valor ENDERECO REPOSITORIO VERSAO_DO_COMPOSE SHA256_DO_COMPOSE
      PILHA="$PILHA_DO_SERVIDOR"
      MODELO="$INFRA/servidor.yaml"
      local dono="${REPOSITORIO%%/*}" imagem rede
      imagem="$(imagem_do_sistema)"
      rede="$(rede_padrao)"
      [[ "$imagem" == ami-* ]] || falhar "Não achei a imagem do sistema em $REGIAO."
      [[ "$rede" == vpc-* ]] || falhar "A conta não tem rede padrão em $REGIAO. Crie-a no console, em VPC."
      printf 'Rede:    %s (a padrão da conta)\nImagem:  %s\n' "$rede" "$imagem"
      PARAMETROS=(
        "ParameterKey=Projeto,ParameterValue=$PROJETO"
        "ParameterKey=ImagemDoSistema,ParameterValue=$imagem"
        "ParameterKey=RedePadrao,ParameterValue=$rede"
        "ParameterKey=Endereco,ParameterValue=$ENDERECO"
        "ParameterKey=Repositorio,ParameterValue=$REPOSITORIO"
        "ParameterKey=Registro,ParameterValue=ghcr.io/${dono,,}"
        "ParameterKey=BranchDePublicacao,ParameterValue=$BRANCH_DE_PUBLICACAO"
        "ParameterKey=VersaoDoCompose,ParameterValue=$VERSAO_DO_COMPOSE"
        "ParameterKey=Sha256DoCompose,ParameterValue=$SHA256_DO_COMPOSE"
      )
      # Vazios, valem os padrões do modelo.
      if [ -n "$ASSUNTO_DO_OIDC" ]; then
        PARAMETROS+=("ParameterKey=AssuntoDoOidc,ParameterValue=$ASSUNTO_DO_OIDC")
      fi
      if [ -n "$PROVEDOR_OIDC_EXISTENTE" ]; then
        PARAMETROS+=("ParameterKey=ProvedorOidcExistente,ParameterValue=$PROVEDOR_OIDC_EXISTENTE")
      fi
      ;;
    *) falhar "Diga qual pilha: alertas ou servidor." ;;
  esac
}

# Na primeira vez, a mais nova; depois, sempre a que já está em uso, porque trocá-la troca o servidor.
imagem_do_sistema() {
  local situacao
  situacao="$(situacao_da_pilha "$PILHA_DO_SERVIDOR")"
  case "$situacao" in
    INEXISTENTE | REVIEW_IN_PROGRESS)
      nuvem ssm get-parameters \
        --names /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 \
        --query 'Parameters[0].Value' --output text
      ;;
    *)
      nuvem cloudformation describe-stacks --stack-name "$PILHA_DO_SERVIDOR" \
        --query "Stacks[0].Parameters[?ParameterKey=='ImagemDoSistema'].ParameterValue" --output text
      ;;
  esac
}

rede_padrao() {
  nuvem ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text
}

# Cria a prévia e a mostra. Preenche PREVIA, PILHA_NOVA e HA_MUDANCAS. Chame sem `if` nem `||`: neles o bash
# desliga o `set -e` dentro da função, e um erro passaria em silêncio.
criar_previa() {
  local situacao tipo=UPDATE motivo
  PREVIA="previa-$(date -u +%Y%m%d%H%M%S)" PILHA_NOVA=nao HA_MUDANCAS=sim
  situacao="$(situacao_da_pilha "$PILHA")"
  case "$situacao" in
    INEXISTENTE | REVIEW_IN_PROGRESS) tipo=CREATE PILHA_NOVA=sim ;;
    ROLLBACK_COMPLETE) falhar "A criação da pilha $PILHA falhou antes. Desmonte-a e tente de novo." ;;
    *_IN_PROGRESS) falhar "A pilha $PILHA está em mudança ($situacao). Espere e tente de novo." ;;
  esac
  nuvem cloudformation create-change-set --stack-name "$PILHA" --change-set-name "$PREVIA" \
    --change-set-type "$tipo" --template-body "$(arquivo_da_nuvem "$MODELO")" \
    --parameters "${PARAMETROS[@]}" --capabilities CAPABILITY_IAM \
    --tags "Key=Projeto,Value=$PROJETO" >/dev/null
  if ! nuvem cloudformation wait change-set-create-complete --stack-name "$PILHA" \
    --change-set-name "$PREVIA" >/dev/null 2>&1; then
    motivo="$(nuvem cloudformation describe-change-set --stack-name "$PILHA" --change-set-name "$PREVIA" \
      --query StatusReason --output text)"
    descartar_previa
    case "$motivo" in
      *"didn't contain changes"* | *"No updates are to be performed"*)
        HA_MUDANCAS=nao
        return 0
        ;;
      *) falhar "A prévia falhou: $motivo" ;;
    esac
  fi
  printf '\nMudanças na pilha %s (Replacement = True apaga e cria de novo):\n' "$PILHA"
  nuvem cloudformation describe-change-set --stack-name "$PILHA" --change-set-name "$PREVIA" \
    --query 'Changes[].ResourceChange.[Action,LogicalResourceId,ResourceType,Replacement]' --output table
}

descartar_previa() {
  nuvem cloudformation delete-change-set --stack-name "$PILHA" --change-set-name "$PREVIA" >/dev/null
  # A prévia de uma pilha nova deixa uma pilha vazia, sem nenhum recurso.
  if [ "$PILHA_NOVA" = sim ] && [ "$(situacao_da_pilha "$PILHA")" = REVIEW_IN_PROGRESS ]; then
    nuvem cloudformation delete-stack --stack-name "$PILHA"
  fi
}

# Bucket das cópias. Ele fica depois que a pilha some; aí é achado pelo começo do nome.
# Uma criação desfeita também deixa o bucket dela: com mais de um, a escolha é da pessoa.
bucket_das_copias() {
  local achado situacao
  situacao="$(situacao_da_pilha "$PILHA_DO_SERVIDOR")"
  [ -n "$situacao" ] || exit 1
  if [ "$situacao" != INEXISTENTE ]; then
    achado="$(saida_da_pilha "$PILHA_DO_SERVIDOR" BucketDasCopias)" || exit 1
  else
    achado="$(nuvem s3api list-buckets --output text \
      --query "Buckets[?starts_with(Name, '$PILHA_DO_SERVIDOR-copias-')].Name")" || exit 1
  fi
  [[ "$achado" != *[[:space:]]* ]] ||
    falhar "Há mais de um bucket de cópias: $achado. Confira no console, em S3, e apague o que estiver vazio."
  if [ "$achado" != None ]; then printf '%s' "$achado"; fi
}

# Roda um comando no servidor com a permissão do dono e mostra a saída. O CI não tem acesso a este caminho.
no_servidor() {
  local instancia comando situacao=Pending espera=0
  instancia="$(saida_da_pilha "$PILHA_DO_SERVIDOR" Instancia)"
  [[ "$instancia" == i-* ]] || falhar "Não achei o servidor. A pilha $PILHA_DO_SERVIDOR está de pé?"
  comando="$(nuvem ssm send-command --document-name AWS-RunShellScript --instance-ids "$instancia" \
    --parameters "commands=[\"$1\"]" --query Command.CommandId --output text)"
  printf 'Rodando no servidor'
  while [[ "$situacao" == Pending || "$situacao" == InProgress || "$situacao" == Delayed ]]; do
    [ "$espera" -lt 360 ] || falhar "Sem resposta em 30 minutos. Veja em Systems Manager, Run Command."
    espera=$((espera + 1))
    sleep 5
    printf '.'
    situacao="$(nuvem ssm get-command-invocation --command-id "$comando" --instance-id "$instancia" \
      --query Status --output text 2>/dev/null)" || situacao=Pending
  done
  printf ' %s\n' "$situacao"
  nuvem ssm get-command-invocation --command-id "$comando" --instance-id "$instancia" \
    --query '[StandardOutputContent,StandardErrorContent]' --output text
  [ "$situacao" = Success ] || falhar "O comando terminou como $situacao no servidor."
}

conferir_id_da_copia() {
  [[ "$1" =~ ^[0-9]{8}T[0-9]{6}Z$ ]] || falhar "O nome da cópia tem a forma 20270131T074000Z."
}

# Só as completas, da mais antiga para a mais nova: o somas.txt é o último arquivo enviado.
listar_copias() {
  nuvem s3api list-objects-v2 --bucket "$1" --prefix backups/ --query 'Contents[].Key' --output text |
    tr '\t' '\n' | sed -n 's#^backups/\([0-9TZ]*\)/somas.txt$#\1#p' | sort
}

# Mostra as cópias e avisa se a mais nova passou de 48 horas: a cópia é diária, e as antigas vencem.
mostrar_copias() {
  local copias ultima limite
  copias="$(listar_copias "$1")"
  printf '\nCópias completas:\n%s\n' "${copias:-(nenhuma)}"
  ultima="$(tail -n 1 <<<"$copias")"
  limite="$(date -u -d '48 hours ago' +%Y%m%dT%H%M%SZ)"
  if [[ "$ultima" < "$limite" ]]; then
    printf '\nATENÇÃO: não há cópia das últimas 48 horas. A rotina diária parou: veja infra/README.md.\n'
  fi
}

# Confere que a cópia em infra/local/copias/ está inteira.
conferir_copia_local() {
  [ -f "$LOCAL/copias/$1/somas.txt" ] || falhar "Não achei a cópia em $LOCAL/copias/$1"
  (cd "$LOCAL/copias/$1" && sha256sum --check somas.txt) || falhar "A cópia local está incompleta ou alterada."
}
