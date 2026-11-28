"""Comando idempotente para provisionar identidade visual do clube a partir de arquivos locais."""

import uuid
from pathlib import Path
from typing import Any

from django.core.management.base import BaseCommand, CommandError, CommandParser
from django.db import transaction

from kernel.errors import BusinessError
from marca.domain.ativos import SLOT_PARA_TIPO, SLOTS_DE_ICONE, TipoDeAtivo
from marca.domain.cores import (
    COR_ACENTO_PADRAO,
    COR_PRIMARIA_PADRAO,
    COR_SECUNDARIA_PADRAO,
    NOME_PADRAO,
    TEMA_PADRAO,
    normalizar_hex,
    validar_nome_do_clube,
    validar_tema,
)
from marca.models import AtivoDeMarca, ConfiguracaoDeMarca
from marca.services.ativos import ImagemValidada, salvar_imagem_validada, validar_imagem_em_memoria
from marca.services.configuracao import atualizar_configuracao


def _resolver_arquivo_icone(diretorio: Path, slot: str) -> Path | None:
    candidatos = [diretorio / f"{slot}.png", diretorio / f"{slot}.webp"]
    encontrados = [c for c in candidatos if c.exists()]
    if len(encontrados) > 1:
        raise CommandError(f"Mais de um arquivo encontrado para o ícone '{slot}' em {diretorio}.")
    return encontrados[0] if encontrados else None


def _carregar_e_validar(caminho_str: str, tipo: TipoDeAtivo) -> ImagemValidada:
    caminho = Path(caminho_str)
    if not caminho.is_file():
        raise CommandError(f"Arquivo não encontrado: {caminho}")
    try:
        dados = caminho.read_bytes()
        return validar_imagem_em_memoria(dados, tipo=tipo, nome_original=caminho.name)
    except (OSError, BusinessError) as erro:
        raise CommandError(f"Falha ao validar {caminho}: {erro}") from erro


def _validar_escalares_cli(
    *,
    nome: str,
    cor_primaria: str,
    cor_secundaria: str,
    cor_acento: str,
    tema: str,
) -> tuple[str, str, str, str, str]:
    try:
        return (
            validar_nome_do_clube(nome),
            normalizar_hex(cor_primaria),
            normalizar_hex(cor_secundaria),
            normalizar_hex(cor_acento),
            validar_tema(tema),
        )
    except ValueError as erro:
        raise CommandError(str(erro)) from erro


