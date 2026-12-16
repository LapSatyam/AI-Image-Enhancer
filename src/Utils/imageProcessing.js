// Prepare image for model inference
export const prepareInput = (imageBitmap) => {
  const { width, height } = imageBitmap;

  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  ctx.drawImage(imageBitmap, 0, 0);

  const { data } = ctx.getImageData(0, 0, width, height);

  const pixelCount = width * height;

  const floats = new Float32Array(pixelCount * 3);

  for (let i = 0; i < pixelCount; i++) {
    const rgbaIndex = i * 4;

    floats[i] = data[rgbaIndex] / 255;

    floats[i + pixelCount] = data[rgbaIndex + 1] / 255;

    floats[i + pixelCount * 2] = data[rgbaIndex + 2] / 255;
  }

  return {
    data: floats,
    dimensions: [1, 3, height, width],
  };
};

// Convert output tensor into ImageData
export const processOutput = (outputTensor) => {
  const outputData = outputTensor.data;

  const [batch, channels, height, width] = outputTensor.dims;

  if (batch !== 1 || channels !== 3 || height <= 0 || width <= 0) {
    throw new Error("Unexpected output tensor dimensions");
  }

  const pixelCount = width * height;

  const rgbaData = new Uint8ClampedArray(pixelCount * 4);

  for (let i = 0; i < pixelCount; i++) {
    const pixelIndex = i * 4;

    const r = outputData[i];
    const g = outputData[i + pixelCount];
    const b = outputData[i + pixelCount * 2];

    rgbaData[pixelIndex] = Math.round(
      Math.max(0, Math.min(1, r)) * 255,
    );

    rgbaData[pixelIndex + 1] = Math.round(
      Math.max(0, Math.min(1, g)) * 255,
    );

    rgbaData[pixelIndex + 2] = Math.round(
      Math.max(0, Math.min(1, b)) * 255,
    );

    rgbaData[pixelIndex + 3] = 255;
  }

  return new ImageData(rgbaData, width, height);
};