# Phosphor ASCII-TV 📺✨

A high-performance, real-time video-to-ASCII art transcoder and retro VT-100 terminal simulator. Watch local video files, YouTube streams, or your live webcam feed transformed into colored character arrays inside an interactive CRT monitor interface.

---

## 🚀 Key Technical Features

* **Multi-Threaded Transcoding**: Image processing loops (luma mappings, contrast/brightness adjustments, downsampling, and character matches) run entirely in a background **Web Worker**. This keeps the browser's main UI thread fully responsive.
* **GPU-Accelerated Offscreen Glyph Cache**: Chipset characters are pre-rendered at 32 brightness levels onto an offscreen canvas. During render loops, the app draws character cells using hardware-accelerated `drawImage()` texture copies instead of slow font rasterization (`fillText()`), achieving a steady 60 FPS.
* **CORS-Bypassing Streaming Proxy**: The Node/Express backend uses a custom process runner to stream video data directly from YouTube on-the-fly and pipes it to the client, preventing browser CORS security taints.
* **Zero Zombie Processes**: The backend tracks active streams in a local process registry and executes strict teardown event listeners (`SIGTERM`, `SIGINT`, `exit`) to immediately terminate streaming processes upon tab closures or client aborts.

---

## 🛠️ Prerequisites

To run the application locally, you need:
1. **Node.js** (v18.0.0 or higher).
2. **`yt-dlp`** installed and added to your system environment PATH (required for YouTube stream playback).
   * *Windows (via Winget)*: `winget install yt-dlp`
   * *Mac (via Homebrew)*: `brew install yt-dlp`
   * *Linux (via APT)*: `sudo apt install yt-dlp`

---

## 💻 Local Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/sudoaanish/phosphor-ascii-tv.git
   cd phosphor-ascii-tv
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Open the browser:**
   Navigate to `http://localhost:3000` to interact with the transcoder.

---

## 🎛️ Operation Manual

### ⌨️ Terminal Command Reference
Interact with the VT-100 terminal shell prompt at the bottom of the screen using these interactive commands:

| Command | Usage | Description |
| :--- | :--- | :--- |
| **`help`** | `help` | Prints the terminal operational handbook. |
| **`play`** | `play [youtube-url]` | Fetches metadata and streams YouTube stream directly in ASCII. |
| **`stop`** | `stop` | Suspends active decoder and clears the view. |
| **`camera`** / **`cam`** | `camera` | Accesses client webcam feed and displays it on the CRT matrix. |
| **`fps`** | `fps [5-60]` | Cites the frame speed governor bounds (default: 30 FPS). |
| **`res`** / **`resolution`** | `res [40-180]` | Calibrates the column scaling grid density. |
| **`palette`** | `palette [mode]` | Changes CRT phosphor palette: `monochrome` \| `green` (IBM) \| `amber` (VT100) \| `rgb` \| `cyberpunk`. |
| **`chars`** | `chars [preset]` | Selects chipsets: `standard` \| `blocks` \| `binary` \| `matrix` (katakana) \| `vibrant` \| `custom`. |
| **`brightness`** | `brightness [30-180]` | Shifts brightness multiplier. |
| **`contrast`** | `contrast [30-180]` | Adjusts frame contrast ratio. |
| **`invert`** | `invert` | Flips lightness/darkness index mapping. |
| **`info`** | `info` | Prints diagnostic stats about the active buffer. |
| **`clear`** | `clear` | Flushes the console logs history. |

* **Pro-Tip (Shell Navigation)**: You can press the **`Up` / `Down` arrow keys** inside the prompt to cycle through your command history. Pressing **`Tab`** will autocomplete commands and sub-argument options (e.g. typing `pal` + Tab -> `palette`, or `palette cy` + Tab -> `palette cyberpunk`).

---

## 📂 Project Structure

```
├── assets/                  # Media visual icons and presets
├── src/
│   ├── components/          # UI components (TerminalScreen, TerminalPrompt, DashboardController)
│   ├── hooks/               # Custom React hooks (useAsciiVideo state loop)
│   ├── utils/               # CLI parser and core color rendering engines
│   ├── workers/             # Background Web Worker (asciiWorker transcoder)
│   ├── types.ts             # Application Type definitions
│   ├── index.css            # Stylesheets
│   └── main.tsx             # Entrypoint script
├── index.html               # Main template
├── server.ts                # Express backend stream runner
├── tsconfig.json            # TypeScript configurations
└── vite.config.ts           # Bundler settings
```

---

## 📜 License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for details.

Developed with 💚 by **[Aanish Farrukh](https://github.com/sudoaanish)**.
