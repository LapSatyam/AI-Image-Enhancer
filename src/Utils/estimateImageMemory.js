import { IMAGE_SCALE_FACTOR, MAX_OUTPUT_MEMORY } from "../Config/imageConfig";

const estimateImageMemory = (width, height) => {
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return {
      allowed: false,
      error: "Invalid image dimensions.",
    };
  }

  const outputWidth = width * IMAGE_SCALE_FACTOR;
  const outputHeight = height * IMAGE_SCALE_FACTOR;

  const outputMemory = outputWidth * outputHeight * 3 * 4;

  if (outputMemory > MAX_OUTPUT_MEMORY) {
    return {
      allowed: false,
      error: "Estimated output memory exceeds the processing limit.",
    };
  }

  return {
    allowed: true,
    outputWidth,
    outputHeight,
    estimatedMemoryMb: (outputMemory / (1024 * 1024)).toFixed(2),
  };
};

export default estimateImageMemory;
