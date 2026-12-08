/**
 * Resizes and compresses a browser File to a compact JPEG data URL suitable for D1 storage.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 900,
  quality = 0.78
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("অনুগ্রহ করে একটি সঠিক ইমেজ ফাইল (JPG/PNG/WebP) নির্বাচন করুন।");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("ইমেজ ফাইলটি ১০ মেগাবাইটের বেশি। অনুগ্রহ করে ছোট ফাইল দিন।");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ইমেজ পড়া যায়নি।"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("ইমেজ প্রসেস করা যায়নি।"));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("ব্রাউজার ক্যানভাস সাপোর্ট করে না।"));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
