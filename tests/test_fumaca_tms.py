"""Teste de fumaça da página do TMS Mark Solution (ADR-019), servindo dist/ na subpasta /portifolio/.

Confere que a página abre sem erro no console nem requisição com falha, sem rolagem horizontal em 360 px
e em 1920 px, com a data de referência e o aviso de dados fictícios; que a demonstração responde
(inclusão de line-haul, importação tudo ou nada, perfil sem permissão) e que a navegação liga a página
inicial e os BIs à página do TMS. Também abre direto do disco.
"""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest

import montar_dist
import servidor

playwright_api = pytest.importorskip("playwright.sync_api")

PAGINA = "paginas/tms_mark_solution.html"


@pytest.fixture(scope="module")
def url_base(raiz: Path) -> Iterator[str]:
    """Monta dist/ e serve em http://127.0.0.1:<porta>/portifolio/."""
    montar_dist.montar()
    srv, url = servidor.iniciar_em_segundo_plano(raiz / "dist", "portifolio")
    yield url
    srv.shutdown()


@pytest.fixture(scope="module")
def navegador() -> Iterator[object]:
    with playwright_api.sync_playwright() as p:
        browser = p.chromium.launch()
        yield browser
        browser.close()


def abrir(navegador: object, url: str, largura: int = 1366) -> tuple[object, list[str]]:
    """Abre a página do TMS e espera os cartões de indicador da demonstração."""
    contexto = navegador.new_context(viewport={"width": largura, "height": 900})
    pagina = contexto.new_page()
    erros: list[str] = []
    pagina.on("console", lambda m: erros.append(f"console: {m.text}") if m.type == "error" else None)
    pagina.on("pageerror", lambda e: erros.append(f"pageerror: {e}"))
    pagina.on("requestfailed", lambda r: erros.append(f"falha: {r.url}"))
    pagina.on("response", lambda r: erros.append(f"HTTP {r.status}: {r.url}") if r.status >= 400 else None)
    pagina.goto(url, wait_until="networkidle")
    pagina.wait_for_selector("#tms-indicadores .tms-indicador", timeout=10000)
    return pagina, erros


@pytest.mark.parametrize("largura", [360, 1920])
def test_tms_abre_sem_erros_e_sem_rolagem_horizontal(navegador: object, url_base: str, largura: int) -> None:
    pagina, erros = abrir(navegador, url_base + PAGINA, largura)
    pagina.wait_for_timeout(300)
    largura_doc = pagina.evaluate("document.documentElement.scrollWidth")
    assert largura_doc <= largura, f"rolagem horizontal: {largura_doc}px > {largura}px"
    texto = pagina.inner_text("body")
    assert "Dados fictícios" in texto and "31/10/2026" in texto
    assert pagina.locator(".pergunta").inner_text().endswith("?")
    assert pagina.locator("#tms-indicadores .tms-indicador").count() == 8
    assert pagina.locator(".tms-grafico svg").count() == 3
    assert not erros, "\n".join(erros)
    pagina.context.close()


def test_tms_inclusao_de_line_haul(navegador: object, url_base: str) -> None:
    """Inclusão com as regras do sistema: SM e faltantes recusados; com o exemplo, entra na consulta."""
    pagina, erros = abrir(navegador, url_base + PAGINA)
    pagina.click("#tms-menu button[data-tela='novo']")
    pagina.click("#tms-btn-incluir")
    aviso = pagina.inner_text("#tms-tela .tms-erro-msg")
    assert "Informe a SM do line-haul." in aviso and "Informe motorista, veículo e manifesto do line-haul." in aviso
    pagina.select_option("#tms-n-rota", "LH-SPO-FLN")
    assert "não tem tarifa" in pagina.inner_text("#tms-tela .tms-aviso-msg")
    pagina.select_option("#tms-n-rota", "LH-SPO-BHZ")
    pagina.click("#tms-btn-exemplo")
    pagina.click("#tms-btn-incluir")
    pagina.wait_for_selector("tr.tms-novo")
    assert pagina.inner_text("#tms-tela h3") == "Consulta de line-haul"
    assert not erros, "\n".join(erros)
    pagina.context.close()


def test_tms_importacao_tudo_ou_nada_e_perfil(navegador: object, url_base: str) -> None:
    pagina, erros = abrir(navegador, url_base + PAGINA)
    pagina.click("#tms-menu button[data-tela='importacao']")
    pagina.click("#tms-btn-importar")
    assert "Nada foi gravado: 4 erro(s)" in pagina.inner_text("#tms-resultado-import")
    assert pagina.locator("#tms-resultado-import tbody tr").count() == 4
    pagina.click("#tms-btn-ex-ok")
    pagina.click("#tms-btn-importar")
    assert "Importação concluída: 4 line-haul" in pagina.inner_text("#tms-resultado-import")
    pagina.select_option("#tms-perfil", "consulta")
    assert "não tem permissão" in pagina.inner_text("#tms-tela")
    assert not erros, "\n".join(erros)
    pagina.context.close()


def test_tms_navegacao_com_o_site(navegador: object, url_base: str) -> None:
    pagina, erros = abrir(navegador, url_base + PAGINA)
    pagina.click(".nav-bis a:has-text('Início')")
    pagina.wait_for_selector(".cartao-sistema")
    pagina.click(f'a.cartao-sistema[href="{PAGINA}"]')
    pagina.wait_for_selector("#tms-indicadores .tms-indicador")
    pagina.click(".nav-bis a:has-text('Coletas')")
    pagina.wait_for_selector(".kpi")
    pagina.click(".nav-bis a:has-text('TMS')")
    pagina.wait_for_selector("#tms-indicadores .tms-indicador")
    assert pagina.url.endswith(PAGINA)
    assert not erros, "\n".join(erros)
    pagina.context.close()


@pytest.mark.parametrize("pasta", ["dist", "src"])
def test_tms_abre_direto_do_disco(navegador: object, raiz: Path, pasta: str) -> None:
    montar_dist.montar()
    contexto = navegador.new_context(viewport={"width": 1366, "height": 900})
    pagina = contexto.new_page()
    erros: list[str] = []
    pagina.on("pageerror", lambda e: erros.append(str(e)))
    pagina.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
    pagina.goto((raiz / pasta / PAGINA).as_uri())
    pagina.wait_for_selector("#tms-indicadores .tms-indicador", timeout=3000)
    assert not erros, "\n".join(erros)
    contexto.close()
