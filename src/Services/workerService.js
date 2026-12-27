export const createImageWorker = () => {
  const worker = new Worker(
    new URL("../Workers/imageWorker.js", import.meta.url),
    {
      type: "module",
    },
  );

  worker.addEventListener("error", (event) => {
    console.error("Worker encountered an error:", event.message);
  });

  worker.addEventListener("messageerror", (event) => {
    console.error("Worker message could not be dsserialized:", event);
  });

  return worker;
};

export const loadWorkerModel = (worker, backend = "auto") => {
  worker.postMessage({
    type: "LOAD_MODEL",
    payload: {
      backend,
    },
  });
};

export const enhanceImage = (worker, file, requestId) => {
  worker.postMessage({
    type: "ENHANCE_IMAGE",
    requestId,
    payload: {
      file,
    },
  });
};
