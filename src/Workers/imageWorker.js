import * as ort from "onnxruntime-web/webgpu";
// import * as ortWASM from "onnxruntime-web";

ort.env.wasm.proxy = true;
ort.env.wasm.numThreads = navigator.hardwareConcurrency;

const MODEL_PATH = "/model/RealESRGAN_x4plus.onnx";

const MAX_IMAGE_DIMENSION = 2048;

let model = null;

// ------------------------------------
// 1. Initialize Model
// ------------------------------------

const loadModel = async (backend = "auto") => {
  if (model) {
    return model;
  }

  // WASM initialization
  if (backend === "wasm") {
    const session = await ort.InferenceSession.create(MODEL_PATH, {
      executionProviders: ["wasm"],
    });

    model = {
      session,
      runtime: ort,
      backend: "wasm",
    };

    return model;
  }

  try {
    // Check WebGPU availability
    if (!navigator.gpu) {
      throw new Error("WebGPU is not supported.");
    }

    const adapter = await navigator.gpu.requestAdapter();

    if (!adapter) {
      throw new Error("No WebGPU adapter available.");
    }

    // Initialize WebGPU session
    let session;
    try {
      session = await ort.InferenceSession.create(MODEL_PATH, {
        executionProviders: ["webgpu"],
      });
    } catch (error) {
      console.error("[WEBGPU SESSION ERROR]", error);
      console.error("[WEBGPU ERROR NAME]", error.name);
      console.error("[WEBGPU ERROR MESSAGE]", error.message);
      console.error("[WEBGPU ERROR STACK]", error.stack);

      throw error;
    }

    model = {
      session,
      runtime: ort,
      backend: "webgpu",
    };

    return model;
  } catch (error) {
    if (backend !== "auto") {
      throw error;
    }

    console.warn("WebGPU initialization failed. Switching to WASM:", error);

    return await loadModel("wasm");
  }
};

// ------------------------------------
// 2. Prepare Input Image
// ------------------------------------

const prepareInput = (bitmap) => {
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!ctx) {
    throw new Error("Unable to create canvas context.");
  }

  ctx.drawImage(bitmap, 0, 0);

  const imageData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);

  const { data, width, height } = imageData;
  const planeSize = width * height;
  const inputData = new Float32Array(3 * planeSize);

  for (let i = 0; i < planeSize; i++) {
    inputData[i] = data[i * 4] / 255;
    inputData[i + planeSize] = data[i * 4 + 1] / 255;
    inputData[i + planeSize * 2] = data[i * 4 + 2] / 255;
  }

  return {
    data: inputData,
    dimensions: [1, 3, height, width],
  };
};

// ------------------------------------
// 3. Run Inference
// ------------------------------------

const runInference = async (currentModel, data, dimensions) => {
  const { session, runtime } = currentModel;

  const inputTensor = new runtime.Tensor("float32", data, dimensions);

  try {
    const inputName = session.inputNames[0];
    const outputName = session.outputNames[0];

    const results = await session.run({
      [inputName]: inputTensor,
    });

    return results[outputName];
  } finally {
    inputTensor.dispose();
  }
};

// ------------------------------------
// 4. Process Output
// ------------------------------------

const processOutput = (output) => {
  const [batch, channels, height, width] = output.dims;

  if (batch !== 1 || channels !== 3) {
    throw new Error("Unexpected model output dimensions.");
  }

  const data = output.data;

  const imageDataArray = new Uint8ClampedArray(width * height * 4);

  const planeSize = width * height;

  for (let i = 0; i < planeSize; i++) {
    imageDataArray[i * 4] = data[i] * 255;

    imageDataArray[i * 4 + 1] = data[i + planeSize] * 255;

    imageDataArray[i * 4 + 2] = data[i + planeSize * 2] * 255;

    imageDataArray[i * 4 + 3] = 255;
  }

  return new ImageData(imageDataArray, width, height);
};

// ------------------------------------
// 5. Create Enhanced Image
// ------------------------------------

const createEnhancedImage = async (imageData) => {
  const canvas = new OffscreenCanvas(imageData.width, imageData.height);

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Unable to create output canvas.");
  }

  ctx.putImageData(imageData, 0, 0);

  return await createImageBitmap(canvas);
};

// ------------------------------------
// 6. Enhance Image
// ------------------------------------
let isProcessing = false;

