# Carta de Tragos — JosueMenu

Sitio web estático y gratuito para **GitHub Pages** con carta animada de coctelería, sección de contacto y panel privado accesible únicamente por enlace directo para actualizar precios y exportar el menú en PDF de 2 páginas.

## Enlaces (GitHub Pages)
- **Sitio público (Home + Carta + Contacto):** `https://zackyworld.github.io/JosueMenu/`

## Cómo activar GitHub Pages (1 vez, gratis)
1. Abre `https://github.com/ZackyWorld/JosueMenu/settings/pages`
2. En **Build and deployment → Source**, elige **Deploy from a branch**
3. Selecciona la rama **`main`** y carpeta **`/ (root)`**, y pulsa **Save**.
4. En ~1 minuto quedará publicado en `https://zackyworld.github.io/JosueMenu/`.

## Cómo guardar cambios de precio en vivo desde `admin.html`
- **Guardar Local + Exportar PDF:** Edita precios, pulsa **Guardar Local** y **Exportar Menú PDF** para obtener inmediatamente el PDF de 2 páginas actualizado (en el diálogo de impresión selecciona *Guardar como PDF* con *Gráficos en segundo plano* activado).
- **Publicar cambios en vivo para todos (gratis):** En la pestaña **Contacto y Publicación GitHub**, pega un Fine-Grained Personal Access Token de GitHub con permiso `Contents: Read and write` sobre `ZackyWorld/JosueMenu` (se guarda solo en tu navegador). Luego pulsa **Publicar en GitHub** y el sitio actualizará `data/menu.json` automáticamente.
