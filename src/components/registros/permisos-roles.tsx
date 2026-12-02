/** Matriz de permisos tal como los aplica el servidor (autorizarEscritura, puedeGestionar y alcanceOperaciones). */
const FILAS: [string, boolean | string, boolean | string, boolean | string][] = [
  ["Registrar donaciones y sus lotes", true, true, true],
  ["Subir fotos y documentos a sus expedientes", true, true, true],
  ["Confirmar entregas asignadas, con placa, firma y GPS", true, true, true],
  ["Consultar inventario, movimientos y trazabilidad", true, true, true],
  ["Ver donaciones y entregas", "Las propias y asignadas", "Entregas de todo el equipo", "Todas"],
  ["Programar, modificar y cancelar entregas", false, true, true],
  ["Registrar donantes nuevos", true, true, true],
  ["Registrar mermas y devoluciones", false, true, true],
  ["Gestionar organizaciones y convenios", false, true, true],
  ["Corregir cantidades con ajustes de inventario", false, false, true],
  ["Aprobar u observar expedientes", false, false, true],
  ["Crear cuentas y cambiar roles", false, false, true]
];
const celda = (v: boolean | string) => typeof v === "string" ? <span className="permiso-texto">{v}</span>
  : v ? <span className="permiso-si" aria-label="Sí">✓</span> : <span className="permiso-no" aria-label="No">—</span>;
export function PermisosRoles() {
  return <section className="panel-card permisos-roles" aria-labelledby="permisos-titulo">
    <h2 id="permisos-titulo">Qué puede hacer cada rol</h2>
    <p className="section-sub">El servidor comprueba el rol en cada operación; ocultar un botón no es lo que protege los datos.</p>
    <div className="table-scroll"><table className="operations-table"><thead><tr><th scope="col">Acción</th>
      <th scope="col" className="rol-col voluntario">Voluntariado</th><th scope="col" className="rol-col coordinador">Coordinación</th><th scope="col" className="rol-col administrador">Administración</th></tr></thead>
      <tbody>{FILAS.map(([accion, v, c, a]) => <tr key={accion}><th scope="row">{accion}</th><td>{celda(v)}</td><td>{celda(c)}</td><td>{celda(a)}</td></tr>)}</tbody></table></div>
  </section>;
}
