"""O arquivo de um pedido recusado depois de gravado não fica no disco (RNF-02)."""

from unittest import mock

import pytest
from django.core.files.storage import default_storage

from financeiro.services import avisos
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import erro

# De verdade: é a confirmação da transação que dá um dono ao arquivo.
pytestmark = pytest.mark.django_db(transaction=True)


def _envios() -> set[str]:
    return set(default_storage.listdir("envios")[1])


def test_recusa_depois_de_gravar_apaga_o_arquivo_e_o_envio_certo_o_mantem() -> None:
    cenario = Cenario()
    complemento = cenario.complemento("30.00", decisao="aprovar")
    antes = _envios()

    assert erro(cenario.enviar(complemento, "30.01")) == (422, "VALOR_ACIMA_DO_APROVADO")
    assert _envios() == antes

    assert cenario.enviar(complemento, "30.00").status_code == 201
    [novo] = _envios() - antes
    assert complemento.envio.comprovante_chave == f"envios/{novo}"


def test_no_erro_inesperado_o_arquivo_fica() -> None:
    """Não se sabe se o banco confirmou antes de cair: antes sobrar um arquivo que perder um comprovante."""
    cenario = Cenario()
    complemento = cenario.complemento("30.00", decisao="aprovar")
    antes = _envios()
    cenario.c_env.raise_request_exception = False

    with mock.patch.object(avisos, "recurso_enviado", side_effect=RuntimeError):
        assert cenario.enviar(complemento, "30.00").status_code == 500

    assert len(_envios() - antes) == 1
