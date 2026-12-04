# Traspaso del trabajo: qué se hizo y qué falta

Actualizado: 4 de diciembre de 2026 (Bolivia). La presentación preliminar fue el 2 de diciembre.
**Entrega y presentación final: 18 de diciembre.**

Este documento es para quien continúe el trabajo (por ejemplo, otra cuenta de Claude o un integrante del equipo).
Léelo completo antes de tocar el código.

---

## 1. Antes de empezar: conectarse a MongoDB Atlas

La aplicación y todos los scripts necesitan la base de datos. **Sin conexión a Mongo no se puede continuar.**

1. La cadena de conexión está en el archivo `.env.local` de la carpeta del proyecto (variables `MONGODB_URI` y `MONGODB_DB=bab_donaciones`).
   **Nunca** se copia al chat, a documentos ni a Git. Si falta el archivo, pídesela a Keyra o a Matias por un canal privado.
2. Atlas solo acepta redes autorizadas. Si aparece `SSL alert number 80` o un error de conexión, entra a Atlas →
   organización «Nana's Org» → Cluster0 → **Security › Network Access (IP Access List)** y agrega la IP actual.
3. Probar la conexión (solo lectura, no cambia nada):
   ```
   npx tsx scripts/auditar-bd.ts
   ```
   Debe mostrar las reglas del diseño y «Todas las reglas revisadas se cumplen».
4. Levantar la app: `npm run dev` y abrir http://127.0.0.1:3000.

**Contraseñas.** Las de Atlas y de las tres cuentas se van a cambiar después (al terminar el proyecto),
pero **ahora la prioridad es avanzar**: usa las actuales. Nadie debe escribirlas en el chat ni en archivos;
si hace falta una nueva, se pone con `npx tsx scripts/cuentas-reales.ts` (la pide en la terminal).

### Reglas que no se rompen
- **No ejecutar `db/seed.js`**: borra las colecciones.
- No borrar colecciones ni documentos sin preguntar al equipo.
- Los movimientos de inventario son inmutables: un error se corrige con otro movimiento.
- No subir `.env.local`, `evaluacion/` ni `.runtime/` a Git (ya están en `.gitignore`).

---

## 2. Dónde está todo

