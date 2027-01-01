export const createImageWorker = () => {
  const worker = new Worker(
    new URL("../Workers/imageWorker.js", import.meta.url),
    {
      type: "module",
    },
  );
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