const enhanceImage = async (file) => {
  if (!model) {
    throw new Error("Model is not loaded.");
  }

  isProcessing = true;

  // Decode image inside worker
  let output = null,
    bitmap = null,
    success = false,
    enhancedBitmap = null;

  try {
    bitmap = await createImageBitmap(file);

    if (
      bitmap.width > MAX_IMAGE_DIMENSION ||
      bitmap.height > MAX_IMAGE_DIMENSION
    ) {
      throw new Error("Maximum image dimension is 2048 pixels.");
    }

    const totalStartTime = performance.now();

    // Preprocessing
    const preprocessStart = performance.now();

    let data, dimensions;

    try {
      ({ data, dimensions } = prepareInput(bitmap));
    } catch (error) {
      error.stage = "PRE_PROCESSING";
      throw error;
    }

    const preprocessTime = performance.now() - preprocessStart;

    // Inference
    let inferenceTime = 0;

    try {
      try {
        const inferenceStart = performance.now();

        output = await runInference(model, data, dimensions);

        inferenceTime += performance.now() - inferenceStart;
      } catch (webgpuError) {
        if (model.backend !== "webgpu") {
          throw webgpuError;
        }

        output?.dispose();
        output = null;

        console.warn(
          "WebGPU inference failed. Switching to WASM:",
          webgpuError,
        );

        // Dispose failed session before replacing it
        try {
          await model.session.release();
        } catch (error) {
          console.warn("WebGPU session cleanup failed:", error);
        }

        model = null;

        await loadModel("wasm");

        // Update Model Status
        self.postMessage({
          type: "MODEL_LOADED",
          status: "ready (wasm)",
        });

        console.log("Inference started (wasm)");

        const inferenceStart = performance.now();

        output = await runInference(model, data, dimensions);

        inferenceTime += performance.now() - inferenceStart;
      }
    } catch (error) {
      error.stage = "INFERENCE";
      throw error;
    }

    // Postprocessing
    let postprocessTime, totalTime;

    try {
      const postprocessStart = performance.now();

      const imageData = processOutput(output);

      enhancedBitmap = await createEnhancedImage(imageData);

      postprocessTime = performance.now() - postprocessStart;

      totalTime = performance.now() - totalStartTime;
    } catch (error) {
      error.stage = "POST_PROCESSING";
      throw error;
    }

    success = true;
    return {
      bitmap: enhancedBitmap,
      backend: model.backend,
      timings: {
        preprocessing: preprocessTime,
        inference: inferenceTime,
        postprocessing: postprocessTime,
        total: totalTime,
      },
    };
  } finally {
    isProcessing = false;
    output?.dispose();
    bitmap?.close();

    if (!success) enhancedBitmap?.close();
  }
};

// ------------------------------------
// 7. Worker Message Handler
// ------------------------------------

// Note: onmessage do not work here
self.addEventListener("message", async ({ data }) => {
  // Ignore messages that don't belong to our application protocol.
  if (!data || typeof data.type !== "string") {
    console.warn("Ignoring unrecognized worker message:", data);
    return;
  }

  console.log("Incoming worker message:", data);
  const { type, requestId, payload } = data;

  try {
    switch (type) {
      case "LOAD_MODEL": {
        self.postMessage({
          type: "MODEL_STATUS",
          status: "loading",
        });

        try {
          const loadedModel = await loadModel(payload?.backend || "auto");

          self.postMessage({
            type: "MODEL_LOADED",
            backend: loadedModel.backend,
          });
        } catch (error) {
          self.postMessage({
            type: "MODEL_LOAD_ERROR",
            error: error.message,
          });
        }

        break;
      }

      case "ENHANCE_IMAGE": {
        if (!model) {
          throw new Error("Please load the model first.");
        }

        if (isProcessing) {
          self.postMessage({
            type: "PROCESSING_REJECTED",
            requestId,
            message: "Another image is currently being processed!",
          });
          return;
        }

        self.postMessage({
          type: "PROCESSING_STARTED",
          requestId,
        });

        const result = await enhanceImage(payload.file);

        self.postMessage(
          {
            type: "IMAGE_ENHANCED",
            requestId,
            bitmap: result.bitmap,
            backend: result.backend,
            timings: result.timings,
          },
          [result.bitmap],
        );

        break;
      }

      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  } catch (error) {
    console.error("Worker error:", error);

    self.postMessage({
      type: error.stage ? `${error.stage}_ERROR` : "WORKER_ERROR",
      requestId,
      error: error.message,
    });
  }
});

// Unexpected ERROR Handling
self.addEventListener("error", (event) => {
  console.error("Unexpected Worker error:", event.message);

  self.postMessage({
    type: "WORKER_RUNTIME_ERROR",
    error: event.message || "Unexpected worker error.",
  });
});

self.addEventListener("unhandledrejection", (event) => {
  console.error("Unhandled Worker rejection:", event.reason);

  self.postMessage({
    type: "WORKER_UNHANDLED_REJECTION",
    error: event.reason?.message || String(event.reason),
  });
});
