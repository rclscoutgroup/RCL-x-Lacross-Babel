# RCL × Lacross Babel CF — Scouting & Analytics

Aplicación web estática (GitHub Pages) conectada a Google Sheets mediante Google Apps Script. Incluye dashboard, filtros de jugadores/equipos/partidos, métricas derivadas, percentiles, análisis por tramos de minutos e informes exportables a PDF y Excel.

## 1. Estructura esperada de Google Sheets

El archivo Excel que has compartido contiene estas cuatro pestañas y cabeceras:

- **Partidos**: `Match_ID, Jornada, Local, Visitante, Resultado, Fecha, Estadio, Árbitro, Enlace`
- **Alineaciones**: `Match_ID, ID_Jugador, Jornada, Equipo, Nombre, Apellidos, Año Nac., Titular, Minutos, Enlace Perfil`
- **Eventos**: `Match_ID, ID_Jugador, Jornada, Minuto, Equipo, Jugador, Evento, Detalle`
- **Calendario**: `Jornada, Fecha/Hora, Local, Visitante`

La app usa esos nombres y campos. Mantén los nombres de las pestañas y cabeceras para evitar incompatibilidades. Si ya has convertido el Excel a Google Sheets, no hace falta volver a importarlo.

## 2. Crear el endpoint de Apps Script

1. Abre tu Google Sheets.
2. Ve a **Extensiones → Apps Script**.
3. Copia el contenido de `apps-script/Code.gs` en `Code.gs` (reemplaza el contenido inicial).
4. Guarda el proyecto.
5. Pulsa **Implementar → Nueva implementación**.
6. Tipo: **Aplicación web**.
7. Ejecutar como: **Yo**.
8. Quién tiene acceso: **Cualquier usuario** (la app necesita poder leer la hoja sin autenticación interactiva).
9. Implementa, autoriza los permisos y copia la URL que termina en `/exec`.

> Seguridad: este endpoint publica los datos de las cuatro pestañas a cualquier persona que acceda a la web o conozca la URL del endpoint. Úsalo solo si la hoja contiene información que puedes compartir. No pongas datos personales sensibles. Para una versión privada con acceso por usuario Google habría que añadir OAuth y un backend autenticado.

## 3. Publicar en GitHub Pages

1. Crea un repositorio, por ejemplo `rcl-lacross-analytics`.
2. Sube **todo el contenido** de esta carpeta, conservando `apps-script/`.
3. En GitHub entra en **Settings → Pages**.
4. En Build and deployment elige **Deploy from a branch**, rama `main`, carpeta `/ (root)`.
5. Guarda y espera a que GitHub publique la web.
6. Abre la URL de GitHub Pages, la aplicación conectará automáticamente con el endpoint de Apps Script configurado en `app.js`.

La URL del endpoint ya está incorporada en `app.js`. Cualquier persona que abra la web publicada en GitHub Pages recibirá automáticamente los datos; no tendrá que pegar enlaces ni configurar nada.

## 4. Endpoint configurado\n\nLa aplicación utiliza directamente la URL de Apps Script facilitada para este proyecto, definida como `API_URL` al principio de `app.js`. Para cambiarla en el futuro, edita esa constante y vuelve a subir el archivo.\n\n## 5. Métricas incluidas

### Jugadores
- Partidos con registro de alineación, minutos, goles, goles por partido y goles por 90 minutos.
- Percentil de goles/90 calculado respecto al conjunto de jugadores cargado.
- Filtros por nombre/equipo, goles mínimos, minutos mínimos y goles/90 mínimos.
- Enlace a la ficha del jugador cuando existe.

### Equipos
- Partidos, goles a favor/en contra, diferencia, GF/partido y GC/partido.
- Percentiles comparativos de producción ofensiva y concesión.
- Filtros por nombre, goles a favor y goles en contra.
- Distribución temporal de goles y tarjetas por tramos: 0–15, 16–30, 31–45+, 46–60, 61–75 y 76–90+.

### Partidos
- Filtros por jornada y búsqueda libre.
- Resultado, número de eventos de gol y tarjetas, y enlace a la ficha.

### Informes
- Ranking de jugadores, comparativa de equipos o listado de partidos.
- Filtro opcional por equipo y jugador.
- Exportación PDF y XLSX desde el navegador.

## 6. Criterios y limitaciones de los datos

- Los goles de jugador se asignan por `ID_Jugador` en la hoja Eventos. Los goles sin ID coincidente en Alineaciones no se asignan a un perfil.
- El cómputo de partidos de jugador cuenta registros de Alineaciones, no minutos > 0. Si tu hoja incluye filas de convocados sin jugar, revisa ese criterio antes de interpretar el dato como apariciones.
- Los goles por equipo se calculan desde el resultado de Partidos. Las tarjetas y los tramos se calculan desde Eventos.
- El análisis de goles recibidos por tramos necesita identificar el equipo que concede. En la hoja Eventos, `Equipo` es el equipo del autor del evento; por eso la app usa el equipo contrario al autor para el evento "Gol recibido". En este primer release, el resumen por tramos es una aproximación basada en el registro del evento y no sustituye a una codificación explícita de equipo que encaja.
- Los percentiles son relativos al conjunto de datos cargado, no a una liga/posición/edad específica. La comparación por posición requiere que el origen incorpore una columna de demarcación.
- El calendario se sincroniza pero no se usa todavía para generar estadísticas de partidos no disputados.
- Los tramos 31–45+ y 76–90+ agrupan minutos añadidos con el tramo correspondiente si el campo Minuto es numérico.

## 7. Actualizar datos

Edita la hoja de cálculo y pulsa **Actualizar datos** en la aplicación. La app vuelve a leer las pestañas cada vez que se solicita la sincronización.

## 8. Desarrollo local

Puedes abrir `index.html` con un servidor estático local (por ejemplo, VS Code Live Server). No requiere proceso de compilación ni npm. Para publicar cambios, haz commit y push al repositorio.

## 9. Próximas mejoras recomendadas

- Comparador de jugadores lado a lado y filtros por edad/temporada/posición.
- Filtros avanzados por local/visitante, titularidad, jornada, minutos y estado del partido.
- Normalización de eventos y atribución rigurosa de goles en propia puerta y goles recibidos.
- Análisis por fases de partido con desglose local/visitante.
- Guardado de informes, anotaciones de scouting y listas cortas persistentes en Sheets.
