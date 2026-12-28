import sharp from "sharp";
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#5142c6"/><path d="M256 107 413 185 256 263 99 185Z M99 254 256 332 413 254 M99 323 256 401 413 323" fill="none" stroke="white" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/></svg>';
for (const size of [180, 192, 512])
  await sharp(Buffer.from(svg))
    .resize(size)
    .png()
    .toFile("public/praxis-" + size + ".png");
