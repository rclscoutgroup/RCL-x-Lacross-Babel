# RCL × Lacross Babel CF — Scouting & Analytics

Aplicación web estática para GitHub Pages, conectada automáticamente a Google Sheets mediante Google Apps Script. No requiere que cada visitante introduzca una URL.

## Funcionalidades

### Navegación y perfiles internos
- **Perfil de club:** balance de resultados, rendimiento por jornada, goles por tramo, disciplina por tramo, estadísticas local/visitante, plantilla, ranking interno de goleadores, ranking disciplinario e historial de partidos.
- **Perfil de jugador:** partidos, titularidades, minutos, goles, goles/partido, goles/90, tarjetas, evolución por jornada, minutos por jornada, eventos por tramo e historial de actuaciones. Incluye enlaces internos a clubes y partidos.
- **Ficha interna de partido:** marcador, información del encuentro, alineaciones de ambos equipos, titularidad, minutos, goles y tarjetas del propio partido, cronología y enlaces a los perfiles internos de los jugadores. Mantiene también el enlace a La Preferente.
- **Listados generales:** filtros de jugadores, clubes y partidos.
- **Informes:** exportación de tablas a PDF y Excel.

### Métricas y reglas
- Goles/90 = goles del jugador / minutos disputados × 90.
- Goles por partido = goles / registros de alineación del jugador.
- Los partidos de club se computan cuando existe resultado.
- Los goles de equipo se toman del marcador de cada partido.
- Los goles y tarjetas por minuto se calculan desde la pestaña Eventos.
- Los goles en propia puerta se atribuyen al equipo contrario para los perfiles de club y no se suman como gol anotado por el jugador.
- Los percentiles de jugadores de la vista general son relativos al conjunto de jugadores cargado. No están segmentados por posición.
- Las métricas individuales se limitan a los datos que existan en las pestañas de origen; no se inventan asistencias, xG, duelos ni otras estadísticas que el Excel no contenga.

## Estructura de Google Sheets

La API lee estas pestañas con sus nombres y cabeceras originales:
- `Partidos`: Match_ID, Jornada, Local, Visitante, Resultado, Fecha, Estadio, Árbitro, Enlace.
- `Alineaciones`: Match_ID, ID_Jugador, Jornada, Equipo, Nombre, Apellidos, Año Nac., Titular, Minutos, Enlace Perfil.
- `Eventos`: Match_ID, ID_Jugador, Jornada, Minuto, Equipo, Jugador, Evento, Detalle.
- `Calendario`: Jornada, Fecha/Hora, Local, Visitante.

## Conexión automática

La URL de Apps Script facilitada para el proyecto está incorporada en la constante `API_URL` al principio de `app.js`. Todos los visitantes de GitHub Pages consultan automáticamente esa URL y no tienen que configurar nada.

El proyecto de Apps Script debe estar desplegado como **Aplicación web**, ejecutarse como el propietario y permitir acceso a **Cualquier usuario**. `Code.gs` incluye soporte JSONP para permitir la consulta desde GitHub Pages.

**Privacidad:** ese endpoint expone los datos de las pestañas indicadas a cualquier persona que acceda a la aplicación o conozca la URL. Publica únicamente información que tengas autorización para compartir.

## Publicación en GitHub Pages

1. Sube el contenido completo de esta carpeta a la raíz del repositorio.
2. En GitHub abre **Settings → Pages**.
3. Selecciona **Deploy from a branch**, rama `main`, carpeta `/ (root)`.
4. Guarda y espera a que se publique.
5. Abre la URL de GitHub Pages. Los datos se cargarán automáticamente.

## Actualización

Modifica Google Sheets y pulsa **Actualizar datos** en la aplicación. La web vuelve a consultar las cuatro pestañas.

## Límites de la fuente

La aplicación no puede mostrar información que no esté presente en el Excel/Google Sheets. Por ejemplo, no hay demarcaciones, asistencias, xG, xA, mapas de calor, pases, duelos ni valoraciones técnicas. Para añadir esos análisis avanzados hay que ampliar el origen de datos y su esquema.


## Actualización v6 — navegación y condición local/visitante

- Los enlaces internos usan ahora atributos únicos `data-profile-type` y `data-profile-id`, con prioridad explícita para jugador y partido. Esto evita que un clic se interprete como navegación al club.
- Filtro de jugadores por actuaciones con su equipo como local o visitante. Las cifras de PJ, minutos, goles, goles/partido, goles/90, tarjetas y percentil se recalculan para la condición elegida.
- Filtro de clubes por partidos disputados como local, visitante o ambos; los resultados, GF, GC y promedios se recalculan según la condición.
- Filtro de partidos por equipo y por si ese equipo jugó como local o visitante.
- Se ha actualizado la versión de `app.js` en el HTML para evitar que el navegador conserve el JavaScript antiguo en caché.


