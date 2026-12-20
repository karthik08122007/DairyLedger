const { PNG } = require("pngjs");
for (const width of [180, 192, 512]) {
  let p = new PNG({ width, height: width });
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      let a = Math.abs(x / width - 0.5),
        b = y / width;
      let drop =
        b < 0.56 ? a < (b - 0.155) * 0.603 : a * a + (b - 0.56) ** 2 < 0.0595;
      let line =
        (a < 0.116 && Math.abs(b - 0.56) < 0.024) ||
        (a < 0.085 && Math.abs(b - 0.65) < 0.024);
      p.data.set(
        drop && !line ? [255, 255, 255, 255] : [41, 71, 202, 255],
        4 * (y * width + x),
      );
    }
  require("fs").writeFileSync("public/" + width + ".png", PNG.sync.write(p));
}
