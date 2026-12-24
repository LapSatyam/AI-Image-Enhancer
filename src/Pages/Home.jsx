import { useEffect, useRef, useState } from "react";

import ImagePreview from "../Components/ImagePreview";

import {
  createImageWorker,
  loadWorkerModel,
  enhanceImage,
} from "../Services/workerService";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 2048;

const Home = () => {
  const [img, setImg] = useState(null);
  const [preview, setPreview] = useState(null);

  const [modelStatus, setModelStatus] = useState("not loaded");
  const [modelError, setModelError] = useState("");

  const [isProcessing, setIsProcessing] = useState(false);
  const [isEnhanced, setIsEnhanced] = useState("not started");

  const workerRef = useRef(null);
  const canvasRef = useRef(null);

  const requestIdRef = useRef(0);

  // ------------------------------------
  // 1. Initialize Worker
  // ------------------------------------

  useEffect(() => {
    const worker = createImageWorker();

    workerRef.current = worker;

    worker.onmessage = (event) => {
      const { type, requestId, error, backend, bitmap, timings, status } =
        event.data;

      switch (type) {
        case "MODEL_STATUS":
          setModelStatus(status);
          break;

        case "MODEL_LOADED":
          setModelStatus(`ready (${backend})`);
          setModelError("");

          console.log("Model loaded:", backend);
          break;

        case "PROCESSING_STARTED":
          if (requestId === requestIdRef.current) {
            setIsProcessing(true);
            setIsEnhanced("started");
          }
          break;

        case "IMAGE_ENHANCED": {
          if (requestId !== requestIdRef.current) {
            bitmap.close();
            break;
          }

          const canvas = canvasRef.current;

          if (!canvas) {
            bitmap.close();
            break;
          }

          canvas.width = bitmap.width;
          canvas.height = bitmap.height;

          const ctx = canvas.getContext("2d");

          if (!ctx) {
            bitmap.close();

            setModelError("Unable to initialize canvas.");
            setIsProcessing(false);
            setIsEnhanced("error");

            break;
          }

          ctx.drawImage(bitmap, 0, 0);
          bitmap.close();

          setIsEnhanced("completed");
          setIsProcessing(false);

          console.log("Backend:", backend);

          console.table({
            preprocessing: `${(timings.preprocessing / 1000).toFixed(2)} s`,

            inference: `${(timings.inference / 1000).toFixed(2)} s`,

            postprocessing: `${(timings.postprocessing / 1000).toFixed(2)} s`,

            total: `${(timings.total / 1000).toFixed(2)} s`,
          });

          break;
        }

        case "WORKER_ERROR":
          console.error("Worker error:", error);

          setModelError(error);
          setIsProcessing(false);
          setModelStatus((previous) =>
            previous === "loading" ? "error" : previous,
          );
          setIsEnhanced("error");

          break;

        default:
          console.warn("Unknown worker response:", type);
      }
    };

    worker.onerror = (error) => {
      console.error("Worker crashed:", error);

      setModelError("Worker encountered an unexpected error.");
      setIsProcessing(false);
      setIsEnhanced("error");
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  // ------------------------------------
  // 2. Image Preview URL
  // ------------------------------------

  useEffect(() => {
    if (!img) return setPreview(null);

    const objectURL = URL.createObjectURL(img);

    setPreview(objectURL);

    return () => {
      URL.revokeObjectURL(objectURL);
    };
  }, [img]);

  // ------------------------------------
  // 3. Load Model
  // ------------------------------------

  const handleLoadModel = () => {
    if (
      !workerRef.current ||
      modelStatus === "loading" ||
      modelStatus.startsWith("ready")
    )
      return;

    setModelError("");
    setModelStatus("loading");
    loadWorkerModel(workerRef.current);
  };

  // ------------------------------------
  // 4. Enhance Image
  // ------------------------------------

  const handleEnhance = () => {
    if (
      !workerRef.current ||
      !img ||
      !modelStatus.startsWith("ready") ||
      isProcessing
    )
      return;

    const requestId = ++requestIdRef.current;

    setModelError("");
    setIsProcessing(true);
    enhanceImage(workerRef.current, img, requestId);
  };

  // ------------------------------------
  // 5. Handle Image Upload
  // ------------------------------------

  const handleImageUpload = async ({ target }) => {
    const file = target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setModelError("Please upload a valid image.");
      return (target.value = "");
    }

    if (file.size > MAX_FILE_SIZE) {
      setModelError("Image size must be below 10 MB.");
      return (target.value = "");
    }
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    bitmap.close();

    if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
      setModelError(`Image dimension must be below ${MAX_IMAGE_DIMENSION}px.`);
      return (target.value = "");
    }

    // Invalidate previous requests
    requestIdRef.current++;

    setImg(file);

    setModelError("");
    setIsEnhanced("not started");
    setIsProcessing(false);

    // Clear previous enhanced image
    const canvas = canvasRef.current;

    if (canvas) {
      const ctx = canvas.getContext("2d");

      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    target.value = "";
  };

  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center gap-10 bg-gray-900 text-white py-10">
      {/* Model Status */}
      <div className="absolute top-1 right-2 font-semibold p-3 capitalize">
        Model Status: {modelStatus}
      </div>

      {/* Image Upload */}
      <section className="flex flex-col gap-4 items-center">
        <label
          htmlFor="uploadImg"
          className="px-8 py-4 border-2 border-dotted border-gray-500 rounded-lg hover:border-gray-300 transition font-medium cursor-pointer"
        >
          Upload an Image
          <input
            onChange={handleImageUpload}
            hidden
            type="file"
            name="uploadImg"
            id="uploadImg"
            accept="image/png, image/jpeg"
          />
        </label>
      </section>

      {/* Image Preview */}
      <ImagePreview
        preview={preview}
        isEnhanced={isEnhanced}
        canvasRef={canvasRef}
        img={img}
      />

      {/* Error Message */}
      {modelError && <p className="text-red-400 text-sm">{modelError}</p>}

      {/* Controls */}
      <section className="flex gap-5">
        <button
          onClick={handleEnhance}
          disabled={
            !img ||
            !modelStatus.startsWith("ready") ||
            isProcessing ||
            isEnhanced === "completed"
          }
          className="rounded-full cursor-pointer px-6 py-2 text-xl bg-cyan-500 text-black disabled:opacity-40"
        >
          Enhance
        </button>

        <button
          onClick={handleLoadModel}
          disabled={
            modelStatus === "loading" || modelStatus.startsWith("ready")
          }
          className="rounded-full cursor-pointer px-6 py-2 text-xl bg-amber-400 text-black disabled:opacity-40"
        >
          Load Model
        </button>
      </section>
    </main>
  );
};

export default Home;
