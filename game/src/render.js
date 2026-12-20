// Hand-rolled WebGL renderer: one flat-shaded, fogged, sun-lit
// pipeline for terrain, forest, village, rings and the bomber.
// No library, no textures — colour and light carry the look.
import { SKY, clamp } from './config.js';

const VERT_FULL = `
attribute vec3 aPos; attribute vec3 aNorm; attribute vec3 aCol;
uniform mat4 uMVP; uniform mat4 uModel; uniform vec3 uCamPos;
varying vec3 vCol; varying vec3 vNorm; varying float vDist;
void main(){
  vec4 world = uModel * vec4(aPos,1.0);
  gl_Position = uMVP * vec4(aPos,1.0);
  vCol = aCol; vNorm = mat3(uModel) * aNorm;
  vDist = length(world.xyz - uCamPos);
}`;
const FRAG = `
precision mediump float;
varying vec3 vCol; varying vec3 vNorm; varying float vDist;
uniform vec3 uSun; uniform vec3 uFog; uniform float uFogNear; uniform float uFogFar;
uniform float uAlpha;
void main(){
  vec3 n = normalize(vNorm);
  float diff = max(dot(n, normalize(uSun)), 0.0);
  vec3 lit = vCol * (0.42 + 0.72 * diff);
  lit += vCol * vec3(0.10, 0.05, 0.0) * max(n.y, 0.0);
  float f = clamp((vDist - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  gl_FragColor = vec4(mix(lit, uFog, f * 0.88), uAlpha);
}`;

export function mat4Identity() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); }
export function mat4Multiply(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] +
                   a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
