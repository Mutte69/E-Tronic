"use client";

const CANVAS_SIZE = 1080;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  size: number
) {
  const imgRatio = img.width / img.height;
  let sx = 0,
    sy = 0,
    sw = img.width,
    sh = img.height;

  if (imgRatio > 1) {
    sw = img.height;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width;
    sy = (img.height - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);
}

/**
 * Square, logo-only product photo. Name and price are deliberately not
 * printed on the image: the shop shows them under the photo, always with
 * the live price (sales and offers change prices, a photo can't).
 */
export async function generateProductCard({ file }: { file: File }): Promise<Blob> {
  const [photo, logo] = await Promise.all([
    loadImage(URL.createObjectURL(file)),
    loadImage("/etronic-logo.png"),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_SIZE;
  canvas.height = CANVAS_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  // base photo, cropped to fill the square
  drawCover(ctx, photo, CANVAS_SIZE);

  // soft top gradient, so the white logo stays legible over any photo
  const topGradient = ctx.createLinearGradient(0, 0, 0, CANVAS_SIZE * 0.22);
  topGradient.addColorStop(0, "rgba(10,10,10,0.55)");
  topGradient.addColorStop(1, "rgba(10,10,10,0)");
  ctx.fillStyle = topGradient;
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE * 0.22);

  // logo wordmark, top-left
  const logoW = CANVAS_SIZE * 0.26;
  const logoH = logoW * (logo.height / logo.width);
  ctx.drawImage(logo, 44, 40, logoW, logoH);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))),
      "image/jpeg",
      0.92
    );
  });
}
