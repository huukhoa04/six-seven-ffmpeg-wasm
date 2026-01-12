/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useRef } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import SixSevenBackground from "./components/six-seven-bg";
import "./App.css";

function App() {
  const [loaded, setLoaded] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [previewImage, setPreviewImage] = useState<string>("");
  const [videoUrl, setVideoUrl] = useState<string>("");
  const [generating, setGenerating] = useState(false);
  const [skewAngle, setSkewAngle] = useState(120);
  const [intenseRate, setIntenseRate] = useState(25);
  const [progress, setProgress] = useState(0);

  const ffmpegRef = useRef(new FFmpeg());
  const [loadingFFmpeg, setLoadingFFmpeg] = useState(false);
  const messageRef = useRef<HTMLParagraphElement | null>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setImage(file);
    if (file) {
      setPreviewImage(URL.createObjectURL(file));
      setVideoUrl(""); // Reset video when new image is picked
    }
  };

  const load = async () => {
    const baseURLMT = "https://unpkg.com/@ffmpeg/core-mt@0.12.10/dist/esm";
    const baseURLSingle = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm";
    const ffmpeg = ffmpegRef.current;
    if (!ffmpeg) return;

    try {
      setLoadingFFmpeg(true);

      ffmpeg.on("log", ({ message }) => {
        if (messageRef.current) messageRef.current.innerHTML = message;
        console.log(message);
      });
      ffmpeg.on("progress", ({ progress }) => {
        setProgress(Math.round(progress * 100));
      });

      // Helper to fetch assets and load into ffmpeg. If useWorker is true, attempts to fetch worker too.
      let coreBlobUrl: string | null = null;
      let wasmBlobUrl: string | null = null;
      let workerBlobUrl: string | null = null;
      const tryLoad = async (baseURL: string, useWorker: boolean) => {
        const coreUrl = `${baseURL}/ffmpeg-core.js`;
        const wasmUrl = `${baseURL}/ffmpeg-core.wasm`;

        const coreResp = await fetch(coreUrl);
        const wasmResp = await fetch(wasmUrl);

        if (!coreResp.ok || !wasmResp.ok)
          throw new Error("Failed to fetch FFmpeg core or wasm");

        const [coreText, wasmBuffer] = await Promise.all([
          coreResp.text(),
          wasmResp.arrayBuffer(),
        ]);

        coreBlobUrl = URL.createObjectURL(
          new Blob([coreText], { type: "text/javascript" })
        );
        wasmBlobUrl = URL.createObjectURL(
          new Blob([wasmBuffer], { type: "application/wasm" })
        );

        if (useWorker) {
          const workerUrl = `${baseURL}/ffmpeg-core.worker.js`;
          const workerResp = await fetch(workerUrl);
          if (!workerResp.ok) throw new Error("Failed to fetch FFmpeg worker");
          const workerText = await workerResp.text();
          workerBlobUrl = URL.createObjectURL(
            new Blob([workerText], { type: "text/javascript" })
          );

          await ffmpeg.load({
            coreURL: coreBlobUrl,
            wasmURL: wasmBlobUrl,
            workerURL: workerBlobUrl,
          });
        } else {
          await ffmpeg.load({ coreURL: coreBlobUrl, wasmURL: wasmBlobUrl });
        }
      };

      let loadedSuccessfully = false;

      // Prefer multithreaded core if Cross-Origin Isolation is enabled; otherwise fall back.
      if (window.crossOriginIsolated) {
        try {
          await tryLoad(baseURLMT, true);
          loadedSuccessfully = true;
          setLoaded(true);
          if (messageRef.current)
            messageRef.current.innerText = "Multithread core loaded.";
        } catch (err) {
          console.warn(
            "Multithread load failed, falling back to single-thread:",
            err
          );
          if (messageRef.current)
            messageRef.current.innerText =
              "Multithread load failed. Falling back to single-thread core.";
        }
      } else {
        if (messageRef.current)
          messageRef.current.innerText =
            "Cross-Origin Isolation not enabled. Using single-thread core.";
      }

      if (!loadedSuccessfully) {
        // Try single-threaded core as a fallback
        await tryLoad(baseURLSingle, false);
        setLoaded(true);
        if (messageRef.current)
          messageRef.current.innerText = "Single-thread core loaded.";
      }

      // Clean up created blob URLs
      setTimeout(() => {
        if (coreBlobUrl) URL.revokeObjectURL(coreBlobUrl);
        if (wasmBlobUrl) URL.revokeObjectURL(wasmBlobUrl);
        if (workerBlobUrl) URL.revokeObjectURL(workerBlobUrl);
      }, 10000);
    } catch (err: any) {
      console.error("FFmpeg load error:", err);
      if (messageRef.current)
        messageRef.current.innerText = `FATAL ENGINE ERROR: ${err.message}`;
    } finally {
      setLoadingFFmpeg(false);
    }
  };

  const generateVideo = async () => {
    if (!image) return;
    setGenerating(true);
    setProgress(0);
    const ffmpeg = ffmpegRef.current;

    try {
      await ffmpeg.writeFile("input.jpg", await fetchFile(image));
      const filter = `scale=640:-2,geq=r='r(X,Y-${skewAngle}*sin(2*PI*N/${intenseRate})*((X-W/2)/W))':g='g(X,Y-${skewAngle}*sin(2*PI*N/${intenseRate})*((X-W/2)/W))':b='b(X,Y-${skewAngle}*sin(2*PI*N/${intenseRate})*((X-W/2)/W))',pad=width=ceil(iw/2)*2:height=ceil(ih/2)*2`;

      await ffmpeg.exec([
        "-loop",
        "1",
        "-i",
        "input.jpg",
        "-t",
        "6",
        "-vf",
        filter,
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "34",
        "-preset",
        "ultrafast",
        "-movflags",
        "+faststart",
        "output.mp4",
      ]);

      const data = await ffmpeg.readFile("output.mp4");
      setVideoUrl(
        URL.createObjectURL(new Blob([data as any], { type: "video/mp4" }))
      );
    } catch (err: any) {
      console.error("Generation error:", err);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="relative min-h-screen text-slate-100 font-sans selection:bg-orange-500/30">
      <SixSevenBackground />

      <main className="container mx-auto px-4 py-12 flex flex-col items-center">
        {!loaded ? (
          <div className="flex flex-col items-center justify-center space-y-8 h-[60vh]">
            <div className="text-center space-y-4">
              <h1 className="text-7xl font-black tracking-tighter bg-clip-text text-transparent bg-linear-to-b from-orange-400 to-emerald-600">
                SIX-SEVEN
              </h1>
              <p className="text-emerald-500/80 font-bold tracking-[0.3em] uppercase text-[10px]">
                High-Energy Compression
              </p>
            </div>

            <button
              onClick={load}
              disabled={loadingFFmpeg}
              className="group relative px-12 py-5 bg-orange-500 text-white rounded-none font-black text-xs uppercase tracking-[0.2em] transition-all duration-300 hover:bg-orange-400 hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(249,115,22,0.3)] disabled:opacity-50"
            >
              {loadingFFmpeg ? (
                <span className="flex items-center space-x-3">
                  <svg
                    className="animate-spin h-4 w-4 text-white"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="none"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>Engaging Core...</span>
                </span>
              ) : (
                "Power On"
              )}
            </button>
            <p
              ref={messageRef}
              className="text-[9px] text-emerald-500/40 text-center max-w-sm font-mono tracking-tighter uppercase"
            ></p>
          </div>
        ) : (
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
            {/* Control Panel */}
            <div className="bg-[#0c0e0c]/90 backdrop-blur-3xl border border-emerald-500/10 p-8 rounded-none shadow-2xl space-y-10">
              <div className="space-y-1">
                <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-orange-500">
                  System Parameters
                </h2>
                <div className="h-0.5 w-12 bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
              </div>

              <div className="space-y-8">
                <div className="space-y-4">
                  <label className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">
                    Target Image
                  </label>
                  <label className="flex flex-col items-center justify-center w-full h-32 border border-emerald-500/20 bg-emerald-500/5 rounded-none cursor-pointer hover:bg-orange-500/10 transition-colors group">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <p className="text-[10px] text-orange-400 font-mono font-bold tracking-widest leading-loose text-center px-4">
                        {image
                          ? image.name.toUpperCase()
                          : "MOUNT EXTERNAL SOURCE"}
                      </p>
                    </div>
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={handleImageChange}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-8">
                  <div className="space-y-4">
                    <div className="flex justify-between items-end">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        Voltage (Skew)
                      </label>
                      <span className="text-orange-500 font-mono text-xs font-bold">
                        {skewAngle}mv
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="500"
                      value={skewAngle}
                      onChange={(e) => setSkewAngle(parseInt(e.target.value))}
                      className="w-full h-1 bg-emerald-900 appearance-none cursor-pointer accent-orange-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-4">
                    <div className="flex justify-between items-end">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        Pulse (Intense)
                      </label>
                      <span className="text-emerald-500 font-mono text-xs font-bold">
                        {intenseRate}hz
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="100"
                      value={intenseRate}
                      onChange={(e) => setIntenseRate(parseInt(e.target.value))}
                      className="w-full h-1 bg-emerald-900 appearance-none cursor-pointer accent-emerald-400 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  onClick={generateVideo}
                  disabled={generating || !image}
                  className="w-full relative py-5 bg-orange-500 text-white font-bold text-xs uppercase tracking-widest transition-all active:scale-[0.98] disabled:opacity-20 shadow-[0_0_20px_rgba(249,115,22,0.2)] hover:shadow-orange-500/40"
                >
                  {generating ? (
                    <div className="flex items-center justify-center space-x-3">
                      <div className="w-1 h-1 bg-black rounded-none animate-spin" />
                      <span>Computing {progress}%</span>
                    </div>
                  ) : (
                    "Execute Render"
                  )}
                </button>
              </div>
            </div>

            {/* Display Area */}
            <div className="space-y-8">
              <div className="bg-black border border-emerald-500/10 p-4 rounded-none min-h-87.5 flex items-center justify-center relative overflow-hidden group shadow-2xl">
                {videoUrl ? (
                  <video
                    src={videoUrl}
                    controls
                    autoPlay
                    loop
                    className="w-full h-full rounded-none group-hover:saturate-150 transition-all duration-700 shadow-[0_0_40px_rgba(0,0,0,0.5)]"
                  />
                ) : image ? (
                  <div className="relative w-full h-full overflow-hidden">
                    <img
                      src={previewImage}
                      alt="Preview"
                      className="w-full h-full object-contain opacity-40 grayscale sepia brightness-75 transition-all duration-1000"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-emerald-900/40 to-transparent pointer-events-none" />
                  </div>
                ) : (
                  <div className="text-center space-y-4 py-20 opacity-30 grayscale text-emerald-500">
                    <div className="text-4xl text-emerald-500">▊</div>
                    <p className="text-[10px] font-black uppercase tracking-[0.5em] text-emerald-400">
                      Null Output
                    </p>
                  </div>
                )}

                {generating && (
                  <div className="absolute inset-0 bg-black/90 backdrop-blur-md z-20 flex flex-col items-center justify-center space-y-6 p-12">
                    <div className="w-full h-0.5 bg-emerald-900/50">
                      <div
                        className="h-full bg-orange-500 transition-all duration-300 shadow-[0_0_15px_#f97316]"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="w-1 h-1 bg-orange-500 animate-ping" />
                      <p className="text-orange-500 text-[10px] font-bold tracking-[0.4em] uppercase">
                        Syncing Arrays
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {videoUrl && (
                <a
                  href={videoUrl}
                  download="output.mp4"
                  className="flex items-center justify-center space-x-3 w-full py-5 bg-emerald-500/10 border border-emerald-500/30 text-[10px] uppercase font-black tracking-[0.4em] hover:bg-emerald-500 text-emerald-500 hover:text-black transition-all shadow-lg overflow-hidden group"
                >
                  <span className="group-hover:-translate-y-px transition-transform">
                    Save Sequence
                  </span>
                </a>
              )}

              <div className="border-l-2 border-orange-500 pl-6 py-4 bg-orange-500/5">
                <p className="text-[9px] font-mono font-bold text-orange-400 uppercase leading-relaxed tracking-tighter">
                  {messageRef.current?.innerText ||
                    "Console log initialized. Core at nominal temperature. Pulse sync active."}
                </p>
              </div>
            </div>

            <p className="text-[9px] font-mono text-slate-600 uppercase leading-relaxed">
              {messageRef.current?.innerText ||
                "System status: Nominal. Awaiting instructions."}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
