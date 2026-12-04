# Verificación final del prototipo BAB

Cierre de la etapa 6, 27 de noviembre de 2026 (hora de Bolivia).
En esa fecha la aplicación estaba en `feat/backend-auth` (ya fusionada en `main`); ver la actualización del 4 de diciembre.

## Resultado

El prototipo integra acceso, cuentas, catálogos, recepción, inventario, FEFO, programación y entrega,
evidencias, revisión administrativa, informes y trazabilidad. Las operaciones documentales no repiten
los movimientos físicos. El [plan de entrega](05-plan-entrega.md) registra las seis etapas completadas.

| Comprobación | Resultado observado |
| --- | --- |
| `npm test` | 71 pruebas aprobadas: 52 de aplicación y 19 de migración. |
| `npm run test:integration` | 43 escenarios aprobados: 10 de registros, 15 de inventario, 14 de documentos y 4 del recorrido final. El ejecutor cuenta 47 pruebas con los cuatro contenedores. |
| `npm run lint` | Sin errores. |
| `npm run typecheck` | Sin errores. |
| `npm run build` | Compilación optimizada completa, con las páginas y rutas de informes y trazabilidad. |
| Revisión final de cálculos | Cuatro pruebas locales de informes y el recorrido de integración repetidos después del ajuste de sus consultas. |
| Lectura sobre la base del proyecto | 14 consultas por cuenta, dos rutas sin sesión rechazadas y huella de colecciones de negocio/archivos conservada antes y después. |
| Interfaz | Inspección en Chrome de escritorio y emulación móvil de 393 × 852: informes, trazabilidad y ficha de entrega con evidencias. |
| Word | Documento de 16 páginas revisado visualmente; estructura y portada conservadas. Exportación con Word a PDF y renderizado de páginas con Poppler. |
| Diagrama | XML validado, identificadores y referencias coherentes, campos legibles y conexiones principales sin atravesar etiquetas. |

## Actualización del 4 de diciembre de 2026

Después de la presentación preliminar se repitieron las comprobaciones sobre la rama `feat/interfaz-saas`.

| Comprobación | Resultado observado |
| --- | --- |
| `npm test` | 82 pruebas aprobadas: 63 de aplicación (incluye el buscador por código) y 19 de migración. Se retiraron las 3 del recorrido GPS. |
| `npm run lint` | Sin errores ni advertencias. |
| `npm run typecheck` | Sin errores. |
| `npm run build` | Compilación optimizada completa, incluida la ruta nueva `/ir`. |
| `scripts/auditar-bd.ts` | Las 32 reglas del diseño se cumplen sobre `bab_donaciones`. |
| `npm run copia` | 11 colecciones copiadas (incluye GridFS) y prueba de lectura superada en todas. |
| Interfaz | Capturas con Chrome a 1440 × 900 y 390 × 844: informes, inventario con bodega isométrica y buscador. |
| `npm run test:integration` | 48 pruebas aprobadas en una base temporal aislada (no escribe en `bab_donaciones`), incluidas cuatro recepciones simultáneas. |

Al repetir la integración aparecieron 15 fallas. Doce eran pruebas desactualizadas: desde el 1 de diciembre
confirmar una entrega exige transporte y firma, y las pruebas no los enviaban. Las otras tres revelaron un
**error real de permisos**: al permitir que coordinación administre cuentas de voluntariado (commit `9938797`),
el mismo permiso dejó a coordinación aprobar u observar expedientes, reabrirlos y registrar ajustes por la API,
aunque la interfaz no mostraba esos botones. Se separó un permiso «administracion» solo para administración
(`src/lib/transacciones.ts`) y se usa en esas tres acciones. Se revisaron los datos: todas las revisiones y
ajustes existentes los hizo una cuenta de administración.

Las pruebas de integración utilizan transacciones, validadores e índices reales y originales en GridFS.
Crean bases `bab_test_<identificador>` independientes, y sus colecciones se retiraron al finalizar.
No se ejecutó el seed ni una nueva migración sobre `bab_donaciones`; tampoco se reiniciaron contraseñas.
Las pantallas se inspeccionaron con la sesión existente; las escrituras completas se probaron mediante
servicios de integración, no mediante un recorrido automatizado de clics en el navegador.

### Ubicación retirada y revisión de donaciones

A pedido de Matias se quitó el recorrido GPS de la entrega (botón «Iniciar viaje», permiso de ubicación,
mapa en la trazabilidad y en el acta). La colección `recorridos` de Atlas conserva su único documento.

