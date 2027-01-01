import * as THREE from 'three';

/**
 * Packed HDR (R11F_G11F_B10F) Render Target + 5-Level Dual Kawase Bloom + ACES Tone Mapping
 * with Purple & Mango Hue Preservation adapted from lrt-1-open-beta's bloom pipeline.
 */
const VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const BRIGHT_FS = `
uniform sampler2D src;
uniform vec2 texel;
uniform float ex;
varying vec2 vUv;
void main() {
  vec3 a = min(texture2D(src, vUv + texel * vec2(-1., -1.)).rgb, vec3(32.));
  vec3 b = min(texture2D(src, vUv + texel * vec2( 1., -1.)).rgb, vec3(32.));
  vec3 c = min(texture2D(src, vUv + texel * vec2(-1.,  1.)).rgb, vec3(32.));
  vec3 d = min(texture2D(src, vUv + texel * vec2( 1.,  1.)).rgb, vec3(32.));
  vec3 col = (a + b + c + d) * 0.25 * ex;
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float w = smoothstep(0.92, 1.45, l);
  gl_FragColor = vec4(col * w / (1.0 + l * 0.35), 1.0);
}`;

const DOWN_FS = `
uniform sampler2D src;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(src, vUv).rgb * 4.0;
  c += texture2D(src, vUv + texel * vec2(-1., -1.)).rgb;
  c += texture2D(src, vUv + texel * vec2( 1., -1.)).rgb;
  c += texture2D(src, vUv + texel * vec2(-1.,  1.)).rgb;
  c += texture2D(src, vUv + texel * vec2( 1.,  1.)).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}`;

const UP_FS = `
uniform sampler2D src;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(src, vUv).rgb * 4.0;
  c += texture2D(src, vUv + texel * vec2(-1., 0.)).rgb * 2.0;
  c += texture2D(src, vUv + texel * vec2( 1., 0.)).rgb * 2.0;
  c += texture2D(src, vUv + texel * vec2( 0., -1.)).rgb * 2.0;
  c += texture2D(src, vUv + texel * vec2( 0.,  1.)).rgb * 2.0;
  gl_FragColor = vec4(c / 12.0, 1.0);
}`;

const FINAL_FS = `
uniform sampler2D src;
uniform sampler2D glow;
uniform float amount;
uniform float ex;
uniform float vignette;
varying vec2 vUv;
void main() {
  vec3 hdr = texture2D(src, vUv).rgb + texture2D(glow, vUv).rgb * amount / max(ex, 0.1);
  vec2 q = vUv - 0.5;
  hdr *= 1.0 - dot(q, q) * 0.28 * vignette;
  vec3 raw = max(hdr * ex, vec3(0.));
  // ACES Filmic approximation
  vec3 mapped = (raw * (2.51 * raw + 0.03)) / (raw * (2.43 * raw + 0.59) + 0.14);
  mapped = clamp(mapped, 0.0, 1.0);
  // Subtle purple & mango saturation preservation so LRT-2 livery pops in bright sun
  float top = max(raw.r, max(raw.g, raw.b));
  if (top > 0.45) {
    float p = max(mapped.r, max(mapped.g, mapped.b));
    float isMango = smoothstep(0.5, 0.9, raw.r / top) * smoothstep(0.35, 0.7, raw.g / top) * (1.0 - smoothstep(0.15, 0.45, raw.b / top));
    float isPurple = smoothstep(0.5, 0.95, raw.b / top) * smoothstep(0.18, 0.5, raw.r / top) * (1.0 - smoothstep(0.25, 0.55, raw.g / top));
    mapped = mix(mapped, (raw / max(top, 0.001)) * p, clamp((isMango + isPurple) * 0.28, 0.0, 0.28));
  }
  // Linear -> sRGB
  vec3 srgb = pow(mapped, vec3(1.0 / 2.2));
  gl_FragColor = vec4(srgb, 1.0);
}`;

export function makeBloom(renderer, samples = 2) {
  const LEVELS = 4;
  const rtOpts = {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    samples,
  };
  let rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, rtOpts);
  let mips = [];
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);

  const makeMat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
  const brightMat = makeMat(BRIGHT_FS, { src: { value: null }, texel: { value: new THREE.Vector2() }, ex: { value: 1 } });
  const downMat = makeMat(DOWN_FS, { src: { value: null }, texel: { value: new THREE.Vector2() } });
  const upMat = makeMat(UP_FS, { src: { value: null }, texel: { value: new THREE.Vector2() } });
  upMat.blending = THREE.AdditiveBlending;
  upMat.transparent = true;
  const finalMat = makeMat(FINAL_FS, {
    src: { value: null }, glow: { value: null },
    amount: { value: 0.22 }, ex: { value: 1 }, vignette: { value: 0.7 },
  });

  const fsScene = new THREE.Scene();
  const fsMesh = new THREE.Mesh(quadGeo, finalMat);
  fsScene.add(fsMesh);

  let w = 0, h = 0;
  function resize() {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (s.x === w && s.y === h) return;
    w = Math.max(1, s.x);
    h = Math.max(1, s.y);
    rt.setSize(w, h);
    mips.forEach(m => m.dispose());
    mips = [];
    for (let i = 0; i < LEVELS; i++) {
      const mw = Math.max(2, w >> (i + 2));
      const mh = Math.max(2, h >> (i + 2));
      mips.push(new THREE.WebGLRenderTarget(mw, mh, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
      }));
    }
  }

  function begin() {
    resize();
    renderer.setRenderTarget(rt);
    renderer.setScissorTest(false);
    renderer.clear();
  }

  function clip(area) {
    if (!area) {
      renderer.setScissorTest(false);
      return;
    }
    const pr = renderer.getPixelRatio();
    renderer.setScissorTest(true);
    renderer.setScissor(area[0] * pr, area[1] * pr, area[2] * pr, area[3] * pr);
  }

  function end(amount = 0.22, enabled = true) {
    renderer.setScissorTest(false);
    const ex = renderer.toneMappingExposure || 1.0;

    if (enabled && amount > 0.001 && mips.length) {
      // Bright extract -> mip 0
      fsMesh.material = brightMat;
      brightMat.uniforms.src.value = rt.texture;
      brightMat.uniforms.texel.value.set(1 / w, 1 / h);
      brightMat.uniforms.ex.value = ex;
      renderer.setRenderTarget(mips[0]);
      renderer.render(fsScene, ortho);

      // Downsample pyramid
      fsMesh.material = downMat;
      for (let i = 1; i < mips.length; i++) {
        downMat.uniforms.src.value = mips[i - 1].texture;
        downMat.uniforms.texel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height);
        renderer.setRenderTarget(mips[i]);
        renderer.render(fsScene, ortho);
      }

      // Additive upsample
      fsMesh.material = upMat;
      for (let i = mips.length - 1; i > 0; i--) {
        upMat.uniforms.src.value = mips[i].texture;
        upMat.uniforms.texel.value.set(1 / mips[i].width, 1 / mips[i].height);
        renderer.setRenderTarget(mips[i - 1]);
        renderer.render(fsScene, ortho);
      }
    }

    // Final composite to screen
    fsMesh.material = finalMat;
    finalMat.uniforms.src.value = rt.texture;
    finalMat.uniforms.glow.value = mips[0]?.texture || rt.texture;
    finalMat.uniforms.amount.value = enabled ? amount : 0;
    finalMat.uniforms.ex.value = ex;
    renderer.setRenderTarget(null);
    renderer.render(fsScene, ortho);
  }

  return { rt, begin, clip, end, resize };
}
