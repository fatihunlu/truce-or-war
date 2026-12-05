/**
 * Final image (decision 0055). Cosmetic only.
 *
 * Every level renders with neutral tone mapping, which keeps the stylised
 * colours' hues. Medium and high go through a post-processing pipeline: a
 * light colour grade (cool shadows, warm lights) and a soft vignette, on high also screen-space
 * ambient occlusion so trees, buildings and units sit in the ground.
 */
import { type Camera, NeutralToneMapping, type Node, RenderPipeline, type Scene, type WebGPURenderer } from 'three/webgpu';
import { dot, float, length, mix, mrt, normalView, output, pass, screenUV, smoothstep, vec2, vec3, vec4 } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import type { QualityProfile } from './quality.js';

/** Overall brightness into the tone mapper. */
const EXPOSURE = 1.22;

export interface FinalImage {
  render(): void;
  dispose(): void;
}

export function createFinalImage(renderer: WebGPURenderer, scene: Scene, camera: Camera, profile: QualityProfile): FinalImage {
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  if (!profile.post) {
    return { render: () => renderer.render(scene, camera), dispose: () => {} };
  }
  const scenePass = pass(scene, camera, { samples: profile.samples });
  if (profile.ambientOcclusion) scenePass.setMRT(mrt({ output, normal: normalView }));
  const sceneColour = scenePass.getTextureNode('output');
  let colour: Node<'vec4'> = sceneColour;
  if (profile.ambientOcclusion) {
    const aoPass = ao(scenePass.getTextureNode('depth'), scenePass.getTextureNode('normal'), camera);
    aoPass.resolutionScale = 0.5;
    // In tile units: about a unit's width, so contact shadows stay tight.
    aoPass.radius.value = 0.6;
    aoPass.thickness.value = 1;
    const occlusion = aoPass.getTextureNode().r;
    colour = vec4(sceneColour.rgb.mul(mix(float(1), occlusion, 0.85)), sceneColour.a);
  }
  // Grade in linear light, before tone mapping.
  const luma = dot(colour.rgb, vec3(0.2126, 0.7152, 0.0722));
  let graded = colour.rgb.mul(mix(vec3(0.95, 0.99, 1.06), vec3(1.04, 1.0, 0.94), smoothstep(0.05, 0.6, luma)));
  const edge = length(screenUV.sub(0.5).mul(vec2(1.15, 1)));
  graded = graded.mul(mix(float(1), float(0.86), smoothstep(0.5, 0.9, edge)));
  const pipeline = new RenderPipeline(renderer, vec4(graded, colour.a));
  return {
    render: () => pipeline.render(),
    dispose: () => pipeline.dispose(),
  };
}
