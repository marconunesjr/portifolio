"""Teste de fumaça da página do caso Teste Técnico em Power BI (ADR-020), servindo dist/ em /portifolio/.

Confere: abre sem erro no console nem requisição com falha; sem rolagem horizontal em 360 px e 1920 px
em todas as 6 abas; aviso "Informações fictícias — objeto de teste técnico" visível; nenhum gráfico
faltando; números principais iguais à referência do projeto de origem; filtros recalculam os KPIs;
navegação a partir da página inicial; abre direto do disco.
"""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest

import montar_dist
import servidor

playwright_api = pytest.importorskip("playwright.sync_api")

PAGINA = "paginas/caso_teste_tecnico_powerbi.html"
ABAS = ["geral", "produtos", "sazonalidade", "operacao", "clientes", "qualidade"]
AVISO = "Informações fictícias — objeto de teste técnico"
# Referência: saida/referencia_kpis.csv do projeto COM_Teste_Tecnico_DHL_PowerBI (total, sem filtros).
ESPERADOS = {
    "geral": ["328.468", "659", "95", "1.454", "3.984 un.", "50,7%"],
    "produtos": ["132 produtos", "80,0%"],
    "sazonalidade": ["jan/25", "1,32", "55,9%", "18h"],
    "operacao": ["316.107", "26,4%", "116 dias", "88,2%", "3.984 · 13.226 · 17.348"],
    "clientes": ["66,9%"],
    "qualidade": ["4.690", "95,1%"],
}


@pytest.fixture(scope="module")
def url_base(raiz: Path) -> Iterator[str]:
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
    contexto = navegador.new_context(viewport={"width": largura, "height": 900})
    pagina = contexto.new_page()
    erros: list[str] = []
    pagina.on("console", lambda m: erros.append(f"console: {m.text}") if m.type == "error" else None)
    pagina.on("pageerror", lambda e: erros.append(f"pageerror: {e}"))
    pagina.on("requestfailed", lambda r: erros.append(f"falha: {r.url}"))
    pagina.on("response", lambda r: erros.append(f"HTTP {r.status}: {r.url}") if r.status >= 400 else None)
    pagina.goto(url, wait_until="networkidle")
    pagina.wait_for_selector(".tt-kpi", timeout=15000)
    pagina.wait_for_selector(".tt-g svg", timeout=15000)
    return pagina, erros


@pytest.mark.parametrize("largura", [360, 1920])
def test_caso_abre_sem_erros_e_sem_rolagem(navegador: object, url_base: str, largura: int) -> None:
    pagina, erros = abrir(navegador, url_base + PAGINA, largura)
    assert AVISO in pagina.inner_text("body")
    assert pagina.locator(".pergunta").first.inner_text().endswith("?")
    assert pagina.locator("details.nota").count() == 1
    for aba in ABAS:
        pagina.click(f'[data-aba="{aba}"]')
        pagina.wait_for_timeout(300)
        largura_doc = pagina.evaluate("document.documentElement.scrollWidth")
        assert largura_doc <= largura, f"aba {aba}: rolagem horizontal {largura_doc}px > {largura}px"
        if aba != "qualidade":
            assert pagina.locator("#tt-conteudo .tt-g svg").count() >= 1, f"aba {aba} sem gráfico"
    assert not erros, "\n".join(erros)
    pagina.context.close()


def test_numeros_iguais_a_referencia(navegador: object, url_base: str) -> None:
    pagina, erros = abrir(navegador, url_base + PAGINA)
    for aba, valores in ESPERADOS.items():
        pagina.click(f'[data-aba="{aba}"]')
        pagina.wait_for_timeout(300)
        texto = pagina.inner_text("#tt-conteudo")
        for valor in valores:
            assert valor in texto, f"aba {aba}: esperado {valor}"
    assert not erros, "\n".join(erros)
    pagina.context.close()


def test_filtros_recalculam(navegador: object, url_base: str) -> None:
    pagina, erros = abrir(navegador, url_base + PAGINA)
    kpis = lambda: pagina.inner_text(".tt-kpis")  # noqa: E731
    inicial = kpis()
    anterior = inicial
    for seletor, valor in [("#f-periodo", "2024-10"), ("#f-categoria", "4"), ("#f-uf", "1")]:
        pagina.select_option(seletor, valor)
        pagina.wait_for_timeout(250)
        assert kpis() != anterior, f"{seletor}={valor} não alterou os KPIs"
        anterior = kpis()
    pagina.click("#f-limpar")
    pagina.wait_for_timeout(250)
    assert kpis() == inicial
    assert not erros, "\n".join(erros)
    pagina.context.close()


def test_navegacao_a_partir_do_inicio(navegador: object, url_base: str) -> None:
    contexto = navegador.new_context(viewport={"width": 1366, "height": 900})
    pagina = contexto.new_page()
    pagina.goto(url_base + "index.html", wait_until="networkidle")
    pagina.click(f'a.cartao-bi[href="{PAGINA}"]')
    pagina.wait_for_selector(".tt-kpi")
    assert pagina.url.endswith(PAGINA)
    pagina.click(".nav-bis a:has-text('Início')")
    pagina.wait_for_selector(".cartao-bi")
    contexto.close()


@pytest.mark.parametrize("pasta", ["dist", "src"])
def test_caso_abre_direto_do_disco(navegador: object, raiz: Path, pasta: str) -> None:
    montar_dist.montar()
    contexto = navegador.new_context(viewport={"width": 1366, "height": 900})
    pagina = contexto.new_page()
    erros: list[str] = []
    pagina.on("pageerror", lambda e: erros.append(str(e)))
    pagina.goto((raiz / pasta / PAGINA).as_uri())
    pagina.wait_for_selector(".tt-kpi", timeout=5000)
    assert not erros, "\n".join(erros)
    contexto.close()
