import { ClampToEdgeWrapping, Color, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RawShaderMaterial, GLSL3, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer, type IUniform } from 'three'

const VERT = `precision highp float; in vec3 position; out vec2 uv; void main() { uv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`
const HEAD = `precision highp float; in vec2 uv; out vec4 o; uniform sampler2D a; uniform vec2 px;`
const pass = (frag: string, uniforms: Record<string, IUniform>) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: HEAD + frag, uniforms: { a: { value: null }, px: { value: new Vector2() }, ...uniforms }, depthTest: false, depthWrite: false })

/** Đường cong màu ACES rút gọn; có công thức ngược nên ảnh nền dựng sẵn đi qua vẫn ra đúng màu cũ. */
export const TONE = `
vec3 tone(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 untone(vec3 y) { y = min(y, .985); vec3 b = .59 * y - .03; vec3 k = 2.43 * y - 2.51; return (-b - sqrt(max(b * b - .56 * k * y, 0.))) / (2. * k); }`

const LEVELS = 5
/** Hậu kỳ tự viết: quầng sáng nhiều tầng, tách màu khi trúng đòn, tối góc, chỉnh màu. Một lượt ghép cuối là đủ. */
export class Post {
  private scene: WebGLRenderTarget
  private mips: WebGLRenderTarget[] = []
  private readonly quad = new Mesh(new PlaneGeometry(2, 2))
  private readonly cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly down = pass(`uniform float first; void main() {
    vec3 c = texture(a, uv).rgb * 4.; c += texture(a, uv + px * vec2(1.,1.)).rgb + texture(a, uv + px * vec2(-1.,1.)).rgb + texture(a, uv + px * vec2(1.,-1.)).rgb + texture(a, uv - px).rgb; c /= 8.;
    if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.95, 2.6, l); c = min(c, 12.); } o = vec4(c, 1.); }`, { first: { value: 0 } })
  private readonly up = pass(`uniform sampler2D b; uniform float mixIn; void main() {
    vec3 c = texture(a, uv + px * vec2(-1.,0.)).rgb + texture(a, uv + px * vec2(1.,0.)).rgb + texture(a, uv + px * vec2(0.,1.)).rgb + texture(a, uv + px * vec2(0.,-1.)).rgb;
    c = c * 2. + texture(a, uv + px).rgb + texture(a, uv - px).rgb + texture(a, uv + px * vec2(1.,-1.)).rgb + texture(a, uv + px * vec2(-1.,1.)).rgb; o = vec4(texture(b, uv).rgb + c / 12. * mixIn, 1.); }`, { b: { value: null }, mixIn: { value: 0.9 } })
  readonly u = {
    bloomTex: { value: null as unknown }, bloom: { value: 0.24 }, split: { value: 0 }, veil: { value: 0 }, flash: { value: new Color(0) }, exposure: { value: 1 }, sat: { value: 1.12 }, time: { value: 0 }, blur: { value: 0 }, focus: { value: new Vector2(0.6, 0.5) },
  }
  private readonly last = pass(`uniform sampler2D bloomTex; uniform float bloom, split, veil, exposure, sat, time, blur; uniform vec3 flash; uniform vec2 focus; ${TONE}
    vec3 at(vec2 p) { return texture(a, p).rgb; }
    void main() {
      vec2 d = uv - .5; vec3 c;
      if (blur > .001) { c = vec3(0.); vec2 v = (uv - focus) * blur; for (int i = 0; i < 7; i++) c += at(uv - v * float(i) / 7.); c /= 7.; } else c = at(uv);
      if (split > .0004) { vec2 s = d * split * 2.4; c.r = at(uv + s).r; c.b = at(uv - s).b; }
      c += texture(bloomTex, uv).rgb * bloom;
      c = tone(c * exposure + flash); c = mix(c, c * c * (3. - 2. * c), .4);
      float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat);
      c *= 1. - smoothstep(.35, .95, length(d * vec2(1., 1.1))) * .55; c *= 1. - veil;
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), c));
      c += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 160.;
      o = vec4(c, 1.); }`, this.u as Record<string, IUniform>)

  constructor(private readonly gl: WebGLRenderer, private samples: number) {
    this.scene = this.target(4, 4, true)
    this.quad.frustumCulled = false
  }
  get target3d() { return this.scene }
  private target(w: number, h: number, depth = false) {
    return new WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, depthBuffer: depth, samples: depth ? this.samples : 0, generateMipmaps: false })
  }
  resize(w: number, h: number, samples = this.samples) {
    this.samples = samples
    this.dispose()
    this.scene = this.target(w, h, true)
    this.mips = Array.from({ length: LEVELS }, (_, i) => this.target(w >> (i + 1), h >> (i + 1)))
  }
  private draw(m: RawShaderMaterial, to: WebGLRenderTarget | null, from: WebGLRenderTarget) {
    m.uniforms['a']!.value = from.texture
    ;(m.uniforms['px']!.value as Vector2).set(1 / from.width, 1 / from.height)
    this.quad.material = m
    this.gl.setRenderTarget(to)
    this.gl.render(this.quad, this.cam)
  }
  render(scene: Scene, camera: Camera) {
    const { gl } = this
    gl.setRenderTarget(this.scene)
    gl.clear()
    gl.render(scene, camera)
    let from = this.scene
    for (const [i, m] of this.mips.entries()) { this.down.uniforms['first']!.value = i === 0 ? 1 : 0; this.draw(this.down, m, from); from = m }
    // Cộng dồn ngược lên: mỗi tầng cần một ảnh riêng để đọc, nên ghi vào ảnh tạm của tầng đó.
    for (let i = LEVELS - 2; i >= 0; i--) {
      const temp = (this.temps[i] ??= this.target(this.mips[i]!.width, this.mips[i]!.height))
      this.up.uniforms['b']!.value = this.mips[i]!.texture
      this.draw(this.up, temp, from)
      from = temp
    }
    this.u.bloomTex.value = from.texture
    this.draw(this.last, null, this.scene)
  }
  private temps: WebGLRenderTarget[] = []
  dispose() { this.scene.dispose(); for (const m of [...this.mips, ...this.temps]) m?.dispose(); this.temps = [] }
}
