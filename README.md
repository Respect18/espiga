# Espiga

App web para celular que ayuda a los precursores regulares a llevar sus horas: 50 al mes y 600 al año de servicio. Incluye calendario, cronómetro, informe para copiar, revisitas y estudios con ubicación y mapa.

**Abrir la app:** https://espiga-horas.pages.dev/

- Sin cuentas, anuncios ni seguimiento. Los datos se guardan solo en el celular.
- Es una herramienta independiente, sin relación con ninguna organización religiosa.

## Carpetas
- `docs/`: la app completa (HTML, CSS y JavaScript). Es lo único que se publica, en Cloudflare Pages.
- `pruebas/`: pruebas automáticas con Playwright.

## Abrirla en una computadora
```
cd docs
python3 -m http.server 8123
```
Luego entra a http://localhost:8123.

En cada publicación hay que cambiar la versión `V` en `docs/sw.js`; si no, los celulares seguirán mostrando la anterior.

## Materiales de terceros
- Mapa: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), mostrado con [Leaflet](https://leafletjs.com) 1.9.4 (licencia en `docs/lib/LICENSE.txt`).
- Letras Gabarito y Figtree, licencia SIL OFL 1.1 (en `docs/fonts/`).
- Ilustraciones creadas con la inteligencia artificial de Canva.
