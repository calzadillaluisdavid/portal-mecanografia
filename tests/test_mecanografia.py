from __future__ import annotations

import importlib.util
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

import pytest

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "datos"
PAGES_FILE = DATA_DIR / "paginas.json"
LESSONS_FILE = DATA_DIR / "lecciones.json"
TYPING_JS_FILE = ROOT_DIR / "static" / "typing.js"
BUILD_SCRIPT = ROOT_DIR / "build.py"
DIST_DIR = ROOT_DIR / "dist"
BASE_URL = "https://mecanografia.utilhoy.com.es"
SITEMAP_NS = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}


class PageSEOParser(HTMLParser):
    """Parser ligero de HTML (stdlib) para validar estructura SEO y JSON-LD."""

    def __init__(self) -> None:
        super().__init__()
        self.h1_texts: list[str] = []
        self.titles: list[str] = []
        self.meta_descriptions: list[str] = []
        self.canonicals: list[str] = []
        self.jsonld_blocks: list[str] = []

        self._in_h1 = False
        self._in_title = False
        self._in_jsonld = False
        self._buffer: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        tag_lower = tag.lower()

        if tag_lower == "h1":
            self._in_h1 = True
            self._buffer = []
        elif tag_lower == "title":
            self._in_title = True
            self._buffer = []
        elif tag_lower == "meta" and attr_map.get("name", "").lower() == "description":
            self.meta_descriptions.append(attr_map.get("content", "").strip())
        elif tag_lower == "link":
            rels = attr_map.get("rel", "").lower().split()
            if "canonical" in rels:
                self.canonicals.append(attr_map.get("href", "").strip())
        elif tag_lower == "script" and attr_map.get("type", "").lower() == "application/ld+json":
            self._in_jsonld = True
            self._buffer = []

    def handle_data(self, data: str) -> None:
        if self._in_h1 or self._in_title or self._in_jsonld:
            self._buffer.append(data)

    def handle_endtag(self, tag: str) -> None:
        tag_lower = tag.lower()
        if tag_lower == "h1" and self._in_h1:
            self.h1_texts.append("".join(self._buffer).strip())
            self._in_h1 = False
            self._buffer = []
        elif tag_lower == "title" and self._in_title:
            self.titles.append("".join(self._buffer).strip())
            self._in_title = False
            self._buffer = []
        elif tag_lower == "script" and self._in_jsonld:
            self.jsonld_blocks.append("".join(self._buffer).strip())
            self._in_jsonld = False
            self._buffer = []


def _load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


@pytest.fixture(scope="session")
def paginas() -> list[dict]:
    return _load_json(PAGES_FILE)


@pytest.fixture(scope="session")
def lecciones() -> dict:
    return _load_json(LESSONS_FILE)


def _resolve_build_python() -> str:
    """Usa el intérprete actual si tiene jinja2; si no, recurre al .venv local."""
    if importlib.util.find_spec("jinja2") is not None:
        return sys.executable
    for candidate in (
        ROOT_DIR / ".venv" / "Scripts" / "python.exe",
        ROOT_DIR / ".venv" / "bin" / "python",
    ):
        if candidate.is_file():
            return str(candidate)
    return sys.executable


