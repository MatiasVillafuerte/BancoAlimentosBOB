# Etapa 8 · Evaluación del objetivo 4: carpetas compartidas frente al prototipo

El perfil plantea la hipótesis de que registrar cada salida vinculada a lotes y comprobantes reduce el tiempo de búsqueda y los errores al explicar un saldo. Se evalúa resolviendo **los mismos casos simulados** de dos formas y comparando **tiempo** y **aciertos**:

- **Carpetas:** la carpeta `evaluacion/carpeta-compartida/`, con planillas CSV (se abren en Excel) y carpetas de fotos y PDF. Es como trabajaría un banco sin sistema.
- **Prototipo:** la aplicación en `http://127.0.0.1:3000`.

Las dos formas tienen exactamente los mismos datos, porque la carpeta se genera desde Atlas.

## 1. Preparar

```powershell
npx tsx scripts/preparar-evaluacion.ts
```

Crea la carpeta compartida y `evaluacion/respuestas.md`. La carpeta `evaluacion/` no se sube a Git. **Quien resuelve no debe ver `respuestas.md`.**

## 2. Casos simulados

| # | Pregunta | Qué se debe encontrar |
|---|---|---|
| 1 | ¿De qué donante, recepción y convenio salió cada producto de la entrega ENT-2026-0024? | Por producto: lote, recepción, donante y versión del convenio |
| 2 | ¿Cuántas unidades del lote de yogur se pueden reservar hoy? | En bodega menos reservado, con su unidad |
| 3 | ¿Qué lotes vencen en los próximos 30 días y en qué zona están? | Lista de lotes con fecha y zona |
| 4 | Recupera el acta firmada en PDF de la entrega ENT-2026-0024 | El archivo correcto abierto en pantalla |
| 5 | ¿Cuántas cajas de leche se entregaron en total, descontando devoluciones? | Una cifra en cajas |
| 6 | ¿Qué donaciones siguen por documentar y quién registró cada una? | Lista de códigos con la persona |

## 3. Procedimiento

1. Cada integrante resuelve los seis casos **con carpetas** y luego **con el prototipo**. La otra persona toma el tiempo con el cronómetro del teléfono.
2. Después intercambian roles, como dice el plan de la semana 4.
3. El tiempo corre desde que se lee la pregunta hasta que se dice la respuesta.
4. Quien toma el tiempo compara con `respuestas.md`:
   - **Acierto:** la respuesta es completa y correcta.
   - **Parcial:** falta un dato, por ejemplo la versión del convenio.
   - **Error:** la respuesta es incorrecta o no se encontró en 3 minutos.
5. Cada resultado se anota en la planilla de medición.

Para que la comparación sea justa, conviene alternar el orden: en algunos casos empezar por carpetas y en otros por el prototipo. Así recordar la respuesta de la primera vez no favorece siempre al prototipo.

## 4. Qué reportar en el informe final

- Tiempo promedio por caso con carpetas y con el prototipo, y la diferencia en segundos y en porcentaje.
- Aciertos, parciales y errores de cada forma.
- En qué casos la diferencia fue mayor. Lo esperado es que sea en el 1, la consulta inversa, y en el 5, el saldo con devoluciones.
- **Límite:** son 2 personas y 6 casos con datos ficticios. Es una primera señal, no una prueba estadística, y las personas ya conocen el prototipo porque lo construyeron.