export function mat4Perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), o = new Float32Array(16);
  o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far);
  o[11] = -1; o[14] = 2 * far * near / (near - far);
  return o;
}
export function mat4LookAt(eye, center, up) {
  const z = norm3(sub3(eye, center)), x = norm3(cross3(up, z)), y = cross3(z, x);
  const o = mat4Identity();
  o[0] = x[0]; o[4] = x[1]; o[8] = x[2];
  o[1] = y[0]; o[5] = y[1]; o[9] = y[2];
  o[2] = z[0]; o[6] = z[1]; o[10] = z[2];
  o[12] = -dot3(x, eye); o[13] = -dot3(y, eye); o[14] = -dot3(z, eye);
  return o;
}
export function mat4Compose(x, y, z, yaw, pitch, roll, scale = 1) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  // R = Ry(yaw) * Rx(pitch) * Rz(roll), column-major.
  const o = new Float32Array(16);
  o[0] = (cy * cr + sy * sp * sr) * scale;
  o[1] = (cp * sr) * scale;
  o[2] = (-sy * cr + cy * sp * sr) * scale;
  o[4] = (-cy * sr + sy * sp * cr) * scale;
  o[5] = (cp * cr) * scale;
  o[6] = (sy * sr + cy * sp * cr) * scale;
  o[8] = (sy * cp) * scale;
  o[9] = (-sp) * scale;
  o[10] = (cy * cp) * scale;
  o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
  return o;
}
function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm3(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

// --- Geometry builder: coloured triangles with face normals. ---
export class Geo {
  constructor() { this.pos = []; this.norm = []; this.col = []; }
  tri(a, b, c, color) {
    const u = sub3(b, a), v = sub3(c, a);
    const n = norm3(cross3(u, v));
    for (const p of [a, b, c]) {
      this.pos.push(p[0], p[1], p[2]);
      this.norm.push(n[0], n[1], n[2]);
      this.col.push(color[0], color[1], color[2]);
    }
  }
  quad(a, b, c, d, color) { this.tri(a, b, c, color); this.tri(a, c, d, color); }
  // Axis-aligned box centred at (x,y,z), optionally yawed.
  box(x, y, z, w, h, d, color, yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const pt = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2, z0 = -d / 2, z1 = d / 2;
    this.quad(pt(x0, y1, z0), pt(x1, y1, z0), pt(x1, y1, z1), pt(x0, y1, z1), color);
    this.quad(pt(x0, y0, z1), pt(x1, y0, z1), pt(x1, y0, z0), pt(x0, y0, z0), color);
    this.quad(pt(x0, y0, z0), pt(x1, y0, z0), pt(x1, y1, z0), pt(x0, y1, z0), color);
    this.quad(pt(x1, y0, z1), pt(x0, y0, z1), pt(x0, y1, z1), pt(x1, y1, z1), color);
    this.quad(pt(x0, y0, z1), pt(x0, y0, z0), pt(x0, y1, z0), pt(x0, y1, z1), color);
    this.quad(pt(x1, y0, z0), pt(x1, y0, z1), pt(x1, y1, z1), pt(x1, y1, z0), color);
  }
  cone(x, y, z, r, h, color, sides = 7) {
    const top = [x, y + h, z];
    for (let i = 0; i < sides; i++) {
      const a0 = i / sides * Math.PI * 2, a1 = (i + 1) / sides * Math.PI * 2;
      this.tri([x + Math.cos(a0) * r, y, z + Math.sin(a0) * r],
               [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], top, color);
    }
  }
  cylinder(x, y, z, r, len, color, sides = 10) {
    // Axis along z (fuselage direction), capped both ends.
    for (let i = 0; i < sides; i++) {
      const a0 = i / sides * Math.PI * 2, a1 = (i + 1) / sides * Math.PI * 2;
      const p = (a, zz) => [x + Math.cos(a) * r, y + Math.sin(a) * r, z + zz];
      this.quad(p(a0, -len / 2), p(a1, -len / 2), p(a1, len / 2), p(a0, len / 2), color);
      this.tri([x, y, z - len / 2], p(a1, -len / 2), p(a0, -len / 2), color);
      this.tri([x, y, z + len / 2], p(a0, len / 2), p(a1, len / 2), color);
    }
  }
  get count() { return this.pos.length / 3; }
}

export class Renderer {
  constructor(canvas) {
    this.gl = canvas.getContext('webgl', { antialias: true, alpha: true });
    if (!this.gl) throw new Error('WebGL unavailable');
    const gl = this.gl;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    this.prog = gl.createProgram();
    gl.attachShader(this.prog, compile(gl.VERTEX_SHADER, VERT_FULL));
    gl.attachShader(this.prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(this.prog);
    gl.useProgram(this.prog);
    this.loc = {};
    for (const n of ['aPos', 'aNorm', 'aCol']) this.loc[n] = gl.getAttribLocation(this.prog, n);
    for (const n of ['uMVP', 'uModel', 'uCamPos', 'uSun', 'uFog', 'uFogNear', 'uFogFar', 'uAlpha'])
      this.loc[n] = gl.getUniformLocation(this.prog, n);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  upload(geo) {
    const gl = this.gl;
    const mk = (data) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      return buf;
    };
    return { pos: mk(geo.pos), norm: mk(geo.norm), col: mk(geo.col), count: geo.count };
  }
  begin(w, h, camPos) {
    const gl = this.gl;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); // transparent: the CSS sky shows through
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(this.loc.uSun, SKY.sunDir);
    gl.uniform3fv(this.loc.uFog, SKY.fog);
    gl.uniform1f(this.loc.uFogNear, SKY.fogNear);
    gl.uniform1f(this.loc.uFogFar, SKY.fogFar);
    gl.uniform3fv(this.loc.uCamPos, camPos);
    this.camPos = camPos;
  }
  draw(mesh, viewProj, model = mat4Identity(), alpha = 1) {
    const gl = this.gl;
    const mvp = mat4Multiply(viewProj, model);
    gl.uniformMatrix4fv(this.loc.uMVP, false, mvp);
    gl.uniformMatrix4fv(this.loc.uModel, false, model);
    gl.uniform1f(this.loc.uAlpha, alpha);
    const bind = (buf, loc) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    };
    bind(mesh.pos, this.loc.aPos);
    bind(mesh.norm, this.loc.aNorm);
    bind(mesh.col, this.loc.aCol);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }
}
export { clamp };