## v7 — Perfiles internos, rankings y comparador

- Se reconstruyó `app.js` sobre el esquema real del repositorio y se eliminó la navegación basada en enlaces externos para las fichas internas.
- Los botones de jugador, club y partido usan navegación delegada por `data-profile-kind` / `data-profile-id`, con identificadores de registro explícitos.
- Perfil de jugador: métricas, percentil, minutos y goles por jornada, eventos, historial de actuaciones y enlaces a club/partido.
- Perfil de club: KPIs, producción y concesión por jornada, goles y tarjetas por tramo, plantilla, ranking interno y calendario de partidos.
- Ficha de partido: marcador, alineaciones por equipo, estadísticas por jugador, cronología y enlaces a los perfiles internos.
- Nueva sección de rankings: goleadores, goles/90, minutos, tarjetas, GF/90 y GC/90, con filtro de equipo, local/visitante y top 10/20/50/100.
- Nuevo comparador de dos jugadores o dos clubes, con tabla de indicadores y gráfico radar normalizado para facilitar la lectura.
- Se corrigió la inicialización de eventos y se añadieron comprobaciones para elementos opcionales. Se actualizó el caché a `app.js?v=7` y `styles.css?v=7`.
- `node --check app.js` validado correctamente.


## v8 — Perfil individual de futbolista

- Perfil individual reconstruido con acceso directo desde el nombre y un botón explícito «Abrir perfil».
- Se muestran partidos, titularidades, suplencias, minutos, media de minutos, goles, goles/partido, goles/90, amarillas y rojas.
- Gráficas de minutos, goles y tarjetas por jornada, además de producción por tramos del encuentro.
- Historial de actuaciones y cronología de eventos con enlaces internos a partidos y clubes.
- Resolución defensiva del identificador del futbolista y asociación de eventos mediante `ID_Jugador`.
- Caché actualizado a `app.js?v=8` y `styles.css?v=8`.

## v9 — Report Studio y análisis ampliado

### Informes profesionales
- Tipos: informe general de competición, ranking de jugadores, informe individual de jugador, comparativa de clubes, informe individual de club y análisis de partidos.
- Filtros: club, jugador (búsqueda por nombre), local/visitante, minutos mínimos y rango de jornadas.
- Vista previa en la aplicación con indicadores principales, observaciones y primeras filas de datos.
- PDF maquetado con cabecera RCL, contexto, tarjetas KPI, observaciones del analista, gráficos, tablas y paginación.
- Excel con hojas separadas: Resumen, Datos, Evolución, Plantilla (cuando corresponde) y datos de gráficos.

### Nuevos análisis
- Apartado Tendencias con evolución por jornada de goles, tarjetas, goles a favor/en contra y distribución por tramos.
- Filtros de club y condición local/visitante en Tendencias.
- Rankings con goles/partido, titularidades y filtro de minutos mínimos para reducir distorsiones por muestras pequeñas.
- Perfiles estadísticos cercanos en la ficha del jugador, calculados solo con goles/90, goles/partido, minutos por aparición y tarjetas por partido. No equivalen a similitud posicional o táctica.

### Integridad de los datos
- Se mantiene la conexión automática actual de Apps Script y los nombres originales de las pestañas.
- No se añaden edades inferidas, posiciones, asistencias, xG, xA, altura, peso ni valoraciones físicas/técnicas que no estén en el origen.
- Los informes muestran el alcance y filtros utilizados; las observaciones son aportadas por el analista y no se presentan como hechos automáticos.
- Los perfiles estadísticos cercanos son descriptivos y no implican que los futbolistas ocupen la misma posición.

### Actualización GitHub Pages
Sustituye `index.html`, `app.js`, `styles.css` y `README.md` en la raíz del repositorio. La carpeta `apps-script` se incluye sin cambios y no requiere volver a desplegar Apps Script para esta actualización. El HTML utiliza `app.js?v=10` y `styles.css?v=10` para evitar caché antigua.

## v10 — Impacto en el campo

Se añade `impact.js`, un motor local que calcula estadísticas de participación utilizando las mismas respuestas de Apps Script: `Partidos`, `Alineaciones`, `Eventos` y `Calendario`. No requiere pestañas nuevas ni cambios en la URL de Apps Script.

