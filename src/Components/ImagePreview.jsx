import { ImageOff } from "lucide-react";

const ImagePreview = ({ preview, isEnhanced, canvasRef, img }) => {
  return (
    <>
      {/* Image Information */}
      <section className="flex flex-col gap-2 items-center">
        <h2>
          File Name:{" "}
          <span className="font-mono ">
            {img ? img.name : "No Image Uploaded!"}
          </span>
        </h2>
      </section>

      {/* Image Preview */}
      <section className="h-90 w-full grid grid-cols-1 grid-rows-2 md:grid-rows-1 md:grid-cols-2  gap-4 px-2 text-lg">
        {/* Original Image */}
        <div className="overflow-hidden rounded-lg bg-gray-800 relative">
          {preview ? (
            <img
              src={preview}
              alt="Original image"
              className="h-full w-full object-contain"
            />
          ) : (
            <>
              <div className="h-full w-full flex justify-center items-center ">
                No Image to preview
              </div>
            </>
          )}
        </div>

        {/* Enhanced Image */}
        <div className="relative overflow-hidden rounded-lg bg-gray-800">
          <canvas ref={canvasRef} className="h-full w-full object-contain" />
          {isEnhanced !== "completed" && !preview && (
            <p className="inset-0 absolute font-normal center">Not Enhanced</p>
          )}
        </div>
      </section>
    </>
  );
};

export default ImagePreview;
