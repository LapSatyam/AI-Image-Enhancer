import * as ortWebGPU from "onnxruntime-web/webgpu";
import * as ortWASM from "onnxruntime-web";

ortWASM.env.wasm.proxy = true;

const modelPath = "/model/RealESRGAN_x4plus.onnx";

// Initialize model
export const loadModel = async () => {
  try {
    // Check WebGPU availability
    if (!navigator.gpu) {
      throw new Error("WebGPU is not supported");
    }

    // Check GPU adapter
    const adapter = await navigator.gpu.requestAdapter();

    if (!adapter) {
      throw new Error("No WebGPU adapter available");
    }

    // Initialize WebGPU session
    const session = await ortWebGPU.InferenceSession.create(modelPath, {
      executionProviders: ["webgpu"],
    });

    return {
      session,
      backend: "webgpu",
      runtime: ortWebGPU,
    };
  } catch (webgpuError) {
    console.warn("WebGPU initialization failed:", webgpuError);

    try {
      // Initialize WASM session
      const session = await ortWASM.InferenceSession.create(modelPath, {
        executionProviders: ["wasm"],
      });

      return {
        session,
        backend: "wasm",
        runtime: ortWASM,
      };
    } catch (wasmError) {
      console.error("WebGPU error:", webgpuError);
      console.error("WASM error:", wasmError);

      throw new Error(
        `Model initialization failed. WASM: ${wasmError.message}`,
      );
    }
  }
};

// Execute model inference
export const runInference = async (model, inputData, dimensions) => {
  const { session, runtime } = model;

  const inputTensor = new runtime.Tensor("float32", inputData, dimensions);

  const inputName = session.inputNames[0];
  const outputName = session.outputNames[0];

  try {
    const results = await session.run({
      [inputName]: inputTensor,
    });
    return results[outputName];
  } finally {
    inputTensor.dispose();
  }
};