| Qué | Dónde |
|---|---|
| Repositorio | github.com/MatiasVillafuerte/BancoAlimentosBOB |
| Rama de trabajo | `feat/interfaz-saas` → PR hacia `main` (el PR #11 ya se fusionó en `main`; `feat/backend-auth` quedó atrás). |
| Copia local de Keyra | `C:\Users\LENOVO\Desktop\BancoAlimentosBOB` |
| Base de datos | Atlas, Cluster0, base `bab_donaciones` (+ archivos en GridFS `fs.files` / `fs.chunks`) |
| Diseño de la BD | `docs/Diseno_BD_Final_BAB_v4.docx` (la v2 y la v3 se conservan como historial) |
| Presentación preliminar | https://claude.ai/artifact/VcAxtSELtepGUZmjG88emB |
| Presentación final | `docs/Presentacion_final_BAB.pptx` (15 diapositivas, notas del orador con quién presenta cada una) |
| Guion, preguntas probables y mejoras | https://claude.ai/artifact/1DcPHSfgWUqBASJQ7Hvewd |
| Informe final (borrador) | https://claude.ai/artifact/F2hCEXkg2P7Bu4c2mLigms |
| Planilla de medición (objetivo 4) | https://claude.ai/artifact/KYVyqj86EFzf3MhNozVYo6 |
| Diseño inicial de pantallas (referencia) | archivo «Banco de Alimentos · Avance de diseño» (15 pantallas) |

### Cuentas (correos; las contraseñas no se escriben aquí)
| Rol | Correo |
|---|---|
| Administración | felipezkeyra@gmail.com |
| Coordinación | keyrafelipez3@gmail.com |
| Voluntariado | fla0037377@est.univalle.edu |

Verificación en dos pasos (TOTP) disponible en «Mi cuenta»; se activa con el teléfono de cada persona.

---

## 3. Tecnología
Next.js 16 + React 19 + TypeScript, driver MongoDB 7, Atlas M0, GridFS, Argon2id, zod, sharp, pdf-lib.
Estilos: `src/app/globals.css` → `tema.css` → `marca.css` (identidad «Aguayo»: rojo #C02126, vino #5c0d12,
maíz #f2b33d, verde quinua #1f8a5b, lago #1e5fa8, lila #6b5ca5) y `identidad.css`, cargado al final: Bricolage Grotesque
para textos, IBM Plex Mono para códigos y cifras, fondo con cuadrícula fina y palabra clave resaltada en los títulos.

Comprobar tipos (rápido, no necesita Mongo): `npx tsc --noEmit -p .`
Pruebas sin Atlas: `npm test` (las de `tests/integration` necesitan Mongo).

---

## 4. Lo que se hizo (todo funcionando)

### Base y seguridad (antes de esta sesión)
- Modelo v2 con validadores `$jsonSchema`, transacciones, `claveOperacion` (idempotencia), movimientos inmutables.
- Auditoría 32/32 reglas (`scripts/auditar-bd.ts`), prueba de la semana 3 cumplida (lote L-0017 con dos entregas).
- Contraseñas Argon2id con política (8+ caracteres, letra, número, símbolo) y verificación en dos pasos TOTP.
- Códigos correlativos (`src/lib/codigos.ts`, `scripts/renumerar-codigos.ts` ya ejecutado).

### Sesión del 1 de diciembre (en orden)
1. **Transporte y placa** al confirmar una entrega: tipo (camioneta, auto, moto, camión, a pie, otro),
   placa boliviana validada (`^\d{3,4}[A-Z]{3}$`) y conductor. `src/lib/inventario/modelo.ts` (`transporteSchema`).
2. **Firma de quien recibe**: recuadro para firmar (`src/components/inventario/pad-firma.tsx`); se guarda como PNG
   dentro de la entrega (`firmaRecepcion` con sha256). Imagen en `GET /api/entregas/[id]/firma`.
3. **Formularios por pasos**: confirmar entrega (Entrega → Productos → Transporte → Firma) y registrar donación
   (Origen → Productos → Confirmar, con resumen lateral). Componente `src/components/pasos.tsx`.
4. **Búsqueda por foto** (`/busqueda`): huella visual dHash de 64 bits al subir cada foto (`metadata.huellaVisual`),
   comparación por distancia de Hamming. Fotos antiguas indexadas con `scripts/indexar-fotos.ts --aplicar` (hecho).
   Encuentra la misma foto o una muy parecida; no reconoce el producto en una foto distinta.
5. **Trazabilidad**: sección «Salida y llegada» (bodega → transporte → organización con firma) y mapa del recorrido.
6. **Recorrido GPS** (`src/lib/recorridos/*`, `src/components/recorridos/*`): botón «Iniciar viaje y grabar GPS» en la
   entrega, puntos cada 10–20 s a la colección `recorridos`, mapa de calles OpenStreetMap sin bibliotecas.
   Requiere HTTPS en el celular (en 127.0.0.1 funciona). `next.config.ts` permite `geolocation=(self)`.
7. **Acta de entrega en PDF** (`GET /api/entregas/[id]/comprobante`, `src/lib/inventario/comprobante.ts`).
8. **Aviso de vencimientos** (lotes que vencen en 7 días) en Resumen y Pendientes, con organización sugerida.
9. **Exportar a Excel** (.xlsx real generado sin dependencias, `src/lib/xlsx.ts`) en Donaciones, Entregas e Inventario.
10. **Modo celular**: botones grandes y barra de acciones fija en pantallas chicas (CSS al final de `marca.css`).
11. **Vista propia por rol**: color (admin rojo, coordinación azul, voluntariado verde), bloque «Mi trabajo»
    (`src/lib/mi-dia.ts`): bandeja de revisión / planificación semanal / tareas del día. Voluntariado no ve los gráficos.
12. **Del diseño inicial**: tabla de permisos por rol en Equipo; mapa de la bodega (4 zonas × 4 estantes) en Inventario; página **Movimientos** (kardex);
    página **Archivos** (galería filtrable); página **Trazabilidad** con buscador por código y **tiempo de la consulta en ms**;
    en el Resumen, franja de las **5 etapas del BAB** (Recolectar, Seleccionar, Distribuir, Acompañar, Informar),
    barras de días restantes (FEFO) y **Actividad reciente**.
13. Fichas sin huecos (tarjetas anchas), botón «Quitar foto» en la búsqueda.

---

### Sesiones del 2 al 4 de diciembre
14. Correcciones de la preliminar (donante en Registrar recepción) y diseño de la BD v4 con diagrama.
15. **Diseño** pedido por el docente («mejorar diseño e interfaz»), con los mismos colores del BAB: tipografía doble,
    códigos en monoespaciada, indicadores con el número grande, trazabilidad en pasos 01 → 04, confirmar entrega en
    ventana (hoja inferior en el celular), organizaciones con color por tipo, inicio de sesión con titular animado.
16. **Trazabilidad en una sola agregación** `$lookup` (539 ms frente a 1.776 ms paso a paso) y **QR en el acta PDF**.
17. **Informes**: kilos recibidos y entregados por mes, entregas por organización y el bloque
    **Kilos y personas atendidas** (atenciones por mes y kilos por atención).
18. **Buscador por código** en la barra superior (`/ir`, `interpretarCodigo` en `src/lib/codigos.ts`):
    acepta `DON-2026-0031` o `don 31`, `L-0022` o `L22`, `ENT-2026-0026` o `ent 26`, respetando el alcance de cada rol.
19. **Bodega isométrica** en Inventario (`src/components/inventario/bodega-isometrica.tsx`, SVG sin librerías):
    una caja por lote con saldo, del color de su vencimiento.
20. **Copia de seguridad** `npm run copia` con prueba de lectura por huella SHA-256 (ver manual técnico).
21. Índices creados, auditoría 32/32, `npm test` sin fallas, `eslint` limpio y `npm run build` correcto.
22. Revisión final: corregido un error de permisos (coordinación podía aprobar, reabrir y ajustar por la API) y
    actualizadas las pruebas de integración (47/47). Detalle en `docs/13-verificacion-final.md`.

---

## 5. Lo que falta hacer

### Solo lo pueden hacer Keyra y Matias
1. **Medir el objetivo 4** con cronómetro siguiendo `docs/15-evaluacion-objetivo-4.md` y llenar la diapositiva 12
   de la presentación. Las cifras no se inventan.
2. **Probar en un celular real** la entrega con firma, la ventana inferior y el GPS (requiere HTTPS o la red local).
3. **Abrir y fusionar el PR** `feat/interfaz-saas` → `main` en GitHub.
4. Recuperar la contraseña de la cuenta de voluntariado con `scripts/cuentas-reales.ts` (la pide en la terminal).
5. Ensayar la presentación con el guion (tiempos por persona en las notas del orador) y exportarla a PDF de respaldo.

### Mejoras opcionales que no se hicieron
- Fotos de producto por categoría (no se agregaron imágenes inventadas).
- PDF de agradecimiento para el donante, modo sin conexión y notificaciones.

### Después del 18 de diciembre
- Cambiar la contraseña de Atlas y las de las tres cuentas; quitar las IP viejas del Network Access.
