import { describe, expect, it } from 'vitest';
import { FrameGovernor, QUALITY, autoQuality, isSoftwareRenderer, lowerQuality } from './quality.js';

describe('graphics quality', () => {
  it('starts "auto" by device: software low, WebGL2 medium, WebGPU high', () => {
    expect(autoQuality('webgpu', true)).toBe('low');
    expect(autoQuality('webgl2', true)).toBe('low');
    expect(autoQuality('webgl2', false)).toBe('medium');
    expect(autoQuality('webgpu', false)).toBe('high');
  });

  it('steps down one level at a time and stops at low', () => {
    expect(lowerQuality('high')).toBe('medium');
    expect(lowerQuality('medium')).toBe('low');
    expect(lowerQuality('low')).toBeNull();
  });

  it('gives each level more than the one below it', () => {
    const [low, medium, high] = [QUALITY.low, QUALITY.medium, QUALITY.high];
    expect(low.shadowMapSize).toBe(0);
    expect(low.post).toBe(false);
    expect(medium.shadowMapSize).toBeGreaterThan(0);
    expect(high.shadowMapSize).toBeGreaterThan(medium.shadowMapSize);
    expect(high.ambientOcclusion && !medium.ambientOcclusion).toBe(true);
    expect(high.sceneryDistance).toBeGreaterThan(medium.sceneryDistance);
    expect(medium.sceneryDistance).toBeGreaterThan(low.sceneryDistance);
  });

  it('recognises software rasterisers', () => {
    expect(isSoftwareRenderer('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)')).toBe(true);
    expect(isSoftwareRenderer('llvmpipe (LLVM 15.0.7, 256 bits)')).toBe(true);
    expect(isSoftwareRenderer('Microsoft Basic Render Driver')).toBe(true);
    expect(isSoftwareRenderer('ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe(false);
    expect(isSoftwareRenderer('')).toBe(false);
  });
});

describe('frame governor', () => {
  it('ignores slow frames while warming up, then asks for less after sustained slow frames', () => {
    const g = new FrameGovernor(4, 1 / 40, 2);
    let asked = 0;
    // 3 s of 20 fps: still warming up.
    for (let i = 0; i < 60; i++) if (g.sample(0.05)) asked++;
    expect(asked).toBe(0);
    // Fast frames for a while: nothing.
    for (let i = 0; i < 600; i++) if (g.sample(1 / 120)) asked++;
    expect(asked).toBe(0);
    // Two and a half seconds of slow frames (the average catches up in about half a second): one step down.
    for (let i = 0; i < 50; i++) if (g.sample(0.05)) asked++;
    expect(asked).toBe(1);
  });

  it('forgives the odd slow frame among fast ones', () => {
    const g = new FrameGovernor(0, 1 / 40, 2);
    let asked = 0;
    for (let i = 0; i < 6000; i++) if (g.sample(i % 10 === 0 ? 0.06 : 1 / 100)) asked++;
    expect(asked).toBe(0);
  });

  it('judges the new level on its own frames: the warm-up restarts after a step', () => {
    const g = new FrameGovernor(1, 1 / 40, 1);
    let first = -1;
    let second = -1;
    for (let i = 0; i < 200; i++) {
      if (g.sample(0.05)) {
        if (first < 0) first = i;
        else if (second < 0) second = i;
      }
    }
    expect(first).toBeGreaterThan(0);
    // About the warm-up (20 frames) plus the hold (20 frames) between steps.
    expect(second - first).toBeGreaterThanOrEqual(38);
  });
});
