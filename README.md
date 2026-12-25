# AI Image Enhancer

A browser-based AI image enhancement application that uses deep learning to upscale and improve image quality directly on the user's device.

The application uses **Real-ESRGAN**, **ONNX Runtime Web**, and **Web Workers** to perform image enhancement without relying on paid AI APIs or cloud processing.

## Features

- AI-powered image upscaling using Real-ESRGAN.
- Runs directly in the browser.
- WebGPU acceleration with WASM fallback.
- Background processing using Web Workers.
- Image upload and preview.
- Before-and-after image comparison.
- Processing time and backend information.

## Tech Stack

- React
- Vite
- Tailwind CSS
- ONNX Runtime Web
- Real-ESRGAN
- WebGPU
- Web Workers
- Lucide icons

## How It Works

1. Upload an image.
2. Load the AI model.
3. Click the Enhance button.
4. The image is processed in a Web Worker.
5. The enhanced image is displayed in the application.

The application attempts to use WebGPU for hardware acceleration. If WebGPU initialization or inference fails, it falls back to WASM.

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/LapSatyam/AI-Image-Enhancer.git
cd AI-Image-Enhancer
```

### 2. Install dependencies

```bash
npm install
```

### 3. Add the AI model

Place the `RealESRGAN_x4plus.onnx` model inside:

```text
public/
└── model/
    └── RealESRGAN_x4plus.onnx
```

### 4. Start the development server

```bash
npm run dev
```

Open the local URL displayed in your terminal.

## Requirements

- A modern browser with WebGPU support for GPU acceleration.
- WASM-compatible browser for CPU fallback.
- Sufficient system memory for model loading and image processing.

Performance depends on the user's hardware and browser.

## Project Status

The project is under active development. Performance optimization, reliability improvements, and additional image editing features are planned.

## License

This project is intended for learning and experimentation. Check the Real-ESRGAN model's license and usage conditions before distributing the model.
