import type { ImageBinding } from "../../lib/worker-context";

export async function optimizeWorkerImage(images: ImageBinding, bytes: Buffer) {
  const stream = () => new Response(new Uint8Array(bytes)).body!;
  const meta = await images.info(stream());
  if (!["image/jpeg", "image/png", "image/webp", "jpeg", "png", "webp"].includes(meta.format) ||
      !meta.width || !meta.height || meta.width * meta.height > 20000000 ||
      bytes.includes(Buffer.from("acTL")) || bytes.includes(Buffer.from("ANIM"))) {
    throw new Error("Unsupported image");
  }
  const output = await images.input(stream())
    .transform({ width: 1800, height: 1800, fit: "scale-down" })
    .output({ format: "image/webp", quality: 85, anim: false });
  const data = Buffer.from(await output.response().arrayBuffer());
  if (data.length > 5 * 1024 * 1024) throw new Error("Image too large");
  const info = await images.info(new Response(new Uint8Array(data)).body!);
  if (!info.width || !info.height || info.width > 1800 || info.height > 1800)
    throw new Error("Invalid optimized image");
  return { data, info: { width: info.width, height: info.height } };
}
