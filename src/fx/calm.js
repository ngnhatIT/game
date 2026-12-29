// Bớt chói khi đánh đông: chiêu của mình càng chồng nhau càng trong, để thấy người, quái và vùng báo đòn.
const FEW = 3, MANY = 11, FLOOR = 0.28;
const SOME = 6, PACKED = 18, THICK = 0.55; // quái quanh người từ mấy con thì bắt đầu dịu, mấy con thì dịu hết phần của đám đông

export const CALM = { value: 1 }; // độ đậm chung của chiêu phe mình, mọi shader đọc cùng một ô
export const HERO = { value: { x: 0, y: 1.1, z: 0 } };
/** Đông tới đâu, 0 tới 1: postfx kẻ bóng dáng quái theo số này. */
export const CROWD = { value: 0 };
export const MARK = 64; // alpha quái ghi vào ảnh cảnh; nền là 1 nên sau khi chiêu phủ lên vẫn biết chỗ nào có quái
let busy = 0, bodies = 0;

const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** Mỗi bộ hiệu ứng báo số chiêu đang hiện, một lần mỗi khung. */
export const note = (n) => { busy += n; };

/** Số quái đang đứng quanh người chơi. */
export const gather = (n) => { bodies = n; };

/** Chốt sổ một khung: đông thì trong dần, vắng thì đậm lại. Một chiêu lẻ giữa đám đông chỉ dịu nửa phần, chồng hai chiêu mới dịu đủ. */
export function settle(dt) {
  const pack = clamp01((bodies - SOME) / (PACKED - SOME)), k = Math.max(clamp01((busy - FEW) / (MANY - FEW)), pack * THICK * clamp01(busy / 2));
  CROWD.value += (Math.max(pack, k) - CROWD.value) * Math.min(1, dt * 4);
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
