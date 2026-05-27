import React from "react";
import { Eye, Upload, X, Loader2 } from "lucide-react";

export default function VisionView({
  visionImage,
  setVisionImage,
  visionPrompt,
  setVisionPrompt,
  visionResult,
  visionLoading,
  visionError,
  handleAnalyzeVision,
  setActiveSessionId,
  renderMessageContent,
  addToast
}) {
  return (
    <div className="flex-grow flex flex-col justify-center items-center max-w-3xl mx-auto w-full py-6 animate-fade-in font-sans">
      <div className="w-full glass-panel rounded-2xl border border-slate-800/60 p-6 space-y-5 shadow-2xl flex flex-col h-[75vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-900 pb-3 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-accent-dim text-accent shadow-accent-glow">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-[16px] text-slate-100 select-none">AI Vision Analyzer</h3>
              <p className="text-[11.5px] text-slate-400 select-none">Upload screenshot or image and let Gemini explain it.</p>
            </div>
          </div>
        </div>

        {/* Main Content (Image Drop/Preview + Prompt + Output) */}
        <div className="flex-grow flex flex-col md:flex-row gap-5 overflow-hidden">
          
          {/* Left Column: Image upload / Preview + Prompt */}
          <div className="flex-1 flex flex-col gap-4 overflow-y-auto pr-1">
            
            {/* Drag and Drop Zone or Preview */}
            <div className="relative border-2 border-dashed border-slate-800 rounded-2xl bg-slate-950/40 p-4 min-h-[160px] flex flex-col items-center justify-center transition-all hover:border-accent-dim/60">
              {visionImage ? (
                <div className="relative group w-full h-full min-h-[120px] flex items-center justify-center">
                  <img 
                    src={visionImage} 
                    alt="Upload preview" 
                    className="max-h-[160px] max-w-full rounded-lg object-contain shadow-md select-none"
                  />
                  <button
                    onClick={() => {
                      setVisionImage(null);
                      if (addToast) addToast("Image removed.", "info");
                    }}
                    className="absolute top-1 right-1 p-1 bg-red-500/80 hover:bg-red-600 text-white rounded-full transition-all shadow cursor-pointer animate-fade-in"
                    title="Remove image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center gap-2 cursor-pointer w-full h-full py-6 select-none">
                  <Upload className="w-8 h-8 text-slate-500 hover:text-accent transition-colors" />
                  <span className="text-xs text-slate-300 font-semibold text-center">
                    Drag & drop an image here, or <span className="text-accent underline">browse</span>
                  </span>
                  <span className="text-[10px] text-slate-500">Supports PNG, JPG, WEBP</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = () => {
                          setVisionImage(reader.result);
                          if (addToast) addToast("Image loaded!", "success");
                        };
                        reader.onerror = () => {
                          if (addToast) addToast("Failed to read image file.", "error");
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Prompt input field */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold tracking-wide text-slate-400 select-none">ANALYSIS PROMPT</label>
              <input 
                type="text" 
                value={visionPrompt}
                onChange={(e) => setVisionPrompt(e.target.value)}
                placeholder="What should Gemini analyze?"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-850 rounded-xl text-slate-200 text-[13px] outline-none focus:border-accent-dim/60 transition-all"
              />
            </div>

            {/* Quick suggestion prompt tags */}
            <div className="flex flex-wrap gap-1.5 select-none">
              {[
                "Explain this image in simple words",
                "Describe this image in detail",
                "Extract all text from this screenshot",
                "Find bugs in this code screenshot"
              ].map((tag, idx) => (
                <button
                  key={idx}
                  onClick={() => setVisionPrompt(tag)}
                  className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-semibold transition-all cursor-pointer ${
                    visionPrompt === tag
                      ? "bg-slate-900 border-accent-dim text-accent"
                      : "border-slate-900 bg-slate-950/20 text-slate-400 hover:text-slate-300 hover:bg-slate-900/40"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>

            {/* Action button */}
            <button 
              onClick={handleAnalyzeVision}
              disabled={visionLoading || !visionImage}
              className="w-full py-2.5 bg-accent-gradient text-white text-xs font-bold rounded-xl hover:opacity-95 shadow-accent-glow transition-all cursor-pointer flex items-center justify-center space-x-1.5 disabled:opacity-40"
            >
              {visionLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing Image...</span>
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" />
                  <span>Analyze Image</span>
                </>
              )}
            </button>
          </div>

          {/* Right Column: Output / Explanation */}
          <div className="flex-1 flex flex-col border border-slate-900 rounded-2xl overflow-hidden bg-slate-950/20">
            <div className="bg-slate-900/60 px-4 py-2.5 border-b border-slate-900 shrink-0 flex items-center justify-between select-none">
              <span className="text-[11.5px] font-bold text-slate-400">ANALYSIS RESULT</span>
              {visionLoading && <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />}
            </div>

            <div className="flex-grow overflow-y-auto p-4 space-y-2.5 text-slate-300 text-[13px] leading-relaxed select-text">
              {visionError ? (
                <div className="bg-red-500/10 border border-red-500/20 text-red-300 text-xs px-3.5 py-2.5 rounded-xl flex items-start space-x-2 animate-fade-in">
                  <X className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{visionError}</span>
                </div>
              ) : visionLoading ? (
                <div className="space-y-3.5 py-2">
                  <div className="h-4 bg-slate-900 rounded w-[90%] animate-pulse" />
                  <div className="h-4 bg-slate-900 rounded w-[80%] animate-pulse" />
                  <div className="h-4 bg-slate-900 rounded w-[60%] animate-pulse" />
                  <div className="h-4 bg-slate-900 rounded w-[85%] animate-pulse" />
                </div>
              ) : visionResult ? (
                <div className="whitespace-pre-wrap select-text font-sans">
                  {renderMessageContent(visionResult)}
                </div>
              ) : (
                <div className="text-slate-500 italic text-center py-16 text-xs select-none">
                  Upload an image, input your prompt, and click "Analyze Image" to see the explanation.
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Footer close button */}
        <div className="flex justify-end pt-3 border-t border-slate-900 shrink-0">
          <button 
            onClick={() => {
              setVisionImage(null);
              setActiveSessionId(null);
            }}
            className="px-5 py-2.5 text-xs font-bold text-white bg-accent-gradient rounded-xl hover:opacity-95 transition-all cursor-pointer shadow-accent-glow"
          >
            Close & Return
          </button>
        </div>

      </div>
    </div>
  );
}
