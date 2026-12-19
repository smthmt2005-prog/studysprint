/**
 * Deterministic verification suite for StudySprint V4 Liquid Glass optical math
 * and Chromium SVG `backdrop-filter: url(#...)` feature detection.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const srcPath = path.resolve("src/utils/liquidGlass.ts");
const source = fs.readFileSync(srcPath, "utf8");
const transpiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

const modUrl = `data:text/javascript;base64,${Buffer.from(transpiled, "utf8").toString("base64")}`;
const {
  clampCornerRadii,
  evaluateSvgBackdropSupport,
  fillDisplacementPixels,
  roundedRectSdf,
  roundedRectSdfNormal,
  sampleBezelStrength,
} = await import(modUrl);

const suites = [];
function test(name, fn) {
  suites.push({ name, fn });
}

function readPixel(buf, w, x, y) {
  const i = (y * w + x) * 4;
  return { r: buf[i], g: buf[i + 1], b: buf[i + 2], a: buf[i + 3] };
}

test("Snell convex-squircle LUT boundary & smoothness", () => {
  assert.equal(sampleBezelStrength(0), 1);
  assert.equal(sampleBezelStrength(-0.5), 1);
  assert.equal(sampleBezelStrength(1), 0);
  assert.equal(sampleBezelStrength(1.5), 0);
  const s10 = sampleBezelStrength(0.1);
  const s50 = sampleBezelStrength(0.5);
  const s90 = sampleBezelStrength(0.9);
  assert.ok(s10 > s50 && s50 > s90 && s90 > 0, `Expected monotonic decay: ${s10}, ${s50}, ${s90}`);
  // Near flat center (u=0.9), slope should be nearly zero (C² smooth transition)
  assert.ok(s90 < 0.05, `Expected gentle C² tail near center, got ${s90}`);
});

test("Analytic SDF normals match finite-difference geometry", () => {
  const radii = [28, 20, 34, 16];
  const samples = [[-64, -48], [64, -48], [-64, 48], [64, 48], [-48, -22], [0, -48], [48, 0]];
  const eps = 0.001;
  for (const [x, y] of samples) {
    const analytic = roundedRectSdfNormal(x, y, 80, 60, radii);
    const gx = roundedRectSdf(x + eps, y, 80, 60, radii) - roundedRectSdf(x - eps, y, 80, 60, radii);
    const gy = roundedRectSdf(x, y + eps, 80, 60, radii) - roundedRectSdf(x, y - eps, 80, 60, radii);
    const len = Math.hypot(gx, gy) || 1;
    assert.ok(Math.abs(analytic[0] - gx / len) < 0.02);
    assert.ok(Math.abs(analytic[1] - gy / len) < 0.02);
  }
  assert.deepEqual(roundedRectSdfNormal(-80, 0, 80, 60, radii), [-1, 0]);
  assert.deepEqual(roundedRectSdfNormal(80, 0, 80, 60, radii), [1, 0]);
  assert.ok(source.includes("function roundedRectSdfNormal"), "Worker must use analytic normals too");
  assert.ok(!source.includes("const eps = 1;"), "Per-pixel finite differences must be removed");
});

test("Flat interior stays neutral gray (128,128,128,255)", () => {
  const w = 160;
  const h = 100;
  const buf = new Uint8ClampedArray(w * h * 4);
  fillDisplacementPixels(buf, w, h, 24, 20);
  const center = readPixel(buf, w, 80, 50);
  assert.deepEqual(center, { r: 128, g: 128, b: 128, a: 255 });
  const offCenter = readPixel(buf, w, 40, 30);
  assert.deepEqual(offCenter, { r: 128, g: 128, b: 128, a: 255 });
});

test("Cardinal bezel edges bend inward via Snell's law", () => {
  const w = 160;
  const h = 100;
  const buf = new Uint8ClampedArray(w * h * 4);
  fillDisplacementPixels(buf, w, h, 24, 24);
  const left = readPixel(buf, w, 2, 50);
  const right = readPixel(buf, w, w - 3, 50);
  const top = readPixel(buf, w, 80, 2);
  const bottom = readPixel(buf, w, 80, h - 3);

  assert.ok(left.r > 180 && left.g === 128, `Left edge should bend +X: ${JSON.stringify(left)}`);
  assert.ok(right.r < 76 && right.g === 128, `Right edge should bend -X: ${JSON.stringify(right)}`);
  assert.ok(top.g > 180 && top.r === 128, `Top edge should bend +Y: ${JSON.stringify(top)}`);
  assert.ok(bottom.g < 76 && bottom.r === 128, `Bottom edge should bend -Y: ${JSON.stringify(bottom)}`);
  // Symmetry check
  assert.equal(left.r + right.r, 256);
  assert.equal(top.g + bottom.g, 256);
});

test("Rounded corner bends diagonally inward along 45° normal", () => {
  const w = 160;
  const h = 160;
  const r = 32;
  const buf = new Uint8ClampedArray(w * h * 4);
  fillDisplacementPixels(buf, w, h, r, 24);
  // Just inside the top-left circular arc
  const tl = readPixel(buf, w, 12, 12);
  assert.ok(tl.r > 150 && tl.g > 150, `Top-left corner should bend (+X,+Y): ${JSON.stringify(tl)}`);
  assert.ok(Math.abs(tl.r - tl.g) <= 2, `Corner normal should be symmetric: ${JSON.stringify(tl)}`);
});

test("Asymmetric drawer radii [28, 28, 0, 0] preserve sharp bottom corners", () => {
  const w = 200;
  const h = 120;
  const topLeftCornerDist = roundedRectSdf(-100 + 2, -60 + 2, 100, 60, [28, 28, 0, 0]);
  const bottomLeftCornerDist = roundedRectSdf(-100 + 2, 60 - 2, 100, 60, [28, 28, 0, 0]);
  assert.ok(topLeftCornerDist > 0, "Top-left (2,2) should be outside rounded corner");
  assert.ok(bottomLeftCornerDist < 0, "Bottom-left (2,118) should be inside square corner");

  const clamped = clampCornerRadii(40, 40, [999, 999, 999, 999]);
  assert.deepEqual(clamped, [20, 20, 20, 20]);
});

test("Simulated 45° stripe refraction stays straight in center and bends at rim", () => {
  const w = 200;
  const h = 140;
  const scale = 60;
  const buf = new Uint8ClampedArray(w * h * 4);
  fillDisplacementPixels(buf, w, h, 28, 28);

  const sampleStripePhase = (x, y) => {
    const p = readPixel(buf, w, x, y);
    const sx = x + scale * (p.r / 255 - 0.5);
    const sy = y + scale * (p.g / 255 - 0.5);
    return sx + sy - (x + y); // optical phase shift along 45° stripes
  };

  const centerShift = Math.abs(sampleStripePhase(100, 70));
  const rimShift = Math.abs(sampleStripePhase(2, 70));
  assert.ok(centerShift < 0.3, `Center shift should be sub-pixel (<0.3px), got ${centerShift}`);
  assert.ok(rimShift > 18, `Rim shift should be strong (>18px), got ${rimShift}`);
});

test("Browser support detection matches Chromium vs Safari/iOS/Firefox matrix", () => {
  assert.equal(
    evaluateSvgBackdropSupport({
      brands: [{ brand: "Chromium" }, { brand: "Google Chrome" }],
      userAgent: "Mozilla/5.0 Chrome/138.0.0.0 Safari/537.36",
      cssSupportsBackdropUrl: true,
    }),
    true,
  );
  assert.equal(
    evaluateSvgBackdropSupport({
      brands: [{ brand: "Microsoft Edge" }],
      userAgent: "Mozilla/5.0 Chrome/138.0.0.0 Edg/138.0.0.0",
      cssSupportsBackdropUrl: true,
    }),
    true,
  );
  assert.equal(
    evaluateSvgBackdropSupport({
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15",
      cssSupportsBackdropUrl: true,
    }),
    false,
  );
  assert.equal(
    evaluateSvgBackdropSupport({
      userAgent: "Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0",
      cssSupportsBackdropUrl: true,
    }),
    false,
  );
  assert.equal(
    evaluateSvgBackdropSupport({
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) CriOS/138.0.0.0 Mobile/15E148 Safari/604.1",
      cssSupportsBackdropUrl: true,
    }),
    false,
  );
  assert.equal(
    evaluateSvgBackdropSupport({
      brands: [{ brand: "Chromium" }],
      userAgent: "Mozilla/5.0 Chrome/138.0.0.0",
      cssSupportsBackdropUrl: false,
    }),
    false,
  );
});

let passed = 0;
for (const { name, fn } of suites) {
  try {
    fn();
    passed += 1;
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

console.log(`Liquid Glass optical verification passed (${passed}/${suites.length} suites).`);