Después se revisó el módulo de donaciones de punta a punta. Una lectura sobre `bab_donaciones` comprobó en
las 8 recepciones el formato y el año del código, la fecha, los lotes, un movimiento de recepción por lote con
la misma cantidad, unidad y fecha, las zonas obligatorias, el saldo por movimientos, el peso total, los
archivos vinculados y el donante: no hubo inconsistencias. Se corrigió lo siguiente:

- Dos recepciones simultáneas podían calcular el mismo correlativo y la segunda recibía un mensaje equivocado
  («El correo o la versión ya existen»). Ahora se reintenta con el número siguiente.
- Una recepción con más de un año de antigüedad se rechaza: casi siempre es un error al escribir el año, que
  además crearía un código `DON-` de otro año.
- En el formulario, la zona se ajusta sola al elegir «limpieza» (Z4) o «refrigerado» (Z3), en lugar de que el
  servidor rechace el envío al final.
- El resumen lateral ya no muestra un lote después de quitarlo.

### Consulta de donaciones para coordinación y mejoras de diseño

Kiara aprobó que coordinación **consulte todas las recepciones**: en la trazabilidad ya ve el donante de cada
lote. Modificar una recepción ajena (subir o retirar evidencias, corregir, presentarla) sigue reservado a quien la
registró y a administración; la ficha muestra «Solo consulta». Lo cubren una prueba unitaria y una de integración.

Mejoras tomadas de los videos de referencia, con los colores del BAB:

| Mejora | Dónde | Video |
| --- | --- | --- |
| Bodega viva: indicadores arriba, ficha del lote al tocar una caja y muelle con un camión por entrega programada para hoy o atrasada | Inventario | 3 |
| Ilustración propia por producto (arroz, leche, pan, manzana, detergente…) en un recuadro del color de su categoría | Inventario, fichas, Resumen | 4 y 6 |
| Antes y después del objetivo 4: carpeta compartida frente a la plataforma, con una barra para comparar; los tiempos dicen «Por medir» hasta que se midan | Trazabilidad | 5 |
| Las letras del código se mezclan un instante al abrir un expediente (no se anima con «reducir movimiento») | Fichas y trazabilidad | 9 |
| Un solo ritmo vertical: 20 px entre bloques en todas las pantallas (antes había 0, 2, 14, 16, 18, 23 y 24) | Toda la app | 2 y 5 |
| Tarima con cajas, saco y camión del BAB en 3D isométrico, dibujados en SVG | Inicio de sesión | 7 |

Blender no estaba abierto en esta computadora, así que los objetos 3D se modelaron como polígonos en SVG.
Se recorrieron 46 pantallas y fichas con Chrome, en escritorio y celular, sin errores de consola.

## Recorrido probado

1. Registrar un aportante ocasional sin convenio y recibir 200 bolsas.
2. Subir una fotografía, enviar a revisión, observar, corregir y aprobar la recepción.
3. Reservar 100 bolsas y rechazar otras 120 porque solo quedan 100 libres.
4. Confirmar 80, liberar el remanente y repetir la solicitud sin duplicar la salida.
5. Documentar y aprobar la entrega; consultar su trazabilidad y comprobar el alcance de otras cuentas.
6. Registrar una devolución de 10 al día siguiente: salida original 80, neta 70 y saldo físico 130.
7. Comprobar que la devolución no inventa peso ni cambia la aprobación del hecho original;
   los informes la atribuyen a la operación de origen y una cuenta inactiva pierde acceso.

El comando reproducible y el guion de clase están en [la demostración](12-demostracion.md).

## Documentación entregada

- [Manual de usuario](10-manual-usuario.md) y [manual técnico](11-manual-tecnico.md).
- [Cálculos y alcance de informes](09-informes-y-trazabilidad.md).
- [Diseño Word](modelo/Diseno_BD_BAB.docx), [diccionario](modelo/diccionario.md) y [diagrama editable](modelo/relaciones.drawio).
- Contrato API y guías de acceso, registros, inventario y evidencias actualizados.

El archivo principal `3_Diseno_BD_corregido.docx`, situado fuera de la carpeta del repositorio,
se actualizó en el mismo archivo. Su copia versionada coincide con él. El perfil académico no fue
reescrito en esta etapa: se contrastaron su hipótesis y sus límites con el alcance implementado.

## Límites del cierre

Es una entrega del prototipo local, sin despliegue público ni fusión automática hacia `main`.
No acredita los procedimientos internos del BAB. No incluye exportación de informes, avisos externos,
personas únicas, gestión de congelados ni capacidades inventadas para las zonas de bodega.
Los informes presentan operaciones de un período con sus correcciones actuales; no reconstruyen cierres pasados.
La recuperación completa de un respaldo de producción y las pruebas de carga de gran volumen quedan
fuera de esta verificación. Los límites de consulta y de archivos se documentan en los manuales.
