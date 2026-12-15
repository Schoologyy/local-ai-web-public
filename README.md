# Local Studio

A static, GitHub Pages-ready chat interface for loading and running a GGUF model in your browser with [wllama](https://github.com/ngxson/wllama). The model file is read locally by the browser and is not uploaded. The `.bat` and `.exe` files shown in the reference image are not needed or executed.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite, choose your `.gguf` file, then load it. WebGPU is used when available; otherwise inference falls back to WebAssembly on the CPU. A 2.3 GB model needs substantial free memory, so close other memory-heavy apps if loading fails. Inference happens on-device; the model and chat are not sent to a server.

## Deploy to GitHub Pages

Push this project to a GitHub repository. In **Settings → Pages**, set the build and deployment source to **GitHub Actions**. The included workflow builds the static site and deploys it whenever you push to `main` (and can also be run manually). Vite's relative asset paths support project Pages URLs.

The site must be opened over HTTPS or localhost for browser features such as WebGPU. GitHub Pages provides HTTPS automatically.
