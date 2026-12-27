const MAX_FILE_SIZE = 10 * 1024 * 1024;

const MAX_IMAGE_WIDTH = 2048;
const MAX_IMAGE_HEIGHT = 2048;

const MAX_TOTAL_PIXELS = 5_000_000;

const SUPPORTED_FORMATS = ["image/jpeg", "image/png", "image/webp"];

const validateImage = async (file) => {
  if (!SUPPORTED_FORMATS.includes(file.type)) {
    return {
      valid: false,
      error: "Unsupported image format.",
    };
  }

  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: "File size must be below 10 MB.",
    };
  }

  let bitmap;

  try {
    bitmap = await createImageBitmap(file);

    const { width, height } = bitmap;

    if (width > MAX_IMAGE_WIDTH) {
      return {
        valid: false,
        error: `Image width cannot exceed ${MAX_IMAGE_WIDTH}px.`,
      };
    }

    if (height > MAX_IMAGE_HEIGHT) {
      return {
        valid: false,
        error: `Image height cannot exceed ${MAX_IMAGE_HEIGHT}px.`,
      };
    }

    const totalPixels = width * height;

    if (totalPixels > MAX_TOTAL_PIXELS) {
      return {
        valid: false,
        error: `Image cannot exceed ${MAX_TOTAL_PIXELS.toLocaleString()} pixels.`,
      };
    }

    return {
      valid: true,
      width,
      height,
      totalPixels,
    };
  } catch (error) {
    return {
      valid: false,
      error: "Unable to decode image. Please upload a valid image.",
    };
  } finally {
    bitmap?.close();
  }
};

export default validateImage;
