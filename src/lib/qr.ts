/**
 * Generador de códigos QR sin librerías (modo bytes, corrección de errores nivel M, versiones 1 a 10).
 * Alcanza para direcciones web de hasta unos 210 caracteres.
 * Devuelve una matriz de módulos: true = cuadro oscuro.
 */

// Para cada versión (1 a 10): bytes de corrección por bloque y los bloques [cantidad, bytes de datos].
const VERSIONES: { ec: number; bloques: [number, number][]; alineacion: number[] }[] = [
  { ec: 10, bloques: [[1, 16]], alineacion: [] },
  { ec: 16, bloques: [[1, 28]], alineacion: [6, 18] },
  { ec: 26, bloques: [[1, 44]], alineacion: [6, 22] },
  { ec: 18, bloques: [[2, 32]], alineacion: [6, 26] },
  { ec: 24, bloques: [[2, 43]], alineacion: [6, 30] },
  { ec: 16, bloques: [[4, 27]], alineacion: [6, 34] },
  { ec: 18, bloques: [[4, 31]], alineacion: [6, 22, 38] },
  { ec: 22, bloques: [[2, 38], [2, 39]], alineacion: [6, 24, 42] },
  { ec: 22, bloques: [[3, 36], [2, 37]], alineacion: [6, 26, 46] },
  { ec: 26, bloques: [[4, 43], [1, 44]], alineacion: [6, 28, 50] }
];

// ---------- Aritmética de Reed-Solomon (campo de 256 elementos) ----------
const EXP: number[] = [], LOG: number[] = new Array(256).fill(0);
{ let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; }
const multiplicar = (a: number, b: number) => a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
function restoReedSolomon(datos: number[], grado: number) {
  let gen = [1];
  for (let i = 0; i < grado; i++) {
    const sig = new Array(gen.length + 1).fill(0);
    gen.forEach((c, j) => { sig[j] ^= c; sig[j + 1] ^= multiplicar(c, EXP[i]); });
    gen = sig;
  }
  const resto = new Array(grado).fill(0);
  for (const d of datos) {
    const f = d ^ resto.shift()!; resto.push(0);
    for (let i = 0; i < grado; i++) resto[i] ^= multiplicar(gen[i + 1], f);
  }
  return resto;
}

// ---------- Bits ----------
function bitsDatos(bytes: number[], version: number) {
  const bits: number[] = [];
  const poner = (valor: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((valor >>> i) & 1); };
  poner(0b0100, 4); poner(bytes.length, version >= 10 ? 16 : 8);
  bytes.forEach(b => poner(b, 8));
  return { bits, poner };
}
function bchFormato(datos5: number) { let r = datos5 << 10; for (let i = 14; i >= 10; i--) if ((r >>> i) & 1) r ^= 0x537 << (i - 10); return ((datos5 << 10) | r) ^ 0x5412; }
function bchVersion(v: number) { let r = v << 12; for (let i = 17; i >= 12; i--) if ((r >>> i) & 1) r ^= 0x1f25 << (i - 12); return (v << 12) | r; }

