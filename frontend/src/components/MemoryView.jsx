import React from "react";
import { Brain } from "lucide-react";

export default function MemoryView({
  memory,
  setMemory,
  setActiveSessionId,
  addToast
}) {
  return (
    <div className="flex-grow flex flex-col justify-center items-center max-w-2xl mx-auto w-full py-6 animate-fade-in font-sans">
      <div className="w-full glass-panel rounded-2xl border border-slate-800/60 p-6 space-y-5 shadow-2xl">
        
        {/* Header */}
        <div className="flex items-center space-x-3 border-b border-slate-900 pb-3 select-none">
          <div className="p-2.5 rounded-xl bg-accent-dim text-accent shadow-accent-glow">
            <Brain className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-[16px] text-slate-100">AI Memory Vault</h3>
            <p className="text-[11.5px] text-slate-400">Context stored locally and loaded in system instructions.</p>
          </div>
        </div>

        {/* Body inputs */}
        <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1">
          
          {/* User name input */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold tracking-wide text-slate-400 block select-none">USER PROFILE NAME</label>
            <input 
              type="text" 
              value={memory.user_name || memory.userName || ""}
              onChange={(e) => setMemory({ ...memory, user_name: e.target.value })}
              placeholder="Enter your name..."
              className="w-full px-4 py-2 bg-slate-900 border border-slate-850 rounded-xl text-slate-200 text-[13.5px] outline-none focus:border-accent-dim/60 transition-all"
            />
          </div>

          {/* List Tag Manager Sections */}
          {[
            { key: "skills", label: "SKILLS & EXPERTISE", placeholder: "Add skill (e.g. React, Python)..." },
            { key: "goals", label: "PROJECT GOALS & TARGETS", placeholder: "Add goal (e.g. Finish voice UI)..." },
            { key: "preferences", label: "ASSISTANT STYLE PREFERENCES", placeholder: "Add preference (e.g. Responds concisely)..." },
            { key: "previousTasks", label: "PREVIOUS TASKS & ACCOMPLISHMENTS", placeholder: "Add task (e.g. Setup express server)..." }
          ].map((field) => {
            return (
              <div key={field.key} className="space-y-2 border-t border-slate-900/80 pt-3">
                <label className="text-[11px] font-bold tracking-wide text-slate-400 block select-none">{field.label}</label>
                
                {/* Tags list */}
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {memory[field.key]?.map((tag, idx) => (
                    <span 
                      key={idx} 
                      className="bg-accent-dim border border-accent-dim/20 text-accent px-2.5 py-0.5 rounded-full flex items-center space-x-1.5 text-[11px] font-semibold animate-fade-in select-none"
                    >
                      <span>{tag}</span>
                      <button 
                        onClick={() => {
                          const updatedList = memory[field.key].filter((_, i) => i !== idx);
                          setMemory({ ...memory, [field.key]: updatedList });
                          if (addToast) addToast("Profile tag removed.", "info");
                        }}
                        className="hover:text-red-400 font-bold ml-1 transition-all cursor-pointer"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                  {(!memory[field.key] || memory[field.key].length === 0) && (
                    <span className="text-slate-500 text-xs italic select-none">No profile data stored</span>
                  )}
                </div>

                {/* Input adder form */}
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    const formInput = e.target.elements[field.key];
                    const tagVal = formInput.value.trim();
                    if (tagVal) {
                      const updatedList = [...(memory[field.key] || []), tagVal];
                      setMemory({ ...memory, [field.key]: updatedList });
                      formInput.value = "";
                      if (addToast) addToast("Profile tag added!", "success");
                    }
                  }}
                  className="flex space-x-2"
                >
                  <input 
                    name={field.key}
                    type="text" 
                    placeholder={field.placeholder}
                    className="flex-grow px-3 py-2 bg-slate-900 border border-slate-850 rounded-xl text-slate-200 text-xs outline-none focus:border-accent-dim/60 transition-all"
                  />
                  <button 
                    type="submit"
                    className="px-3.5 py-1.5 bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300 rounded-xl hover:bg-slate-800 hover:text-white transition-all cursor-pointer"
                  >
                    Add
                  </button>
                </form>
              </div>
            );
          })}
        </div>

        {/* Footer Controls */}
        <div className="flex justify-end space-x-3.5 border-t border-slate-900 pt-3.5 select-none">
          <button 
            onClick={() => {
              setMemory({
                user_name: "",
                skills: [],
                goals: [],
                preferences: [],
                previousTasks: []
              });
              localStorage.removeItem("siri_memory");
              if (addToast) addToast("Memory cleared.", "warning");
            }}
            className="px-3.5 py-2 text-xs font-bold text-slate-400 hover:text-red-400 rounded-lg hover:bg-red-500/5 hover:border-red-500/10 border border-transparent transition-all cursor-pointer"
          >
            Wipe Memory
          </button>
          <button 
            onClick={() => {
              localStorage.setItem("siri_memory", JSON.stringify(memory));
              setActiveSessionId(null);
              if (addToast) addToast("Memory vault updated!", "success");
            }}
            className="px-4.5 py-2 text-xs font-bold text-white bg-accent-gradient rounded-lg hover:opacity-95 transition-all cursor-pointer shadow-accent-glow"
          >
            Save & Return
          </button>
        </div>

      </div>
    </div>
  );
}
