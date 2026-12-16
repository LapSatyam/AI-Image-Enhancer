import { useEffect, useRef, useState } from "react";

import ImagePreview from "../Components/ImagePreview";

import { loadModel, runInference } from "../Services/modelService";

import { prepareInput, processOutput } from "../Utils/imageProcessing";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 2048;

const validateImage = async (file) => {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please upload a valid image.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Image size must be below 10 MB.");
  }

  const bitmap = await createImageBitmap(file);

  const isValid =
    bitmap.width <= MAX_IMAGE_DIMENSION && bitmap.height <= MAX_IMAGE_DIMENSION;

  bitmap.close();

  if (!isValid) {
    throw new Error("Maximum image dimension is 2048 pixels.");
  }
};

const Home = () => {
  const [img, setImg] = useState(null);
  const [imgBitMap, setImgBitMap] = useState(null);
  const [preview, setPreview] = useState(null);

  const [modelStatus, setModelStatus] = useState("not loaded");
  const [isEnhanced, setIsEnhanced] = useState("not started");
  const [modelError, setModelError] = useState("");

  const [isProcessing, setIsProcessing] = useState(false);

  const canvasRef = useRef(null);
  const inputDataRef = useRef(null);
  const modelSessionRef = useRef(null);

  const requestIdRef = useRef(0);

  // 1. Create and revoke image preview URL
  useEffect(() => {
    if (!img) {
      return setPreview(null);
    }

    const objectURL = URL.createObjectURL(img);

    setPreview(objectURL);
    setIsEnhanced("not started");
    setIsProcessing(false);

    return () => URL.revokeObjectURL(objectURL);
  }, [img]);

  // 2. Decode image into ImageBitmap
  useEffect(() => {
    if (!img) {
      setImgBitMap(null);
      return;
    }

    let bitmap;
    let isCancelled = false;

    const processImage = async () => {
      try {
        bitmap = await createImageBitmap(img);

        if (!isCancelled) {
          setImgBitMap(bitmap);
        } else {
          bitmap.close();
        }
      } catch (error) {
        console.error("Image processing failed:", error);
      }
    };

    processImage();

    return () => {
      isCancelled = true;
      bitmap?.close();
    };
  }, [img]);

  // 3. Prepare input image
  useEffect(() => {
    if (!imgBitMap) return;

    const canvas = canvasRef.current;

    if (!canvas) return;

    try {
      // Prepare input data
      const { data, dimensions } = prepareInput(imgBitMap);

      inputDataRef.current = {
        data,
        dimensions,
      };

      // Display original image on canvas initially
      canvas.width = imgBitMap.width;
      canvas.height = imgBitMap.height;

      const ctx = canvas.getContext("2d");

      ctx.drawImage(imgBitMap, 0, 0);
    } catch (error) {
      console.error("Image preprocessing failed:", error);
    }
  }, [imgBitMap]);

  // 4. Load model
  const handleLoadModel = async () => {
    if (modelSessionRef.current || modelStatus.startsWith("loading")) return;

    setModelStatus("loading");
    setModelError("");

    try {
      const model = await loadModel();

      modelSessionRef.current = model;

      setModelStatus(`ready (${model.backend})`);

      console.log("Model loaded:", model);
    } catch (error) {
      console.error("Model loading failed:", error);

      setModelError(error.message);

      setModelStatus("error");
    }
  };

  // 5. Enhance image
  const handleEnhance = async () => {
    if (!modelSessionRef.current || !inputDataRef.current) return;

    const requestId = ++requestIdRef.current;

    try {
      setIsProcessing(true);
      setIsEnhanced("started");

      const { data, dimensions } = inputDataRef.current;

      const totalStartTime = performance.now();
      const startTime = performance.now();

      const output = await runInference(
        modelSessionRef.current,
        data,
        dimensions,
      );

      const inferenceTime = performance.now() - startTime;
      console.log(`Inference: ${(inferenceTime / 1000).toFixed(2)} ms`);

      try {
        // Ignore outdated reference results
        if (requestId !== requestIdRef.current) return;

        const postprocessStart = performance.now();

        const imageData = processOutput(output);

        const postprocessTime = performance.now() - postprocessStart;
        console.log(
          `Postprocessing: ${(postprocessTime / 1000).toFixed(2)} ms`,
        );

        const totalTime = performance.now() - totalStartTime;
        console.log(`Total time: ${(totalTime / 1000).toFixed(2)}s`);

        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");

        if (!canvas || !ctx) {
          throw new Error("Canvas is unavailable.");
        }

        canvas.width = imageData.width;
        canvas.height = imageData.height;

        ctx.putImageData(imageData, 0, 0);

        setIsEnhanced("completed");
      } finally {
        output.dispose();
      }
    } catch (error) {
      // Here too (171)
      if (requestId !== requestIdRef.current) return;

      console.error("Inference failed:", error);
      setIsEnhanced("error");
    } finally {
      if (requestId === requestIdRef.current) {
        setIsProcessing(false);
      }
    }
  };

  // 7. Handle image upload
  const handleImageUpload = ({ target }) => {
    const file = target.files?.[0];

    if (!file) return;

    validateImage(file);

    requestIdRef.current++;

    setImgBitMap(null);

    inputDataRef.current = null;

    setIsEnhanced("not started");
    setIsProcessing(false);

    setImg(file);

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
            !imgBitMap ||
            !modelSessionRef.current ||
            modelStatus.startsWith("loading") ||
            isProcessing ||
            isEnhanced.startsWith("completed")
          }
          className="rounded-full px-6 py-2 text-xl bg-cyan-500 text-black disabled:opacity-40"
        >
          Enhance
        </button>

        <button
          onClick={handleLoadModel}
          disabled={
            modelStatus === "loading" || modelStatus.startsWith("ready")
          }
          className="rounded-full px-6 py-2 text-xl bg-amber-400 text-black disabled:opacity-40"
        >
          Load Model
        </button>
      </section>
    </main>
  );
};

export default Home;
