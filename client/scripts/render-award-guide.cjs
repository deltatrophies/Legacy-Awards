// Run from the project root with the path to the original Good Vibes Kid GLB.
// This renderer is specific to the supplied mesh, its UVs and bind pose.
const sharp = require("sharp"), fs = require("fs"), b = fs.readFileSync(process.argv[2]), len = b.readUInt32LE(12), j = JSON.parse(b.toString("utf8", 20, 20 + len));
function view(i, T = Uint8Array) { let v = j.bufferViews[i]; return new T(b.buffer, b.byteOffset + 28 + len + v.byteOffset, v.byteLength / T.BYTES_PER_ELEMENT); }
const P = view(1, Float32Array), N = view(3, Float32Array), uv = view(2, Float32Array), ix = view(0, Uint32Array);
(async () => {
    let { data: t, info: { width: w, height: h } } = await sharp(view(4)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    // Cut line for the new shirt on the waving side.
    function boundary(y) {
        return y < 350 ? 224 : y < 450 ? 224 + (y - 350) * .165 : 240.5 - 13 * (y - 450) / 160 - 6 * Math.exp(-(((y - 580) / 18) ** 2));
    }
    function render(angle, phase, W = 640, H = 1000, scale = 500, ox = 320, oy = 500) {
        const pos = new Float32Array(P.length), shade = new Float32Array(P.length / 3), zbuf = new Float32Array(W * H).fill(-10), pix = Buffer.alloc(W * H * 4);
        let c = Math.cos(angle), s = Math.sin(angle);
        const glow = new Float32Array(P.length / 3);
        for (let k = 0; k < P.length; k += 3) {
            let x = P[k], y = P[k + 1], z = P[k + 2], nx = N[k], ny = N[k + 1], nz = N[k + 2];
            if (y > .34) {
                let r = Math.hypot(Math.abs(x) - .08, y - .55);
                let amt = Math.max(0, 1 - r * r / .0064) ** 2 * .22;
                x += (x - Math.sign(x) * .08) * amt;
                y += (y - .55) * amt;
                let tilt = (-.07 + .038 * phase) * Math.min(1, (y - .34) / .09), dx = x, dy = y - .36;
                x = dx * Math.cos(tilt) - dy * Math.sin(tilt);
                y = .36 + dx * Math.sin(tilt) + dy * Math.cos(tilt);
                let u = x, ang = -.10 + .067 * phase;
                x = u * Math.cos(ang) + z * Math.sin(ang);
                z = z * Math.cos(ang) - u * Math.sin(ang);
            }
            pos[k] = ox + scale * (c * x + s * z);
            pos[k + 1] = oy - scale * y;
            pos[k + 2] = c * z - s * x;
            let key = Math.max(0, .5 + (.48 * nx + .63 * ny + .63 * nz) * .5);
            shade[k / 3] = .44 + .62 * key + .05 * Math.max(0, nz);
            glow[k / 3] = Math.pow(Math.max(0, -nx * .94 + .32 * ny - .1 * nz), 3) * 57 + Math.pow(Math.max(0, .29 * nx + .37 * ny + .875 * nz), 30) * 22 + Math.pow(Math.max(0, .9 * nx + .35 * ny), 5) * 48;
        }
        // Depth-buffered textured triangles for the head and body.
        for (let a = 0; a < ix.length; a += 3) {
            let i = ix[a] * 3, l = ix[a + 1] * 3, m = ix[a + 2] * 3, X = pos[i], Y = pos[i + 1], dx = pos[l] - X, dy = pos[l + 1] - Y, ex = pos[m] - X, ey = pos[m + 1] - Y, d = dx * ey - dy * ex;
            if (!d || Math.abs(dx) > scale * .09 || Math.abs(dy) > scale * .09 || Math.abs(ex) > scale * .09 || Math.abs(ey) > scale * .09)
                continue;
            let L = Math.max(0, Math.ceil(Math.min(X, pos[l], pos[m]))), R = Math.min(W - 1, Math.max(X, pos[l], pos[m])), B = Math.min(H - 1, Math.max(Y, pos[l + 1], pos[m + 1]));
            for (let y = Math.max(0, Math.ceil(Math.min(Y, pos[l + 1], pos[m + 1]))); y <= B; y++)
                for (let x = L; x <= R; x++) {
                    let r = ((x - X) * ey - (y - Y) * ex) / d, q = ((y - Y) * dx - (x - X) * dy) / d, p = 1 - r - q;
                    if (r < 0 || q < 0 || p < 0)
                        continue;
                    let v = y * W + x, z = p * pos[i + 2] + r * pos[l + 2] + q * pos[m + 2];
                    let modelX = (x - ox) * 500 / scale + 320, modelY = (y - oy) * 500 / scale + 500;
                    if (modelY > 322 && modelX < boundary(modelY))
                        continue;
                    if (z < zbuf[v])
                        continue;
                    zbuf[v] = z;
                    let I = i / 3, J = l / 3, K = m / 3, sh = p * shade[I] + r * shade[J] + q * shade[K], tx = Math.floor((p * uv[2 * I] + r * uv[2 * J] + q * uv[2 * K]) * w), ty = Math.floor((p * uv[2 * I + 1] + r * uv[2 * J + 1] + q * uv[2 * K + 1]) * h), f = 3 * (ty * w + tx);
                    let g = p * glow[I] + r * glow[J] + q * glow[K], cold = Math.max(0, 1 - sh);
                    for (let k = 0; k < 3; k++)
                        pix[4 * v + k] = Math.min(255, t[f + k] * sh + g * (k === 2 ? 1.15 : .85) + cold * (k === 2 ? 40 : k === 1 ? 17 : 13));
                    if (Y < oy - .63 * scale && t[f + 2] > t[f] + 60)
                        pix[4 * v] = pix[4 * v + 1] = pix[4 * v + 2] = 230;
                    if (modelY > 184 && modelY < 257 && modelX > 233 && modelX < 400 && t[f] > 67 && t[f] < 190 && t[f + 1] < 105 && t[f + 2] < 67) {
                        pix[4 * v] *= .82;
                        pix[4 * v + 1] *= .76;
                    }
                    pix[4 * v + 3] = 255;
                }
        }
        // Rounded implicit geometry in model coordinates, orthographic camera at +Z.
        const sat = x => Math.max(0, Math.min(1, x));
        const join = (a, b, r) => { let v = Math.max(r - Math.abs(a - b), 0); return Math.min(a, b) - v * v * .25 / r; };
        const sphere = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
        function rod(x, y, z, dx, dy, dz, r, R) {
            const t = sat((x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz));
            return sphere(x - t * dx, y - t * dy, z - t * dz) - r - t * (R - r);
        }
        const elbow = [101, 465, 66], rot = -.13 + .176 * phase, c1 = Math.cos(rot), s1 = Math.sin(rot), roll = rot + .185 * phase, c2 = Math.cos(roll), s2 = Math.sin(roll);
        const wristX = elbow[0] + s1 * 117, wristY = elbow[1] - c1 * 117;
        function hand(x, y, z) {
            let forearm = rod(x - 101, y - 465, z - 86, 117 * s1, -117 * c1, 30, 23, 16.5);
            if (y > 390)
                return forearm;
            let X = x - wristX, Y = y - wristY;
            let u = X * c2 + Y * s2, v = Y * c2 - X * s2, w = z - 116 + v * .16 + u * (.12 + phase * .22);
            let palm = (sphere(u * .88, (v + 36) * .76, w * 1.64) - 30) * .62;
            let d = join(forearm, palm, 10);
            if (v < -25) {
                d = join(d, rod(u + 25, v + 49, w, -16, -33, 5, 8.4, 7), 6);
                d = join(d, rod(u + 10, v + 55, w, -8, -42, 4, 9, 7.6), 6);
                d = join(d, rod(u - 6, v + 56, w, 4, -47, 3, 9.1, 7.8), 6);
                d = join(d, rod(u - 22, v + 51, w, 14, -42, 4, 8.9, 7.9), 6);
            }
            d = join(d, rod(u - 18, v + 16, w - 3, 31, -28, 10, 12, 8.7), 9);
            return d;
        }
        function sleeve(x, y, z) {
            let u = -(x - 234) * .794 + (y - 387) * .608, v = (x - 234) * .608 + (y - 387) * .794;
            let a = sat((u + 20) / 132);
            let radius = 48 + 8 * a + 2 * Math.sin(u * .082 + v * .054) * Math.sin(a * 3.14) + 3 * Math.sin(v * .095 + u * .018) * a + 2 * Math.sin(v * .23 - u * .043) * a;
            let radial = sphere(v, z - 2 - u * .16, Math.min(0, u)) - radius;
            let edge = u - 109 + v * .085 + Math.cos(v * .062) * 2;
            return -join(-radial, -edge, 6);
        }
        function upper(x, y, z) { return rod(x - 104, y - 465, z - 83, 90, -38, -140, 22, 25); }
        function body(x, y, z) { return join(hand(x, y, z), upper(x, y, z), 17); }
        function march(fn, X, Y, start, stop, cloth) {
            let Z = start;
            for (let i = 0; i < 64 && Z > stop; i++) {
                let dist = fn(X, Y, Z);
                if (dist < .14) {
                    let nx = fn(X + .35, Y, Z) - fn(X - .35, Y, Z), ny = fn(X, Y + .35, Z) - fn(X, Y - .35, Z), nz = fn(X, Y, Z + .35) - fn(X, Y, Z - .35);
                    let len = sphere(nx, ny, nz) || 1;
                    nx /= len;
                    ny /= len;
                    nz /= len;
                    let light = sat(.51 + .48 * (.48 * nx - .63 * ny + .63 * nz)), rim = Math.pow(Math.max(0, -.94 * nx - .3 * ny), 3);
                    let ao = sat((fn(X + nx * 11, Y + ny * 11, Z + nz * 11) + 4) / 15);
                    if (cloth) {
                        let u = -(X - 234) * .794 + (Y - 387) * .608, v = (X - 234) * .608 + (Y - 387) * .794;
                        let edge = u - 109 + v * .085 + Math.cos(v * .062) * 2;
                        let seam = 1 - .27 * Math.exp(-((edge + 7) ** 2) * .9) + .12 * Math.exp(-((edge + 9) ** 2) * .9);
                        let value = (.2 + .83 * light) * seam * (1 - .52 * sat((edge + 4) / 4)) * (.8 + .2 * ao);
                        return [10 * value + rim * 43, 108 * value + rim * 46, 246 * value + rim * 55, Z - 4];
                    }
                    let value = (.63 + .40 * light) * (.79 + .21 * ao);
                    let occlusion = 1 - .22 * sat((20 - sleeve(X, Y, Z)) / 22);
                    return [255 * value * occlusion + rim * 19, (133 + 67 * light) * value * occlusion + rim * 52, (113 + 55 * light) * value * occlusion + rim * 85, Z];
                }
                Z -= Math.max(.12, dist * .76);
            }
        }
        // Compare the arm and sleeve against the rendered mesh in the same depth space.
        for (let px = 0; px < W; px++)
            for (let py = 0; py < H; py++) {
                let X = (px - ox) * 500 / scale + 320, Y = (py - oy) * 500 / scale + 500;
                if (Y < 155 || Y > 555 || X > 318)
                    continue;
                let idx = py * W + px, front = zbuf[idx] * 500;
                let cloth = X > 80 && Y > 320 ? march(sleeve, X, Y, 92, -90, true) : null;
                let arm = X < 214 && Y < 510 ? march(body, X, Y, 185, -22, false) : null;
                let hit = arm && (!cloth || arm[3] > cloth[3]) ? arm : cloth;
                if (hit && (hit[3] > front || front < -100)) {
                    for (let k = 0; k < 3; k++)
                        pix[4 * idx + k] = Math.min(255, hit[k]);
                    pix[4 * idx + 3] = 255;
                }
            }
        return sharp(pix, { raw: { width: W, height: H, channels: 4 } });
    }
    // One direction of the wave. CSS plays the same poses backwards on the return.
    const layers = [];
    for (let i = 0; i <= 24; i++) {
        const phase = -Math.cos(Math.PI * i / 24);
        const input = await render(0, phase, 960, 960, 780, 592, 770).resize(320, 320).png().toBuffer();
        layers.push({ input, left: 320 * i, top: 0 });
    }
    const file = "client/public/images/award-guide-wave.webp";
    console.log(await sharp({ create: { width: 8000, height: 320, channels: 4, background: "#00000000" } }).composite(layers).webp({ quality: 98, alphaQuality: 100, effort: 6, smartSubsample: true }).toFile(file));
})();