@pytest.fixture(scope="session")
def built_dist() -> Path:
    result = subprocess.run(
        [_resolve_build_python(), str(BUILD_SCRIPT)],
        cwd=ROOT_DIR,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, f"build.py falló:\nSTDOUT: {result.stdout}\nSTDERR: {result.stderr}"
    return DIST_DIR


# =============================================================================
# 1. INTEGRIDAD DE DATOS (datos/paginas.json y datos/lecciones.json)
# =============================================================================


def test_paginas_json_tiene_cuatro_modos_validos_sin_duplicados(paginas: list[dict]) -> None:
    assert isinstance(paginas, list)
    assert len(paginas) == 4, f"Se esperaban 4 modos en paginas.json, hay {len(paginas)}"

    required_fields = (
        "slug",
        "titulo_seo",
        "meta_desc",
        "h1",
        "etiqueta",
        "subtitulo",
        "modo",
        "resumen_corto",
        "consejo",
    )
    slugs: list[str] = []
    modos: list[str] = []

    for pagina in paginas:
        for field in required_fields:
            assert isinstance(pagina.get(field), str) and pagina[field].strip(), (
                f"Campo obligatorio vacío o ausente '{field}' en {pagina.get('slug')}"
            )
        slugs.append(pagina["slug"])
        modos.append(pagina["modo"])

        faqs = pagina.get("faqs")
        assert isinstance(faqs, list) and len(faqs) >= 1, f"FAQs vacías en {pagina['slug']}"
        for faq in faqs:
            assert isinstance(faq.get("pregunta"), str) and faq["pregunta"].strip()
            assert isinstance(faq.get("respuesta"), str) and faq["respuesta"].strip()

    assert len(set(slugs)) == len(slugs), f"Slugs duplicados en paginas.json: {slugs}"
    assert set(modos) == {"curso", "test", "oposiciones", "laboratorio"}


def test_lecciones_curso_tiene_15_lecciones_sin_textos_vacios(lecciones: dict) -> None:
    curso = lecciones.get("curso")
    assert isinstance(curso, list)
    assert len(curso) == 15, f"Se esperaban exactamente 15 lecciones en curso, hay {len(curso)}"

    ids: list[str] = []
    for idx, leccion in enumerate(curso, start=1):
        assert isinstance(leccion.get("id"), str) and leccion["id"].strip()
        assert isinstance(leccion.get("titulo"), str) and leccion["titulo"].strip()
        assert isinstance(leccion.get("enfoque"), str) and leccion["enfoque"].strip()
        assert isinstance(leccion.get("texto"), str) and leccion["texto"].strip(), (
            f"La lección #{idx} ({leccion.get('id')}) tiene texto vacío"
        )
        ids.append(leccion["id"])

    assert len(set(ids)) == 15, f"IDs duplicados en curso: {ids}"
    assert ids == [f"L{i:02d}" for i in range(1, 16)]


def test_lecciones_palabras_test_poblado(lecciones: dict) -> None:
    palabras = lecciones.get("palabras_test")
    assert isinstance(palabras, list)
    assert len(palabras) >= 50, f"Banco de palabras_test demasiado pequeño: {len(palabras)}"
    assert all(isinstance(w, str) and w.strip() for w in palabras)
    # Asegurar que incluye vocabulario español con Ñ y tildes
    assert any("ñ" in w.lower() for w in palabras), "palabras_test debe incluir palabras con ñ"
    assert any(any(v in w.lower() for v in "áéíóú") for w in palabras), (
        "palabras_test debe incluir palabras con tilde"
    )


def test_lecciones_oposiciones_tiene_3_textos_completos(lecciones: dict) -> None:
    oposiciones = lecciones.get("oposiciones")
    assert isinstance(oposiciones, list)
    assert len(oposiciones) == 3, f"Se esperaban 3 textos en oposiciones, hay {len(oposiciones)}"

    ids: list[str] = []
    for texto_opo in oposiciones:
        assert isinstance(texto_opo.get("id"), str) and texto_opo["id"].strip()
        assert isinstance(texto_opo.get("titulo"), str) and texto_opo["titulo"].strip()
        assert isinstance(texto_opo.get("texto"), str) and len(texto_opo["texto"].strip()) >= 100
        ids.append(texto_opo["id"])

    assert len(set(ids)) == 3, f"IDs duplicados en oposiciones: {ids}"


def test_lecciones_drills_tiene_4_drills_completos(lecciones: dict) -> None:
    drills = lecciones.get("drills")
    assert isinstance(drills, dict)
    expected_keys = {"tildes_enie", "signos", "numeros", "codigo"}
    assert set(drills.keys()) == expected_keys, f"Claves de drills inesperadas: {set(drills.keys())}"
    for key, text in drills.items():
        assert isinstance(text, str) and len(text.strip()) >= 20, f"Drill '{key}' vacío o incompleto"


# =============================================================================
# 2. COMPILACIÓN (build.py) Y ARTEFACTOS EN dist/
# =============================================================================


def test_build_genera_portada_modos_json_robots_y_sitemap(
    built_dist: Path, paginas: list[dict], lecciones: dict
) -> None:
    # Portada
    index_file = built_dist / "index.html"
    assert index_file.is_file() and index_file.stat().st_size > 0

    # Las 4 páginas de modo
    for pagina in paginas:
        page_file = built_dist / pagina["slug"] / "index.html"
        assert page_file.is_file() and page_file.stat().st_size > 0, (
            f"No se generó la página de modo: {page_file}"
        )

    # dist/static/lecciones.json válido y consistente con datos/lecciones.json
    dist_lessons = built_dist / "static" / "lecciones.json"
    assert dist_lessons.is_file() and dist_lessons.stat().st_size > 0
    assert _load_json(dist_lessons) == lecciones

    # robots.txt
    robots_file = built_dist / "robots.txt"
    assert robots_file.is_file() and robots_file.stat().st_size > 0
    robots_content = robots_file.read_text(encoding="utf-8")
    assert "User-agent: *" in robots_content
    assert "Allow: /" in robots_content
    assert f"Sitemap: {BASE_URL}/sitemap.xml" in robots_content

    # sitemap.xml válido con exactamente 5 URLs
    sitemap_file = built_dist / "sitemap.xml"
    assert sitemap_file.is_file() and sitemap_file.stat().st_size > 0
    root = ET.fromstring(sitemap_file.read_text(encoding="utf-8"))
    assert root.tag == "{http://www.sitemaps.org/schemas/sitemap/0.9}urlset"

    locs = [el.text.strip() for el in root.findall("sm:url/sm:loc", SITEMAP_NS) if el.text]
    expected_urls = [f"{BASE_URL}/"] + [f"{BASE_URL}/{p['slug']}/" for p in paginas]
    assert len(locs) == 5, f"sitemap.xml debe contener 5 URLs, tiene {len(locs)}"
    assert locs == expected_urls


# =============================================================================
# 3. VERIFICACIÓN HTML COMPILADO (H1, TITLE, META, CANONICAL Y JSON-LD)
# =============================================================================


def _compiled_html_pages(built_dist: Path, paginas: list[dict]) -> list[tuple[Path, str, bool]]:
    pages: list[tuple[Path, str, bool]] = [
        (built_dist / "index.html", f"{BASE_URL}/", False),
    ]
    for pagina in paginas:
        pages.append(
            (built_dist / pagina["slug"] / "index.html", f"{BASE_URL}/{pagina['slug']}/", True)
        )
    return pages


def test_cada_html_compilado_tiene_seo_y_jsonld_parseable(
    built_dist: Path, paginas: list[dict]
) -> None:
    pages = _compiled_html_pages(built_dist, paginas)
    assert len(pages) == 5

    for html_path, expected_canonical, require_jsonld in pages:
        parser = PageSEOParser()
        parser.feed(html_path.read_text(encoding="utf-8"))

        # Exactamente un <h1> no vacío
        assert len(parser.h1_texts) == 1, f"{html_path}: esperados 1 <h1>, encontrados {len(parser.h1_texts)}"
        assert parser.h1_texts[0], f"{html_path}: <h1> vacío"

        # <title> no vacío
        assert len(parser.titles) == 1 and parser.titles[0], f"{html_path}: <title> ausente o vacío"

        # <meta name="description"> no vacía
        assert len(parser.meta_descriptions) == 1 and parser.meta_descriptions[0], (
            f"{html_path}: <meta name='description'> ausente o vacía"
        )

        # <link rel="canonical"> exacto
        assert parser.canonicals == [expected_canonical], (
            f"{html_path}: canonical esperado {expected_canonical}, encontrado {parser.canonicals}"
        )

        # JSON-LD parseable sin errores en todo bloque presente (obligatorio en las 4 páginas de modo)
        if require_jsonld:
            assert len(parser.jsonld_blocks) >= 1, f"{html_path}: falta bloque JSON-LD"

        for raw_jsonld in parser.jsonld_blocks:
            parsed = json.loads(raw_jsonld)
            assert isinstance(parsed, (dict, list)), f"{html_path}: JSON-LD raíz no válida"
            if isinstance(parsed, dict):
                assert parsed.get("@context") == "https://schema.org"
                assert parsed.get("@type"), f"{html_path}: JSON-LD sin @type"


# =============================================================================
# 4. VALIDACIÓN DE static/typing.js (SINTAXIS, INVARIANTES Y MÉTRICAS)
# =============================================================================


def test_typing_js_sintaxis_valida_con_node_check() -> None:
    result = subprocess.run(
        ["node", "--check", str(TYPING_JS_FILE)],
        cwd=ROOT_DIR,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, f"Error de sintaxis en static/typing.js:\n{result.stderr}"


def test_typing_js_mantiene_storage_key_y_accent_map() -> None:
    js_source = TYPING_JS_FILE.read_text(encoding="utf-8")

    # Clave de persistencia intocable en localStorage
    assert re.search(r"const\s+STORAGE_KEY\s*=\s*['\"]utilhoy_meca_v1['\"]\s*;", js_source), (
        "static/typing.js debe mantener const STORAGE_KEY = 'utilhoy_meca_v1';"
    )

    # Extraer y evaluar el objeto ACCENT_MAP real con Node para comprobar todas las tildes españolas
    match = re.search(r"const\s+ACCENT_MAP\s*=\s*(\{[\s\S]*?\})\s*;", js_source)
    assert match is not None, "No se encontró ACCENT_MAP en static/typing.js"

    accent_literal = match.group(1)
    node_eval = subprocess.run(
        ["node", "-e", f"const map = ({accent_literal}); console.log(JSON.stringify(map));"],
        cwd=ROOT_DIR,
        capture_output=True,
        text=True,
        check=False,
    )
    assert node_eval.returncode == 0, f"No se pudo evaluar ACCENT_MAP con node:\n{node_eval.stderr}"
    accent_map = json.loads(node_eval.stdout)

    expected_accents = {
        "á": "a", "é": "e", "í": "i", "ó": "o", "ú": "u",
        "Á": "a", "É": "e", "Í": "i", "Ó": "o", "Ú": "u",
        "ü": "u", "Ü": "u",
    }
    for accented, base in expected_accents.items():
        assert accent_map.get(accented) == base, (
            f"ACCENT_MAP debe mapear '{accented}' -> '{base}', encontrado {accent_map.get(accented)!r}"
        )

    # Soporte de teclado español ISO: tecla ñ y composición de tecla muerta (Dead)
    assert "'ñ'" in js_source or '"ñ"' in js_source, "Falta la tecla ñ en el teclado ISO de typing.js"
    assert "'Dead'" in js_source or '"Dead"' in js_source, "Falta soporte de tecla muerta ('Dead') en typing.js"


def test_typing_js_formula_compute_metrics_casos_limite() -> None:
    """Ejecuta la función computeMetrics() real de static/typing.js en Node con casos límite."""
    js_source = TYPING_JS_FILE.read_text(encoding="utf-8")
    match = re.search(r"function\s+computeMetrics\s*\(\)\s*\{[\s\S]*?\n  \}", js_source)
    assert match is not None, "No se encontró computeMetrics() en static/typing.js"
    fn_source = match.group(0)

    harness = f"""
const runCase = ({{ mode, elapsedMs, okCount, totalErrors, totalTyped, penaltyValue }}) => {{
  const now = 1_700_000_000_000;
  Date.now = () => now;
  const startedAt = elapsedMs > 0 ? now - elapsedMs : null;
  const charStates = Array.from({{ length: okCount }}, () => 'ok');
  const document = {{
    getElementById: (id) => (id === 'penalty-select' ? {{ value: String(penaltyValue) }} : null),
  }};
  {fn_source}
  return computeMetrics();
}};

const cases = {{
  zero: runCase({{ mode: 'test', elapsedMs: 0, okCount: 0, totalErrors: 0, totalTyped: 0, penaltyValue: 2 }}),
  test_300ppm: runCase({{ mode: 'test', elapsedMs: 60000, okCount: 300, totalErrors: 5, totalTyped: 305, penaltyValue: 2 }}),
  opo_penalty2: runCase({{ mode: 'oposiciones', elapsedMs: 60000, okCount: 300, totalErrors: 10, totalTyped: 310, penaltyValue: 2 }}),
  opo_penalty5_floor: runCase({{ mode: 'oposiciones', elapsedMs: 60000, okCount: 10, totalErrors: 10, totalTyped: 20, penaltyValue: 5 }}),
  opo_acc_floor: runCase({{ mode: 'oposiciones', elapsedMs: 60000, okCount: 0, totalErrors: 15, totalTyped: 10, penaltyValue: 3 }}),
}};
console.log(JSON.stringify(cases));
"""
    result = subprocess.run(
        ["node", "-e", harness],
        cwd=ROOT_DIR,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, f"Fallo al evaluar computeMetrics en Node:\n{result.stderr}"
    out = json.loads(result.stdout)

    # Caso 0 pulsaciones: sin NaN/Infinity, precisión 100%
    assert out["zero"] == {"ppm": 0, "wpm": 0, "acc": 100}

    # Test estándar: 300 aciertos en 1 min -> 300 PPM, 60 WPM, sin penalización en PPM
    assert out["test_300ppm"] == {"ppm": 300, "wpm": 60, "acc": 98}

    # Oposiciones (-2 puls./error): 300 - 10*2 = 280 PPM netas, 56 WPM
    assert out["opo_penalty2"] == {"ppm": 280, "wpm": 56, "acc": 97}

    # Suelo en 0 cuando la penalización supera los aciertos (nunca PPM/WPM negativos)
    assert out["opo_penalty5_floor"] == {"ppm": 0, "wpm": 0, "acc": 50}

    # Precisión acotada a >= 0 incluso si totalErrors > totalTyped
    assert out["opo_acc_floor"] == {"ppm": 0, "wpm": 0, "acc": 0}
