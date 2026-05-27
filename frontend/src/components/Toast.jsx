import React from "react";
import { CheckCircle, AlertCircle, Info, AlertTriangle, X } from "lucide-react";

export default function Toast({ toasts, removeToast }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none select-none">
      {toasts.map((toast) => {
        let bgColor = "bg-slate-900/90 border-slate-800";
        let iconColor = "text-cyan-400";
        let IconComp = Info;

        if (toast.type === "success") {
          bgColor = "bg-emerald-950/80 border-emerald-900/40";
          iconColor = "text-emerald-400";
          IconComp = CheckCircle;
        } else if (toast.type === "error") {
          bgColor = "bg-rose-950/80 border-rose-900/40";
          iconColor = "text-rose-450 text-rose-400";
          IconComp = AlertCircle;
        } else if (toast.type === "warning") {
          bgColor = "bg-amber-950/80 border-amber-900/40";
          iconColor = "text-amber-400";
          IconComp = AlertTriangle;
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between p-3.5 rounded-xl border backdrop-blur-md shadow-2xl animate-slide-in-right ${bgColor}`}
          >
            <div className="flex items-center space-x-2.5 min-w-0">
              <IconComp className={`w-5 h-5 shrink-0 ${iconColor}`} />
              <p className="text-[12.5px] font-semibold text-slate-100 leading-snug truncate">
                {toast.message}
              </p>
            </div>
            {removeToast && (
              <button
                onClick={() => removeToast(toast.id)}
                className="p-1 rounded text-slate-450 hover:text-white transition-all cursor-pointer ml-3 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
