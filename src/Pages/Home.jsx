import { useEffect, useRef, useState } from "react";

import ImagePreview from "../Components/ImagePreview";

import {
  createImageWorker,
  loadWorkerModel,
  enhanceImage,
} from "../Services/workerService";
import { ImageUp } from "lucide-react";
import validateImage from "../Utils/validateImage";
import estimateImageMemory from "../Utils/estimateImageMemory";

const Home = () => {
  const [img, setImg] = useState(null);
  const [preview, setPreview] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [modelStatus, setModelStatus] = useState("not loaded");
  const [workerStatus, setWorkerStatus] = useState("initializing");
  const [modelError, setModelError] = useState("");
  const [isEnhanced, setIsEnhanced] = useState("not started");

  const workerRef = useRef(null);
  const canvasRef = useRef(null);

  const requestIdRef = useRef(0);

  // ------------------------------------
  // 1. Initialize Worker
  // ------------------------------------

  useEffect(() => {
    restartWorker();

    return () => {
      workerRef.current?.terminate();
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
  // 3. Handle Load Model
  // ------------------------------------

  const handleLoadModel = () => {
    if (
      !workerRef.current ||
      modelStatus === "loading" ||
      modelStatus.startsWith("ready")
    ) {
      if (!workerRef.current)
        return setModelError("Worker is unavailable. Please restart it.");
      return;
    }

    setModelError("");
    setModelStatus("loading");
    loadWorkerModel(workerRef.current);
  };

  // ------------------------------------
  // 4. Handle Enhance Image
  // ------------------------------------

  const handleEnhance = () => {
    if (
      !workerRef.current ||
      !img ||
      !modelStatus.startsWith("ready") ||
      isProcessing
    ) {
      if (!workerRef.current) {
        return setModelError("Worker is unavailable. Please restart it.");
      }
      return;
    }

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

    if (isProcessing) {
      setModelError("Another image is being proceed, Please wait!");
      return (target.value = "");
    }
    setModelError("");

    // Validate image with dimension, height, width and total pixel count
    try {
      const { valid, error = "", width, height } = await validateImage(file);
      if (!valid) {
        setModelError(error);
        return (target.value = "");
      }

      const { allowed, error: memoryError } = estimateImageMemory(
        width,
        height,
      );
      if (!allowed) {
        setModelError(memoryError);
        return (target.value = "");
      }
    } catch (error) {
      console.error("Can't validate image:", error.message);

      setModelError(
        "Something went wrong while validating the image, Please upload another image!",
      );

      return (target.value = "");
    }

    // Invalidate previous requests
    requestIdRef.current++;

    setImg(file);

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

  // ------------------------------------
  // 6. Handle Worker Error
  // ------------------------------------

  const handleWorkerError = (event) => {
    console.error("Worker crashed:", event.message);

    setWorkerStatus("error");
    setModelStatus("error");
    setModelError("Worker encountered an unexpected error.");
    setIsProcessing(false);
    setIsEnhanced("error");

    workerRef.current?.terminate();
    workerRef.current = null;
  };

  // ------------------------------------
  // 7. Restart Worker
  // ------------------------------------

  const restartWorker = () => {
    // Terminate worker if available
    workerRef.current?.terminate();

    // Create new Worker
    const worker = createImageWorker();

    worker.addEventListener("error", handleWorkerError);

    worker.addEventListener("messageerror", () => {
      handleWorkerError({
        message: "Unable to receive data from Worker.",
      });
    });

    workerRef.current = worker;

    setWorkerStatus("ready");

    worker.onmessage = ({ data }) => {
      const {
        type,
        requestId,
        error,
        backend,
        bitmap,
        timings,
        status,
        message,
      } = data;

      switch (type) {
        case "MODEL_STATUS":
          setModelStatus(status);
          break;

        case "MODEL_LOAD_ERROR":
          console.error(error);
          setModelError(error);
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

        case "PROCESSING_REJECTED":
          setModelError(message);
          setIsProcessing(false);
          setIsEnhanced("error");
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

          try {
            ctx.drawImage(bitmap, 0, 0);
          } catch (error) {
            console.error("Error occured while drawing image!");

            setModelError("Failed to draw image");
            setIsProcessing(false);
            setIsEnhanced("error")
          } finally {
            bitmap.close();
          }

          setIsEnhanced("completed");
          setIsProcessing(false);
          setModelError("");

          console.log("Backend:", backend);

          console.table({
            preprocessing: `${(timings.preprocessing / 1000).toFixed(2)} s`,

            inference: `${(timings.inference / 1000).toFixed(2)} s`,

            postprocessing: `${(timings.postprocessing / 1000).toFixed(2)} s`,

            total: `${(timings.total / 1000).toFixed(2)} s`,
          });

          break;
        }

        case "WORKER_ERROR": {
          if (requestId === requestIdRef.current) {
            console.error("Worker error:", error);

            setModelError(error);
            setIsProcessing(false);
            setModelStatus((previous) =>
              previous === "loading" ? "error" : previous,
            );
            setIsEnhanced("error");
          }
          break;
        }

        case "WORKER_RUNTIME_ERROR": {
          setModelError(error);
          setIsProcessing(false);
          setIsEnhanced("failed");
          break;
        }

        case "WORKER_UNHANDLED_REJECTION": {
          setModelError(error);
          setIsProcessing(false);
          setIsEnhanced("failed");
          break;
        }
        default:
          console.warn("Unknown worker response:", type);
      }
    };
  };

  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center gap-6 bg-gray-900 text-gray-200 relative">
      {/* Model Status */}
      <nav className="absolute top-0 left-0 w-full font-semibold px-2.5 py-2 capitalize flex justify-between items-center">
        <div>Model Status: {modelStatus}</div>
        {workerStatus === "error" && (
          <button
            className="rounded-lg cursor-pointer px-4 py-1 text-lg bg-orange-600 text-white translate-x-7 active:bg-orange-600/40 "
            onClick={restartWorker}
          >
            Restart Worker
          </button>
        )}
        <div>Model Name: RealESRGAN_x4plus</div>
      </nav>

      {/* Image Upload */}
      <section className="flex flex-col gap-4 items-center">
        <label
          htmlFor="uploadImg"
          className="px-8 pl-6.5 py-4 border-2 border-dotted border-gray-500 rounded-lg hover:border-gray-300 transition font-medium cursor-pointer flex items-center gap-1.5 hover:text-white"
        >
          <ImageUp size={30} />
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
