import { useEffect, useRef, useState } from "react";

import ImagePreview from "../components/ImagePreview";

import { loadModel, runInference } from "../Services/modelService";

import { prepareInput, processOutput } from "../Utils/imageProcessing";

const Home = () => {
  const [img, setImg] = useState(null);
  const [imgBitMap, setImgBitMap] = useState(null);
  const [preview, setPreview] = useState(null);

  const [modelStatus, setModelStatus] = useState("not loaded");
  const [isEnhanced, setIsEnhanced] = useState("not started");
  const [modelError, setModelError] = useState("");

  const [outputTensor, setOutputTensor] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const canvasRef = useRef(null);
  const inputDataRef = useRef(null);
  const modelSessionRef = useRef(null);

  // 1. Create and revoke image preview URL
  useEffect(() => {
    if (!img) {
      return setPreview(null);
    }

    const objectURL = URL.createObjectURL(img);

    setPreview(objectURL);
    setIsEnhanced("not started");
    setIsProcessing(false)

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

  // 4. Display enhanced image
  useEffect(() => {
    if (!outputTensor) return;

    try {
      const imageData = processOutput(outputTensor);

      const canvas = canvasRef.current;

      canvas.width = imageData.width;
      canvas.height = imageData.height;

      const ctx = canvas.getContext("2d");

      ctx.putImageData(imageData, 0, 0);

      setIsEnhanced("completed");
    } catch (error) {
      console.error("Output processing failed:", error);
    }
  }, [outputTensor]);

  // 5. Load model
  const handleLoadModel = async () => {
    if (modelSessionRef.current) return;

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

  // 6. Enhance image
  const handleEnhance = async () => {
    if (!modelSessionRef.current || !inputDataRef.current) {
      return;
    }

    try {
      setIsProcessing(true);
      setIsEnhanced("started");

      console.log("Starting inference...");
      const startTime = performance.now();

      const { data, dimensions } = inputDataRef.current;

      const output = await runInference(
        modelSessionRef.current,
        data,
        dimensions,
      );

      const endTime = performance.now();

      console.log(
        `Inference completed in ${(endTime - startTime) / 1000} seconds`,
      );

      setOutputTensor(output);
    } catch (error) {
      console.error("Inference failed:", error);
      setIsEnhanced("error");
    }finally{
      setIsProcessing(false);
    }
  };

  // 7. Handle image upload
  const handleImageUpload = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setImgBitMap(null);

    inputDataRef.current = null;

    setOutputTensor(null);
    setIsEnhanced("not started");
    setIsProcessing(false)

    setImg(file);

    event.target.value = "";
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
