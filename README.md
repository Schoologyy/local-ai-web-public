# Localy

A static, GitHub Pages-ready chat interface for loading and running a GGUF model in your browser with [wllama](https://github.com/ngxson/wllama). The model file is read locally by the browser and is not uploaded. The `.bat` and `.exe` files shown in the reference image are not needed or executed.

**Your local AI studio.** Localy runs GGUF models on your device. The homepage includes original vector artwork and a light/dark theme toggle that remembers your choice across pages. **Contact**, **Privacy**, and **Terms** links are available at the bottom of the pages. A dismissible cookie and browser-storage notice explains the site’s local storage; Localy does not use tracking cookies.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite for the homepage, then choose **Chat** to load your `.gguf` file and start a conversation. Before loading, choose **Faster loading** to skip warmup or **Faster first reply** to warm up the model during loading. The loading ETA learns from completed loads in this browser; the memory notice is only a rough estimate because browsers do not expose free RAM. WebGPU is used when available; otherwise inference falls back to WebAssembly on the CPU. Startup is tuned for one chat at a time with one parallel slot. Q8 KV cache and a 3,072-token context balance memory use with room for reasoning and answers. Streamed text is batched for smoother rendering, and the model panel shows an approximate live generation rate. A 2.3 GB model still needs substantial free memory, so close other memory-heavy apps if loading fails. Inference happens on-device; the model and chat are not sent to a server.

Choose **Keep device responsive** to use about half of the CPU threads reported by the browser, or **Maximum performance** to use all reported threads. The chat page reports the effective thread count after loading. Both modes use one thread when threaded WebAssembly is unavailable or the browser reports one core. If WebGPU is running most model layers, CPU thread choices may have only a modest effect on generation speed. Choose a mode before loading; unload and reload the model to switch modes. Web pages cannot reserve all system RAM, so memory stays bounded by the selected model, Q8 cache, and 3,072-token context to reduce the risk of a browser crash. Reasoning is enabled for compatible model templates, with output kept up to 2,048 tokens; model/context limits can still end a very long trace.

Only when a model file is larger than the approximate device RAM reported by the browser, browsers that support both OPFS and asynchronous WebAssembly file reads can use a temporary disk-backed copy. The app copies the file in chunks with progress and reads it from browser-managed storage on demand; the copy is removed when the model is unloaded and cleanup is attempted when the page closes. This requires extra free storage equal to roughly the model file size and does not guarantee a fixed RAM limit or make every model fit. The browser-reported RAM is approximate, not a measure of free memory; when it is unavailable or disk-backed features are unsupported, the original loading path is used.

The tokens-per-second estimate learns from completed replies and is saved locally per model, compute mode, and runtime. It becomes available after the first completed reply on that setup; the current reply’s live rate is shown while generating.

You can stop a response, export a conversation as Markdown, and revisit completed conversations from **Previous chats**. Use **Backup chats** to export all saved conversations as a versioned JSON file, then **Import chats** to restore it in this or another browser. Import validates the backup, does not overwrite existing chats, and keeps chat data local; handle backup files as private because they contain your conversation text. Chat history is stored locally in IndexedDB (not cookies) to avoid cookie size limits; it stays in this browser on this device and is not synced or sent to a server. The theme, notice dismissal, and performance estimates use localStorage. The **Delete saved** control also removes the currently selected conversation. In browsers that support the File System Access API, **Remember this file on this device** saves a local file reference in browser storage, not a copy of the model; reopening it may require granting file access again. The standard file picker and drag-and-drop continue to work in other browsers.

Use a current Safari, Chrome, Edge, or Firefox release on desktop or mobile. CPU WebAssembly is the fallback when WebGPU is unavailable. Browsers or hosting environments that do not enable cross-origin isolation will run single-threaded WebAssembly; the app reports this and keeps model loading/chat available. Performance and maximum usable model size still depend on device memory and browser limits, so support cannot be guaranteed for every device or OS.

The **Models** page has searchable filters for model family, approximate Q4 download size, and task. It includes lightweight and larger Qwen, Llama, Gemma, Phi, DeepSeek, and Mistral options, including Qwen3 14B for deeper analysis of sources you provide. Cards show parameter count, an approximate Q4_K_M download size, the 3,072-token Localy context, and a conservative free-memory planning hint; actual requirements depend on browser, runtime, context, and quantization. Local models do not browse the web, and the 14B model requires substantial free memory. Model links open Hugging Face results filtered to GGUF and ordered by downloads. Check the selected repository’s model card and license before downloading; third-party GGUF publishers may have different terms.

## Deploy to GitHub Pages

The repository includes CI and GitHub Pages workflows. The Pages workflow builds and deploys `dist` automatically after pushes to `main`; enable Pages with **GitHub Actions** as the deployment source in repository settings.

This project supports GitHub Pages **Deploy from a branch**. Build the production site into the repository root before pushing:

```sh
npm run publish:branch
git add index.html chat.html models.html contact.html privacy.html terms.html assets favicon.svg coi-serviceworker.js .nojekyll
git commit -m "Build website for GitHub Pages"
git push
```

In **Settings → Pages**, select **Deploy from a branch**, branch `main`, and folder `/(root)`. GitHub Pages will then serve the generated site and its bundled WebAssembly runtime. Run `npm run publish:branch` again whenever you change the app.

Production JavaScript bundles are obfuscated and source maps are disabled to discourage casual inspection. This is only an obstacle, not protection: code that runs in a browser can still be recovered, and this public repository exposes the original source. Keep secrets and sensitive business logic off the client.

The site must be opened over HTTPS or localhost for browser features such as WebGPU. GitHub Pages provides HTTPS automatically.

## Development checks

```sh
npm test
npm run build
npm run check:bundle
npx playwright install chromium firefox
npm run test:e2e
```

The Playwright suite runs the actual app with inference replaced by a deterministic test runtime. It covers core chat/catalog interactions and checks the pages for WCAG 2.1 A/AA accessibility violations in Chromium and Firefox. Bundle checks enforce compressed JavaScript/CSS and raw WebAssembly size budgets in CI.
The production-browser test also verifies the obfuscated build loads and that JavaScript source maps are absent.
