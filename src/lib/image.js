export const MAX_IMAGES = 10; // 한 글에 올릴 수 있는 최대 장수 (DB는 30장까지 허용하므로 이 숫자만 바꾸면 됩니다)
const MAX_BYTES = 5 * 1024 * 1024;
const check = (b) => { if (b.size > MAX_BYTES) throw new Error("이미지는 5MB 이하만 올릴 수 있습니다"); return b; };

// 차트 캡처처럼 큰 이미지는 가로 1600px 이하 WebP로 줄여 올립니다 (용량 절약 + 촬영 위치 등 EXIF 제거).
// GIF이거나 변환이 안 되는 브라우저에서는 원본을 그대로 사용합니다.
export async function shrink(file, max = 1600) {
  if (file.type === "image/gif") return check(file);
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / bmp.width);
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/webp", 0.85));
    if (blob && blob.type === "image/webp") return check(blob);
  } catch (e) { /* 원본 사용 */ }
  return check(file);
}
