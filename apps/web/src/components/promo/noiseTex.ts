/**
 * Гладкая текстура шума для WebGL-сцен промо.
 * Шум считаем один раз на JS, а шейдер только читает текстуру: на части видеокарт
 * шум, посчитанный прямо в шейдере, рассыпается «квадратами» (неточная математика).
 * Период — 16 единиц шума (в шейдере: texture2D(uNoise, q / 16.0)), повторяется без шва.
 */
export const NOISE_GLSL = `
uniform sampler2D uNoise;
float vnoise(vec2 q) { return texture2D(uNoise, q / 16.0).r; }
`;

export function noiseTexture(gl: WebGLRenderingContext, unit = 1): WebGLTexture | null {
  const N = 512;
  const C = 16;
  const S = N / C;
  // детерминированный генератор — картинка одинакова при каждом открытии
  let seed = 20260707;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const grid = new Float32Array(C * C);
  for (let i = 0; i < grid.length; i++) grid[i] = rnd();
  const data = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) {
    const gy = y / S;
    const y0 = Math.floor(gy);
    let fy = gy - y0;
    fy = fy * fy * (3 - 2 * fy);
    const r0 = y0 * C;
    const r1 = ((y0 + 1) % C) * C;
    for (let x = 0; x < N; x++) {
      const gx = x / S;
      const x0 = Math.floor(gx);
      let fx = gx - x0;
      fx = fx * fx * (3 - 2 * fx);
      const x1 = (x0 + 1) % C;
      const a = grid[r0 + x0] + (grid[r0 + x1] - grid[r0 + x0]) * fx;
      const b = grid[r1 + x0] + (grid[r1 + x1] - grid[r1 + x0]) * fx;
      data[y * N + x] = Math.round((a + (b - a) * fy) * 255);
    }
  }
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, N, N, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.activeTexture(gl.TEXTURE0);
  return tex;
}