Incluye:
- GF/100, GC/100 y balance/100 durante los minutos de participación.
- Variación de puntos entre el marcador al entrar y al salir.
- Comparación con/sin jugador dentro de los partidos en los que participa.
- Desglose por jornada y en perfiles de jugador, club y partido.
- Rankings de impacto, filtros de equipo, local/visitante y minutos mínimos.
- Informe PDF/Excel de impacto.

**Calidad del dato:** si Alineaciones incluye minutos jugados y titularidad, pero no minutos exactos de entrada/salida, el motor reconstruye el intervalo: titular desde 0 hasta sus minutos; suplente desde duración observada del partido menos sus minutos hasta el final. Esos intervalos se marcan como `estimado/reconstruido`. Cuando existen campos explícitos de entrada y salida se usan como exactos. Si faltan minutos, alineaciones o eventos temporales, no se inventan.

La comparación on/off es descriptiva y no demuestra causalidad. Se recomienda interpretar los resultados junto al volumen de minutos y a la calidad del intervalo.

### Despliegue
Sube los archivos de la carpeta raíz al repositorio de GitHub Pages conservando `apps-script/Code.gs` si ya está desplegado. `impact.js` debe estar en la raíz junto a `index.html`, `app.js` y `styles.css`. No hace falta cambiar Apps Script ni volver a publicar la Web App para esta ampliación.


## v11 — Métricas ampliadas de impacto

Esta actualización amplía el motor de impacto sin cambiar la fuente de datos ni la URL de Apps Script.

Nuevos indicadores:
- Puntos por duración seleccionada con el jugador y sin el jugador (puntos finales 3/1/0 prorrateados por minutos).
- Diferencia de puntos por duración con/sin.
- Balance de goles por partido con y sin el jugador.
- Porcentaje de minutos disputados sobre los minutos de los partidos en los que figura en la alineación registrada.
- Partidos analizados, partidos en alineación y etiqueta orientativa de tamaño de muestra.
- Comparación con/sin incluyendo partidos en los que el futbolista aparece en la alineación pero no disputa minutos.
- Filtros de local/visitante aplicados tanto a los minutos con jugador como a los intervalos sin jugador.
- Indicadores añadidos a perfiles, rankings y exportación de informes de impacto.

**Importante:** el porcentaje de minutos disponibles no representa disponibilidad médica ni todos los partidos en los que el jugador pudo ser convocado; solo utiliza los partidos en los que aparece en los datos de alineación. La calidad de muestra (alta/media/baja) es una clasificación orientativa por minutos y partidos, no un intervalo de confianza. Los cálculos de impacto describen asociaciones observadas, no causalidad.

Los intervalos sin entrada/salida explícitas siguen marcados como reconstruidos. Si faltan alineaciones, sustituciones o eventos, los resultados pueden ser incompletos.


## Duración configurable del partido (v12)
- Selector global de contexto: Infantiles (70 min, predeterminado), Cadetes (80 min) y Normal (90 min).
- Las tasas normalizadas de goles y puntos del jugador y del impacto on/off se expresan por la duración seleccionada, no siempre por 90 minutos. Puntos/N utiliza los puntos finales del partido (3/1/0) prorrateados por los minutos del tramo; Δ puntos conserva el cambio de valor del marcador entre entrada y salida.
- La selección se guarda en el navegador; cada usuario nuevo comienza en Infantiles (70 min).
- Si el partido trae una duración explícita, se respeta. Si no, el motor utiliza el contexto seleccionado como duración de referencia.

## Actualización v12 · contexto de duración
- Selector de duración global disponible en la cabecera: Infantiles (70 min), Cadetes (80 min) y Normal (90 min).
- Infantiles (70 min) es el valor predeterminado para usuarios que abran la app por primera vez. La selección queda guardada localmente en el navegador de cada usuario.
- Las tasas de goles y puntos del jugador y del módulo de impacto se normalizan a la duración elegida. Por ejemplo, con Infantiles se muestran Goles/70, GF/70, GC/70, Balance/70 y Puntos/70. Si un equipo gana 3-0 y un jugador disputa los 70 minutos, su registro es 3,00 Puntos/70; si empata, 1,00; si pierde, 0,00. Los puntos se prorratean por minutos para comparar participaciones de distinta duración.
- La duración explícita de un partido en la fuente de datos tiene prioridad; si no existe, se utiliza la duración del contexto seleccionado.
- No requiere cambios en Google Sheets ni en Apps Script.
