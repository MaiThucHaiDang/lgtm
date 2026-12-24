import Phaser from 'phaser'

const NODE = 'FilterRgbSplit'
const frag = `
  #pragma phaserTemplate(shaderName)
  precision mediump float;
  uniform sampler2D uMainSampler;
  uniform float uAmount;
  varying vec2 outTexCoord;
  void main ()
  {
    vec2 shift = vec2(uAmount, uAmount * 0.3);
    vec4 base = texture2D(uMainSampler, outTexCoord);
    float r = texture2D(uMainSampler, outTexCoord + shift).r;
    float b = texture2D(uMainSampler, outTexCoord - shift).b;
    gl_FragColor = vec4(r, base.g, b, base.a);
  }
`

class FilterRgbSplit extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
    super(NODE, manager, undefined, frag)
  }
  override setupUniforms(controller: Phaser.Filters.Controller) {
    this.programManager.setUniform('uAmount', (controller as RgbSplit).amount)
  }
}

/** Lệch màu khi trúng đòn. Bình thường tắt hẳn để không tốn một lượt vẽ. */
export class RgbSplit extends Phaser.Filters.Controller {
  amount = 0
  constructor(camera: Phaser.Cameras.Scene2D.Camera) {
    super(camera, NODE)
  }
}

export function addRgbSplit(scene: Phaser.Scene): RgbSplit | null {
  if (scene.renderer.type !== Phaser.WEBGL) return null
  const nodes = (scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer).renderNodes
  if (!nodes.hasNode(NODE)) nodes.addNodeConstructor(NODE, FilterRgbSplit)
  const camera = scene.cameras.main
  const split = new RgbSplit(camera)
  split.setActive(false)
  camera.filters.external.add(split)
  return split
}
