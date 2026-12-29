// Bớt chói khi đánh đông: chiêu của mình càng chồng nhau càng trong, để thấy người, quái và vùng báo đòn.
const FEW = 3, MANY = 11, FLOOR = 0.28;

export const CALM = { value: 1 }; // độ đậm chung của chiêu phe mình, mọi shader đọc cùng một ô
export const HERO = { value: { x: 0, y: 1.1, z: 0 } };
let busy = 0;

/** Mỗi bộ hiệu ứng báo số chiêu đang hiện, một lần mỗi khung. */
export const note = (n) => { busy += n; };

/** Chốt sổ một khung: đông thì trong dần, vắng thì đậm lại. */
export function settle(dt) {
  const k = Math.min(1, Math.max(0, (busy - FEW) / (MANY - FEW)));
  CALM.value += (1 - (1 - FLOOR) * k - CALM.value) * Math.min(1, dt * 6);
  busy = 0;
}

/** Khối đặc (xương, cọc): trong theo CALM, và luôn khoét một ô cửa ở chỗ đang che người chơi. */
export function soften(m) {
  const base = m.onBeforeCompile, key = `${m.customProgramCacheKey()}|soft`; // lớp bọc nào cũng giống chữ nhau, thiếu khóa riêng three sẽ dùng nhầm program
  m.transparent = true;
  m.onBeforeCompile = function soft(shader, renderer) {
    base.call(this, shader, renderer);
    shader.uniforms.uCalm = CALM;
    shader.uniforms.uHero = HERO;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uCalm; uniform vec3 uHero;')
      .replace('#include <opaque_fragment>', `
        vec3 hv = (viewMatrix*vec4(uHero,1.)).xyz, fv = -vViewPosition;
        float along = dot(fv,hv)/dot(hv,hv), off = length(fv-hv*along);
        diffuseColor.a = mix(.42, 1., uCalm) * mix(1., smoothstep(.45, 1.5, off)*.8+.2, step(along, .995));
        outgoingLight *= mix(.55, 1., uCalm);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
