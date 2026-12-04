# Etapa 7: interfaz, índices y caso de demostración

Actualizado el 29 de noviembre de 2026. Rama `feat/interfaz-saas`, sobre `feat/backend-auth`.
Esta etapa no cambia la API, las reglas de negocio ni los validadores de la base.

## Interfaz

| Pantalla | Cambio |
| --- | --- |
| Todas | Estilos en `src/app/tema.css`, cargado después de `globals.css`. Menú lateral con los colores del BAB, íconos SVG propios (`src/components/iconos.tsx`), fuentes Onest y DM Serif Display (reemplazadas el 4 de diciembre por Bricolage Grotesque e IBM Plex Mono en `identidad.css`). Para volver al diseño anterior se quita el import de `tema.css` en `src/app/layout.tsx`. |
| Inicio de sesión | Mostrar u ocultar contraseña, validación por campo, aviso de Bloq Mayús, estados de envío y animación del recorrido (recepción, lotes, entrega, evidencia). |
| Resumen | Cuatro indicadores, actividad de seis meses, estado documental, próximos vencimientos, lotes por zona y aviso de lotes vencidos con saldo. Consultas de solo lectura en `src/lib/panel.ts`, con el mismo alcance por rol que el resto de la aplicación. |
| Fichas de donación y entrega | Avance del expediente por pasos (`src/components/operaciones/progreso.tsx`) e historial como línea de tiempo. |
| Ficha del lote | Recibido, en bodega, reservado y libre, con una barra de distribución. |
| Mi cuenta | Encabezado con iniciales, nombre y rol. |
| Formularios | Centrados, por pasos y con la barra de acciones fija. |
| Carga | Esqueleto con el marco de la aplicación (`src/app/loading.tsx`). |
| Teléfono | Las listas de operaciones e inventario se muestran como tarjetas con etiquetas. |

## Índices y medición

`scripts/medir-consultas.ts` ejecuta `explain("executionStats")` sobre las cinco consultas de la
trazabilidad y las del panel, y mide la trazabilidad completa diez veces. Es de solo lectura y guarda
el resultado en `.runtime/medicion-consultas.json`.

```powershell
npx tsx scripts/medir-consultas.ts            # entrega ENT-2026-0024 por defecto
npx tsx scripts/medir-consultas.ts ENT-2026-0025
```

`scripts/crear-indices.ts` crea cuatro índices con el prefijo `bab_v3_`. Si ya existen con la misma
definición, MongoDB no hace nada. Ya están creados en `bab_donaciones` (28 de noviembre de 2026).

| Colección | Índice | Consulta que atiende |
| --- | --- | --- |
| movimientos | `{ origenId: 1 }` | Trazabilidad, paso 5: correcciones y devoluciones de una salida |
| lotes | `{ fechaVencimiento: 1, codigo: 1 }` | Lotes por vencer y orden FEFO |
| donaciones | `{ fechaRecepcion: 1 }` | Actividad del panel e informes por período |
| entregas | `{ fechaEntrega: 1 }` | Actividad del panel e informes por período |

Resultado medido sobre la entrega ENT-2026-0024:

| Consulta | Antes | Después |
| --- | --- | --- |
| Correcciones por `origenId` | COLLSCAN, 14 examinados, 0 devueltos | IXSCAN, 0 examinados, 0 devueltos |
| Lotes por vencer | COLLSCAN, 8 examinados, 3 devueltos | IXSCAN, 3 examinados, 3 devueltos |
| Donaciones por fecha | COLLSCAN, 7 examinados, 7 devueltos | IXSCAN, 7 examinados, 7 devueltos |
| Trazabilidad completa desde la PC | 843 ms promedio | 822 ms promedio |

Las nueve consultas medidas usan índice. El tiempo en el servidor es de 0 a 1 ms; los ~820 ms de la
trazabilidad son latencia de red hacia el clúster (cinco viajes de ida y vuelta de unos 170 ms).
El índice `{ zona, estado, fechaVencimiento }` existente no sirve para "por vencer" porque esa consulta
no filtra por `zona` (regla del prefijo); sigue atendiendo al inventario filtrado por zona.

**Pendiente:** incorporar los índices `bab_v3_*` a `db/migraciones/modelo-v2.cjs` o a una migración V3,
para que una base nueva los tenga sin ejecutar el script.

## Caso de demostración en `bab_donaciones`

Datos ficticios, cargados desde la aplicación el 28 de noviembre de 2026.

- **DON-2026-0030**: foto de prueba vinculada al lote L-0018, enviada y aprobada. Estado `completada`.
- **ENT-2026-0024**: foto y acta en PDF de prueba, enviada y aprobada. Estado `completada`. Su
  trazabilidad recorre la entrega, el lote y la donación de origen.
- **L-0003** (vencido el 10 de octubre): merma de 24 unidades con motivo. Saldo 0, conciliado.
- **Convenios** CONV-001 v1, CONV-001 v2 y CONV-002 v1: un PDF de prueba por versión.
- Tres archivos de prueba quedaron como evidencias retiradas, con motivo, en el historial.

GridFS quedó con 9 documentos en `fs.files`. Las imágenes y los PDF de prueba están en
`.runtime/evidencias-prueba/`, fuera de Git; todos dicen "documento de prueba" o "imagen de prueba".

## Administración

`scripts/restablecer-admin.ts` pone una contraseña nueva a `admin.demo@example.com`, cierra sus
sesiones y reinicia el límite de intentos. Exige entre 15 y 128 caracteres, igual que la aplicación.

```powershell
npx tsx scripts/restablecer-admin.ts "frase de quince o más caracteres"
```

## Verificación

| Comprobación | Resultado (28 de noviembre de 2026) |
| --- | --- |
| `npm test` | 71 pruebas aprobadas (52 de aplicación y 19 de migración) |
| `npm run build` | Compilación sin errores |
| `npm run typecheck` y `npm run lint` | Sin errores, también después de los cambios del 29 de noviembre |
| Revisión visual | Login, resumen, listas, fichas, trazabilidad, informes, catálogos y formulario de recepción en Chrome. Los cambios del 29 de noviembre (avance, ficha del lote, Mi cuenta y tarjetas en teléfono) se revisaron con una maqueta de los mismos estilos; falta verlos en la aplicación con sesión iniciada. |

## Seguridad antes de publicar

- Cambiar la contraseña del usuario de base de datos de Atlas y la de la cuenta administradora.
- Dejar en Network Access de Atlas solo las IP necesarias.
- No subir `.env.local` ni `.runtime/`.
