import { useEffect, useState } from "react";

const Home = () => {
  const [img, setImg] = useState(null);
  const [imgBitMap, setImgBitMap] = useState(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!img) {
      setPreview(null);
      return;
    }

    const objectURL = URL.createObjectURL(img);
    setPreview(objectURL);

    return () => URL.revokeObjectURL(objectURL);
  }, [img]);

  useEffect(() => {
    if (!img) {
      setImgBitMap(null);
      return;
    }

    let bitmap,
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

  const handleEnhance = () => {
    console.log(imgBitMap);
  };

  return (
    <>
      <main className="min-h-screen w-full center flex-col gap-10  bg-gray-900 text-white">
        <section className="flex flex-col gap-2 justify-center items-center">
          <label
            htmlFor="uploadImg"
            className="px-8 py-4 border-2 border-dotted border-gray-500 rounded-lg hover:border-gray-300 transition font-medium cursor-pointer"
          >
            <span>Upload an Image</span>
            <input
              onChange={({ target }) => {
                setImg(target.files[0]);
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

        <section className="h-80 w-10/12 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="col-span-1  overflow-hidden ">
            {preview ? (
              <img
                src={preview}
                className="max-h-full max-w-full object-cover rounded-xl"
              />
            ) : (
              <div className="full center">No Image to preview</div>
            )}
          </div>
          <div className="col-span-1 center">Not Enhanced</div>
        </section>

        <div className="w-full h-auto center">
          <button
            onClick={handleEnhance}
            disabled={!imgBitMap}
            className="pill font-sans text-xl px-6
          py-2 bg-cyan-500 inset-shadow-cyan-200 shadow-cyan-500/60 "
          >
            Enhance
          </button>
        </div>
      </main>
    </>
  );
};

export default Home;
