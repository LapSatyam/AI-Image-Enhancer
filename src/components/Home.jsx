import { useEffect, useRef, useState } from "react";
import * as ort from "onnxruntime-web";

const modelPath = "/model/RealESRGAN_x4plus.onnx";

const Home = () => {
  const [img, setImg] = useState(null);
  const [imgBitMap, setImgBitMap] = useState(null);
  const [preview, setPreview] = useState(null);
  const [modelStatus, setModelStatus] = useState("not loaded");
  const [modelError, setModelError] = useState("");

  const canvasRef = useRef(null);
  const inputTensorRef = useRef(null);
  const modelSessionRef = useRef(null);

  // 1. Create and revoke object URL for the <img> preview
  useEffect(() => {
    if (!img) {
      setPreview(null);
      return;
    }

    const objectURL = URL.createObjectURL(img);
    setPreview(objectURL);

    return () => URL.revokeObjectURL(objectURL);
  }, [img]);

  // 2. Decode the File into an ImageBitmap asynchronously
  useEffect(() => {
    if (!img) {
      setImgBitMap(null);
      return;
    }

    let bitmap = null,
      isCancelled = false;

    const processImage = async () => {
      try {
        bitmap = await createImageBitmap(img);

        if (!isCancelled) {
          setImgBitMap(bitmap);
        } else {
          bitmap.close();
        }
      } catch (err) {
        console.error("Image processing failed:", err);
      }
    };

    processImage();

    return () => {
      isCancelled = true;
      bitmap?.close();
    };
  }, [img]);

  // 3. Draw onto the canvas ONLY after imgBitMap is ready
  useEffect(() => {
    const canvasEle = canvasRef.current;
    if (!canvasEle) return;

    const ctx = canvasEle.getContext("2d", { willReadFrequently: true });

    if (!ctx) return;

    if (!imgBitMap) {
      return ctx.clearRect(0, 0, canvasEle.width, canvasEle.height);
    }

    // Match internal canvas resolution to the actual image dimensions
    canvasEle.width = imgBitMap.width;
    canvasEle.height = imgBitMap.height;

    ctx.drawImage(imgBitMap, 0, 0);

    // Convert/normalize RGBA data to Float32Array  0-1
    const normalizeRGB = () => {
      if (!canvasRef.current || !imgBitMap) return;

      const { data } = ctx.getImageData(
        0,
        0,
        canvasRef.current.width,
        canvasRef.current.height,
      );

      const pixelCount = data.length / 4;
      const floats = new Float32Array(pixelCount * 3);

      for (let i = 0; i < pixelCount; i++) {
        const rgbaIdx = i * 4;

        floats[i] = data[rgbaIdx] / 255; // R
        floats[i + pixelCount] = data[rgbaIdx + 1] / 255; // G
        floats[i + 2 * pixelCount] = data[rgbaIdx + 2] / 255; // B
      }

      return floats;
    };

    const float32Data = normalizeRGB();

    const inputTensor = new ort.Tensor("float32", float32Data, [
      1,
      3,
      imgBitMap.height,
      imgBitMap.width,
    ]);

    inputTensorRef.current = inputTensor;
  }, [imgBitMap]);

  const handleLoadModel = async () => {
    if (modelSessionRef.current) return;

    setModelStatus("loading");
    setModelError("");

    try {
      modelSessionRef.current = await ort.InferenceSession.create(modelPath);

      setModelStatus("ready");

      console.log("Model loaded:", modelSessionRef.current);
    } catch (err) {
      console.error("Error loading ONNX model:", err);

      setModelError(err.message);
      setModelStatus("error");
    }
  };

  const handleEnhance = () => {
    if (!canvasRef.current || !imgBitMap) return;
  };

  return (
    <>
      <main className="min-h-screen w-full center flex-col gap-10  bg-gray-900 text-white">
        <div className="absolute top-1 right-2 font-semibold p-3 capitalize">
          Model Status: {modelStatus}
        </div>
        {/* Section 1 */}
        <section className="flex flex-col gap-2 justify-center items-center">
          <label
            htmlFor="uploadImg"
            className="px-8 py-4 border-2 border-dotted border-gray-500 rounded-lg hover:border-gray-300 transition font-medium cursor-pointer"
          >
            <span>Upload an Image</span>
            <input
              onChange={({ target }) => {
                if (target.files?.[0]) {
                  setImgBitMap(null);
                  inputTensorRef.current = null;
                  setImg(target.files[0]);
                }

                target.value = "";
              }}
              hidden
              type="file"
              name="uploadImg"
              id="uploadImg"
              accept="image/png, image/jpeg"
            />
          </label>
          <h2>
            File Name:{" "}
            <span className="font-mono font-semibold">
              {img ? img.name : "No Image Uploaded!"}
            </span>{" "}
          </h2>
        </section>

        {/* Section 2 */}
        <section className="h-90 w-full grid grid-cols-1 md:grid-cols-3  gap-4 px-2">
          {/* Preview Image */}
          <div className="col-span-1 overflow-hidden ">
            {preview ? (
              <img src={preview} className="h-full w-full object-contain" />
            ) : (
              <div className="full center">No Image to preview</div>
            )}
          </div>

          {/* Canvas Image */}
          <div className="col-span-1 overflow-hidden ">
            <canvas
              ref={canvasRef}
              className="h-full w-full object-contain"
            ></canvas>
          </div>

          {/* Enhanced Image */}
          <div className="col-span-1 center">Not Enhanced</div>
        </section>

        {/* Section 3 */}
        <section className="w-full h-auto center gap-5">
          <button
            onClick={handleEnhance}
            disabled={!imgBitMap}
            className="pill font-sans text-xl px-6
          py-2 bg-cyan-500 inset-shadow-cyan-200 shadow-cyan-500/60 "
          >
            Enhance
          </button>

          <button
            onClick={handleLoadModel}
            disabled={modelStatus === "loading"}
            className="pill font-sans text-xl px-6 py-2 disable bg-amber-400 inset-shadow-amber-200 shadow-amber-400/60"
          >
            Load Model
          </button>
        </section>
      </main>
    </>
  );
};

export default Home;
