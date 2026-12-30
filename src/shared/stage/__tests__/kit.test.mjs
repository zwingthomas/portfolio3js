// node --test src/shared/stage/__tests__/kit.test.mjs
//
// A figure that adds light to the page must leave every pixel of its canvas no
// brighter than that pixel's own alpha. A pixel that is brighter is not a
// colour a browser has to draw, and some browsers on some graphics cards draw
// nothing at all: four floors once drew their figures every frame and showed
// none of them. These hold the kit to the rule, and keep the old recipe out.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AdditiveBlending, CustomBlending, NormalBlending, OneFactor } from 'three';
import { GLOW_BLEND, SHADERS, asLight, dotMaterial, lineMaterial } from '../kit.js';

globalThis.window = { devicePixelRatio: 2 };

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

test('the glow blend sums colour and alpha in full, and comes with the step that writes light', () => {
  assert.equal(GLOW_BLEND.blending, CustomBlending);
  assert.equal(GLOW_BLEND.blendSrc, OneFactor);
  assert.equal(GLOW_BLEND.blendDst, OneFactor);
  assert.equal(GLOW_BLEND.blendSrcAlpha, OneFactor);
  assert.equal(GLOW_BLEND.blendDstAlpha, OneFactor);
  const shader = { fragmentShader: SHADERS.DOT_FRAGMENT };
  GLOW_BLEND.onBeforeCompile(shader);
  assert.notEqual(shader.fragmentShader, SHADERS.DOT_FRAGMENT);
});

test('the output step is the last thing in main(), after the colour-space step', () => {
  for (const source of [SHADERS.DOT_FRAGMENT, SHADERS.LINE_FRAGMENT]) {
    const out = asLight(source);
    const step = out.indexOf('gl_FragColor.rgb * gl_FragColor.a');
    assert.ok(step > out.indexOf('#include <colorspace_fragment>'), 'after the colour space');
    assert.equal(out.slice(step).split('}').length, 2, 'one closing brace after it: the end of main()');
    assert.match(out, /max\(gl_FragColor\.r, max\(gl_FragColor\.g, gl_FragColor\.b\)\)/);
  }
});

// What the output step does to one fragment, and what the blend then sums.
const light = ([r, g, b, a]) => [r * a, g * a, b * a, a * Math.max(r, g, b)];

test('whatever is drawn, in whatever order, no pixel ends up brighter than its alpha', () => {
  let state = 7;
  const pick = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let trial = 0; trial < 400; trial += 1) {
    const pixel = [0, 0, 0, 0];
    const layers = 1 + Math.floor(pick() * 9);
    for (let layer = 0; layer < layers; layer += 1) {
      // Colours may be brighter than white (a hot highlight); alpha is 0 to 1.
      const added = light([pick() * 1.4, pick() * 1.4, pick() * 1.4, pick()]);
      for (let c = 0; c < 4; c += 1) pixel[c] += added[c];
    }
    // The canvas holds 0 to 1.
    const held = pixel.map((value) => Math.min(1, value));
    assert.ok(Math.max(held[0], held[1], held[2]) <= held[3] + 1e-12, `layers ${layers}: ${held}`);
  }
});

test('black adds nothing and hides nothing; white at half strength covers half', () => {
  assert.deepEqual(light([0, 0, 0, 1]), [0, 0, 0, 0]);
  assert.deepEqual(light([1, 1, 1, 0.5]), [0.5, 0.5, 0.5, 0.5]);
  assert.deepEqual(light([0.2, 0.9, 0.1, 0]), [0, 0, 0, 0]);
});

test("the kit's own materials glow with that blend, and draw ink with the ordinary one", () => {
  for (const make of [dotMaterial, lineMaterial]) {
    const glow = make({ mode: 'glow' });
    assert.equal(glow.blending, CustomBlending);
    assert.equal(glow.blendSrcAlpha, OneFactor);
    const shader = { fragmentShader: glow.fragmentShader };
    glow.onBeforeCompile(shader);
    assert.match(shader.fragmentShader, /gl_FragColor\.rgb \* gl_FragColor\.a/);
    assert.equal(make({ mode: 'ink' }).blending, NormalBlending);
  }
});

function sources(dir) {
  const found = [];
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) {
      if (name !== '__tests__' && name !== 'arcade' && name !== 'assets') found.push(...sources(file));
    } else if (/\.(js|jsx)$/.test(name)) {
      found.push(file);
    }
  }
  return found;
}

test('no figure in the building mixes its own glow: none leaves alpha out, none squares it', () => {
  const files = sources(SRC).filter((file) => !file.includes(`${path.sep}building${path.sep}`));
  assert.ok(files.length > 80, `${files.length} source files read`);
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const where = path.relative(SRC, file);
    assert.ok(!/blendSrcAlpha\s*:\s*ZeroFactor/.test(text), `${where} keeps its canvas's alpha at zero`);
    if (where !== path.join('shared', 'stage', 'kit.js')) {
      assert.ok(!/blending\s*:\s*CustomBlending/.test(text), `${where} mixes its own blend: take GLOW_BLEND from the kit`);
      // three's AdditiveBlending adds alpha squared, which under-reports faint light.
      assert.ok(!/blending\s*:\s*AdditiveBlending/.test(text), `${where} uses AdditiveBlending: take GLOW_BLEND from the kit`);
    }
  }
  assert.equal(typeof AdditiveBlending, 'number');
});
