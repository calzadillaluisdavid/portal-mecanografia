import json
import shutil
from datetime import date
from pathlib import Path
from jinja2 import Environment, FileSystemLoader

BASE_URL = "https://mecanografia.utilhoy.com.es"
ROOT_DIR = Path(__file__).parent
PAGES_FILE = ROOT_DIR / "datos" / "paginas.json"
LESSONS_FILE = ROOT_DIR / "datos" / "lecciones.json"
TEMPLATES_DIR = ROOT_DIR / "plantillas"
STATIC_DIR = ROOT_DIR / "static"
DIST_DIR = ROOT_DIR / "dist"


def build() -> None:
    if DIST_DIR.exists():
        shutil.rmtree(DIST_DIR)
    DIST_DIR.mkdir(parents=True)
    shutil.copytree(STATIC_DIR, DIST_DIR / "static")

    paginas = json.loads(PAGES_FILE.read_text(encoding="utf-8"))
    lecciones = json.loads(LESSONS_FILE.read_text(encoding="utf-8"))

    # Copiar lecciones en static/ para consumo instantáneo en JS
    (DIST_DIR / "static" / "lecciones.json").write_text(
        json.dumps(lecciones, ensure_ascii=False), encoding="utf-8"
    )

    hoy = date.today().isoformat()
    anio = date.today().year

    env = Environment(
        loader=FileSystemLoader(str(TEMPLATES_DIR)),
        autoescape=True,
    )

    # 1. Portada interactiva (/index.html)
    html_index = env.get_template("index.html").render(
        base_url=BASE_URL,
        paginas=paginas,
        lecciones=lecciones,
        anio=anio,
    )
    (DIST_DIR / "index.html").write_text(html_index, encoding="utf-8")

    urls_sitemap = [f"{BASE_URL}/"]

    # 2. Páginas especializadas (/slug/index.html)
    tpl_prac = env.get_template("practica.html")
    for idx, pagina in enumerate(paginas):
        out_dir = DIST_DIR / pagina["slug"]
        out_dir.mkdir(parents=True, exist_ok=True)
        otras = paginas[idx + 1:] + paginas[:idx]
        html_page = tpl_prac.render(
            base_url=BASE_URL,
            pagina=pagina,
            lecciones=lecciones,
            relacionadas=otras,
            anio=anio,
        )
        (out_dir / "index.html").write_text(html_page, encoding="utf-8")
        urls_sitemap.append(f"{BASE_URL}/{pagina['slug']}/")

    # 3. robots.txt
    robots = f"User-agent: *\nAllow: /\n\nSitemap: {BASE_URL}/sitemap.xml\n"
    (DIST_DIR / "robots.txt").write_text(robots, encoding="utf-8")

    # 4. sitemap.xml
    items_xml = "\n".join(
        f"  <url>\n"
        f"    <loc>{url}</loc>\n"
        f"    <lastmod>{hoy}</lastmod>\n"
        f"    <changefreq>monthly</changefreq>\n"
        f"    <priority>{'1.0' if url == f'{BASE_URL}/' else '0.9'}</priority>\n"
        f"  </url>"
        for url in urls_sitemap
    )
    sitemap = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{items_xml}\n"
        "</urlset>\n"
    )
    (DIST_DIR / "sitemap.xml").write_text(sitemap, encoding="utf-8")

    print(f"Build completado: portada + {len(paginas)} modos de mecanografía en {DIST_DIR}")


if __name__ == "__main__":
    build()