class Command(BaseCommand):
    help = "Configura ou atualiza a marca do clube de forma idempotente a partir de pasta local."

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("--nome", help="Nome de exibição do clube (até 80 caracteres).")
        parser.add_argument("--cor-primaria", help="Cor primária em formato #RRGGBB.")
        parser.add_argument("--cor-secundaria", help="Cor secundária em formato #RRGGBB.")
        parser.add_argument("--cor-acento", help="Cor de acento em formato #RRGGBB.")
        parser.add_argument("--tema", help="Tema padrão inicial (claro, escuro ou neutro).")
        parser.add_argument("--escudo", help="Caminho local para PNG/WebP do escudo.")
        parser.add_argument("--simbolo", help="Caminho local para PNG/WebP do símbolo secundário.")
        parser.add_argument("--icones-dir", help="Diretório com <slot>.png ou <slot>.webp.")
        parser.add_argument(
            "--limpar-nao-informados",
            action="store_true",
            help="Desvincula slots de ativos não informados nesta execução.",
        )

    def handle(self, *args: Any, **options: Any) -> None:
        config_atual = ConfiguracaoDeMarca.objects.select_related(
            "escudo",
            "simbolo_secundario",
            "icone_inicio",
            "icone_aprovacoes",
            "icone_financeiro",
            "icone_eventos",
            "icone_comunicacao",
            "icone_relatorios",
        ).first()

        nome_bruto = options["nome"] or (config_atual.nome_do_clube if config_atual else NOME_PADRAO)
        p_bruta = options["cor_primaria"] or (
            config_atual.cor_primaria if config_atual else COR_PRIMARIA_PADRAO
        )
        s_bruta = options["cor_secundaria"] or (
            config_atual.cor_secundaria if config_atual else COR_SECUNDARIA_PADRAO
        )
        a_bruta = options["cor_acento"] or (config_atual.cor_acento if config_atual else COR_ACENTO_PADRAO)
        tema_bruto = options["tema"] or (config_atual.tema_padrao if config_atual else TEMA_PADRAO)

        nome, primaria, secundaria, acento, tema = _validar_escalares_cli(
            nome=nome_bruto,
            cor_primaria=p_bruta,
            cor_secundaria=s_bruta,
            cor_acento=a_bruta,
            tema=tema_bruto,
        )

        arquivos_validados: dict[str, ImagemValidada] = {}
        if options["escudo"]:
            arquivos_validados["escudo"] = _carregar_e_validar(options["escudo"], TipoDeAtivo.ESCUDO)
        if options["simbolo"]:
            arquivos_validados["simbolo_secundario"] = _carregar_e_validar(
                options["simbolo"], TipoDeAtivo.SIMBOLO_SECUNDARIO
            )
        if options["icones_dir"]:
            diretorio = Path(options["icones_dir"])
            if not diretorio.is_dir():
                raise CommandError(f"Diretório de ícones inválido: {diretorio}")
            for slot in SLOTS_DE_ICONE:
                arquivo_slot = _resolver_arquivo_icone(diretorio, slot)
                if arquivo_slot is not None:
                    arquivos_validados[f"icone_{slot}"] = _carregar_e_validar(
                        str(arquivo_slot), SLOT_PARA_TIPO[slot]
                    )

        limpar = bool(options["limpar_nao_informados"])
        ativos_atuais: dict[str, AtivoDeMarca | None] = {
            "escudo": config_atual.escudo if config_atual else None,
            "simbolo_secundario": config_atual.simbolo_secundario if config_atual else None,
            **{
                f"icone_{slot}": getattr(config_atual, f"icone_{slot}") if config_atual else None
                for slot in SLOTS_DE_ICONE
            },
        }
        tipos_por_chave: dict[str, TipoDeAtivo] = {
            "escudo": TipoDeAtivo.ESCUDO,
            "simbolo_secundario": TipoDeAtivo.SIMBOLO_SECUNDARIO,
            **{f"icone_{slot}": SLOT_PARA_TIPO[slot] for slot in SLOTS_DE_ICONE},
        }

        ids_finais: dict[str, uuid.UUID | None] = {}
        novos_para_salvar: dict[str, ImagemValidada] = {}
        for chave, ativo_atual in ativos_atuais.items():
            if chave in arquivos_validados:
                validada = arquivos_validados[chave]
                if (
                    ativo_atual is not None
                    and ativo_atual.sha256 == validada.sha256
                    and ativo_atual.tipo == tipos_por_chave[chave].value
                ):
                    ids_finais[chave] = ativo_atual.id
                else:
                    novos_para_salvar[chave] = validada
            elif limpar:
                ids_finais[chave] = None
            else:
                ids_finais[chave] = ativo_atual.id if ativo_atual is not None else None

        escalares_iguais = (
            config_atual is not None
            and config_atual.nome_do_clube == nome
            and config_atual.cor_primaria == primaria
            and config_atual.cor_secundaria == secundaria
            and config_atual.cor_acento == acento
            and config_atual.tema_padrao == tema
        )
        ids_atuais: dict[str, uuid.UUID | None] = {
            k: v.id if v is not None else None for k, v in ativos_atuais.items()
        }
        vinculos_iguais = (
            config_atual is not None
            and not novos_para_salvar
            and all(ids_finais[k] == ids_atuais[k] for k in ativos_atuais)
        )
        if escalares_iguais and vinculos_iguais:
            self.stdout.write("Marca já estava atualizada e idêntica; nenhuma alteração aplicada.")
            return

        with transaction.atomic():
            for chave, validada in novos_para_salvar.items():
                ativo_criado = salvar_imagem_validada(validada, tipo=tipos_por_chave[chave], ator_id=None)
                ids_finais[chave] = ativo_criado.id

            atualizar_configuracao(
                ator_id=None,
                nome_do_clube=nome,
                cor_primaria=primaria,
                cor_secundaria=secundaria,
                cor_acento=acento,
                tema_padrao=tema,
                escudo_id=ids_finais["escudo"],
                simbolo_secundario_id=ids_finais["simbolo_secundario"],
                icones_ids={slot: ids_finais[f"icone_{slot}"] for slot in SLOTS_DE_ICONE},
            )

        self.stdout.write(f"Marca '{nome}' aplicada com sucesso.")