export function crearQR(texto: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(texto)];
  let version = 0;
  for (let v = 1; v <= 10; v++) {
    const capacidad = VERSIONES[v - 1].bloques.reduce((s, [n, d]) => s + n * d, 0);
    if (4 + (v >= 10 ? 16 : 8) + bytes.length * 8 <= capacidad * 8) { version = v; break; }
  }
  if (!version) throw new Error("El texto es demasiado largo para el código QR.");
  const info = VERSIONES[version - 1];
  const totalDatos = info.bloques.reduce((s, [n, d]) => s + n * d, 0);

  // Datos: cabecera, bytes, terminador y relleno.
  const { bits, poner } = bitsDatos(bytes, version);
  poner(0, Math.min(4, totalDatos * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let relleno = 0xec; bits.length < totalDatos * 8; relleno ^= 0xec ^ 0x11) poner(relleno, 8);
  const palabras: number[] = [];
  for (let i = 0; i < bits.length; i += 8) palabras.push(parseInt(bits.slice(i, i + 8).join(""), 2));

  // Bloques con su corrección de errores, entrelazados.
  const bloques: { datos: number[]; ec: number[] }[] = [];
  let pos = 0;
  for (const [n, d] of info.bloques) for (let i = 0; i < n; i++) {
    const datos = palabras.slice(pos, pos + d); pos += d;
    bloques.push({ datos, ec: restoReedSolomon(datos, info.ec) });
  }
  const final: number[] = [];
  const maxDatos = Math.max(...bloques.map(b => b.datos.length));
  for (let i = 0; i < maxDatos; i++) for (const b of bloques) if (i < b.datos.length) final.push(b.datos[i]);
  for (let i = 0; i < info.ec; i++) for (const b of bloques) final.push(b.ec[i]);
  const flujo: number[] = [];
  for (const w of final) for (let i = 7; i >= 0; i--) flujo.push((w >>> i) & 1);

  // Matriz y patrones fijos.
  const n = 17 + 4 * version;
  const m: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));
  const fijo: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));
  const poner2 = (x: number, y: number, v: boolean) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = v; fijo[y][x] = true; } };
  const buscador = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      poner2(cx + dx, cy + dy, d !== 2 && d !== 4);
    }
  };
  buscador(3, 3); buscador(n - 4, 3); buscador(3, n - 4);
  for (let i = 0; i < n; i++) { if (!fijo[6][i]) poner2(i, 6, i % 2 === 0); if (!fijo[i][6]) poner2(6, i, i % 2 === 0); }
  const al = info.alineacion;
  for (const cy of al) for (const cx of al) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === al[al.length - 1]) || (cy === 6 && cx === al[al.length - 1])) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poner2(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // Zonas reservadas para el formato (y la versión).
  for (let i = 0; i < 9; i++) if (i !== 6) { poner2(8, i, false); poner2(i, 8, false); } // la fila 6 es del patrón de temporización
  for (let i = 0; i < 8; i++) { poner2(n - 1 - i, 8, false); poner2(8, n - 1 - i, false); }
  poner2(8, n - 8, true); // módulo oscuro
  if (version >= 7) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { poner2(n - 11 + j, i, false); poner2(i, n - 11 + j, false); }

  // Colocar los datos en zigzag, de derecha a izquierda.
  const colocar = (mascara: number) => {
    const r = m.map(f => [...f]);
    let k = 0, arriba = true;
    for (let x = n - 1; x >= 1; x -= 2) {
      if (x === 6) x = 5;
      for (let paso = 0; paso < n; paso++) {
        const y = arriba ? n - 1 - paso : paso;
        for (let c = 0; c < 2; c++) {
          const xx = x - c;
          if (fijo[y][xx]) continue;
          let bit = k < flujo.length ? flujo[k] === 1 : false; k++;
          const cond = [(xx + y) % 2 === 0, y % 2 === 0, xx % 3 === 0, (xx + y) % 3 === 0, (Math.floor(y / 2) + Math.floor(xx / 3)) % 2 === 0,
            (xx * y) % 2 + (xx * y) % 3 === 0, ((xx * y) % 2 + (xx * y) % 3) % 2 === 0, ((xx + y) % 2 + (xx * y) % 3) % 2 === 0][mascara];
          if (cond) bit = !bit;
          r[y][xx] = bit;
        }
      }
      arriba = !arriba;
    }
    // Formato (nivel M = 00) y versión.
    const f = bchFormato((0b00 << 3) | mascara);
    const bit = (i: number) => ((f >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) r[i][8] = bit(i);
    r[7][8] = bit(6); r[8][8] = bit(7); r[8][7] = bit(8);
    for (let i = 9; i < 15; i++) r[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++) r[8][n - 1 - i] = bit(i);
    for (let i = 8; i < 15; i++) r[n - 15 + i][8] = bit(i);
    r[n - 8][8] = true;
    if (version >= 7) { const v = bchVersion(version); for (let i = 0; i < 18; i++) { const b = ((v >>> i) & 1) === 1, a = Math.floor(i / 3), c = i % 3 + n - 11; r[a][c] = b; r[c][a] = b; } }
    return r;
  };

  // Elegir la máscara con menor penalización.
  const penalizacion = (r: boolean[][]) => {
    let p = 0;
    for (let y = 0; y < n; y++) for (const lin of [r[y], r.map(f => f[y])]) {
      let corrida = 1;
      for (let i = 1; i < n; i++) { if (lin[i] === lin[i - 1]) { corrida++; if (corrida === 5) p += 3; else if (corrida > 5) p++; } else corrida = 1; }
    }
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) if (r[y][x] === r[y][x + 1] && r[y][x] === r[y + 1][x] && r[y][x] === r[y + 1][x + 1]) p += 3;
    const patron = [true, false, true, true, true, false, true];
    for (let y = 0; y < n; y++) for (let x = 0; x + 6 < n; x++) for (const lin of [r[y], r.map(f => f[y])]) {
      if (patron.every((v, i) => lin[x + i] === v)) {
        const antes = [1, 2, 3, 4].every(i => x - i >= 0 && !lin[x - i]), despues = [1, 2, 3, 4].every(i => x + 6 + i < n && !lin[x + 6 + i]);
        if (antes || despues) p += 40;
      }
    }
    const oscuros = r.flat().filter(Boolean).length;
    return p + Math.floor(Math.abs(oscuros * 20 - n * n * 10) / (n * n)) * 10;
  };
  let mejor = colocar(0), mejorP = penalizacion(mejor);
  for (let k = 1; k < 8; k++) { const r = colocar(k), p = penalizacion(r); if (p < mejorP) { mejor = r; mejorP = p; } }
  return mejor;
}
