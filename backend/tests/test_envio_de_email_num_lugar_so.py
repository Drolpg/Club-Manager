"""Todo e-mail sai por `kernel/correio.py`, que põe a marca e tira o endereço da falha de envio (ADR-034)."""

from pathlib import Path

RAIZ = Path(__file__).parents[1]


def test_nenhum_outro_arquivo_do_sistema_envia_email() -> None:
    """`config` fica de fora: só escolhe o servidor de e-mail."""
    quem_envia = [
        arquivo.relative_to(RAIZ).as_posix()
        for pasta in RAIZ.iterdir()
        if pasta.is_dir() and not pasta.name.startswith(".") and pasta.name not in ("tests", "config")
        for arquivo in pasta.rglob("*.py")
        if "tests" not in arquivo.parts and "django.core.mail" in arquivo.read_text(encoding="utf-8")
    ]

    assert quem_envia == ["kernel/correio.py"]
