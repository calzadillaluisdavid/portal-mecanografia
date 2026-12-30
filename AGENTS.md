# AGENTS.md — MecaHoy (`https://mecanografia.utilhoy.com.es/`)

## Propósito y público
Estudio gratuito de mecanografía online para teclado español ISO (`es-ES`, con `Ñ` y tildes): curso guiado de 15 lecciones, test de velocidad PPM/WPM, simulador de oposiciones administrativas con penalización por error y laboratorio de teclas débiles con mapa de calor.

## Stack y estructura
- SSG Python 3.12 + Jinja2 (`build.py` -> `dist/`) + Vanilla JS (`static/typing.js`) + `localStorage` (`utilhoy_meca_v1`) + Web Audio API (clic mecánico sintetizado, 0 KB).
- Datos: `datos/paginas.json` (4 modos) y `datos/lecciones.json` (15 lecciones, banco de palabras, 3 textos legales de oposiciones y 4 drills).
- Despliegue: solo en `push` a `main` -> `/var/www/mecanografia.utilhoy.com.es/`.

## Identidad visual (intocable)
- «Estudio Teclado Mecánico»: fondo grafito cálido `#1B1917`, chasis `#262320`, teclas PBT marfil `#F4EFE6` en relieve 3D, acento ámbar `#F97316` y manos translúcidas SVG sobre el teclado.
- **Regla de color dedo-tecla (intocable):** los 10 dedos muestran permanentemente su color asignado (`--fc`); las teclas descansan neutras en marfil PBT y adoptan el color `--fc` del dedo **únicamente cuando son la tecla objetivo a pulsar**.

## Reglas técnicas intocables
- Mantener soporte completo de teclado español ISO: tecla `Ñ`, composición de tildes en 2 pasos (`Dead` -> vocal), `Shift` con meñique opuesto y `Backspace`.
- No romper la clave `utilhoy_meca_v1` en `localStorage` para no borrar el progreso guardado de los usuarios.
- Mantener el teclado único y limpio (sin selector multi-tamaño ni assets pesados).

## Roles disponibles
Consulta `.agents/seo.md`, `.agents/desarrollo.md`, `.agents/estilos.md`, `.agents/test.md` y `.agents/especialista.md`.
