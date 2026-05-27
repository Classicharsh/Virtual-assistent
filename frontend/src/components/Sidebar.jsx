import React from "react";
import { Bot, X, Plus, Brain, ListTodo, Eye, MessageSquare, Trash2 } from "lucide-react";

export default function Sidebar({
  sidebarOpen,
  setSidebarOpen,
  activeSessionId,
  setActiveSessionId,
  sessions,
  startNewChat,
  deleteSession
}) {
  return (
    <>
      {/* Sidebar backdrop overlay on mobile */}
      {sidebarOpen && (
        <div 
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-20 lg:hidden transition-all duration-300"
        />
      )}

      {/* Sidebar - Recent Chats & Pages */}
      <aside 
        className={`glass-panel border-r border-slate-900/80 h-full flex flex-col z-35 transition-all duration-300 ease-in-out shrink-0 fixed inset-y-0 left-0 lg:relative ${
          sidebarOpen ? "w-72 translate-x-0" : "w-0 -translate-x-full lg:w-0 lg:overflow-hidden"
        }`}
      >
        <div className="p-4 border-b border-slate-900 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <Bot className="w-5.5 h-5.5 text-accent" />
            <span className="font-bold tracking-tight text-gradient-cyan-purple select-none">History</span>
          </div>
          <button 
            onClick={() => setSidebarOpen(false)}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-900 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sidebar Actions */}
        <div className="p-4 space-y-2 shrink-0">
          <button 
            onClick={() => {
              startNewChat();
              setSidebarOpen(false); // Close sidebar on mobile
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-accent-gradient hover:opacity-95 text-white font-medium flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-accent-glow"
          >
            <Plus className="w-4 h-4" />
            <span>New Chat</span>
          </button>

          <button 
            onClick={() => {
              setActiveSessionId("memory");
              setSidebarOpen(false);
            }}
            className={`w-full py-2 px-4 rounded-xl border text-sm font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
              activeSessionId === "memory"
                ? "bg-slate-900 border-accent-dim text-accent shadow-accent-glow"
                : "bg-slate-950/40 border-slate-900 text-slate-400 hover:text-slate-200 hover:bg-slate-900/40"
            }`}
          >
            <Brain className="w-4.5 h-4.5" />
            <span>Memory Vault</span>
          </button>

          <button 
            onClick={() => {
              setActiveSessionId("tasks");
              setSidebarOpen(false);
            }}
            className={`w-full py-2 px-4 rounded-xl border text-sm font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
              activeSessionId === "tasks"
                ? "bg-slate-900 border-accent-dim text-accent shadow-accent-glow"
                : "bg-slate-950/40 border-slate-900 text-slate-400 hover:text-slate-200 hover:bg-slate-900/40"
            }`}
          >
            <ListTodo className="w-4.5 h-4.5" />
            <span>Task Manager</span>
          </button>

          <button 
            onClick={() => {
              setActiveSessionId("vision");
              setSidebarOpen(false);
            }}
            className={`w-full py-2 px-4 rounded-xl border text-sm font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
              activeSessionId === "vision"
                ? "bg-slate-900 border-accent-dim text-accent shadow-accent-glow"
                : "bg-slate-950/40 border-slate-900 text-slate-400 hover:text-slate-200 hover:bg-slate-900/40"
            }`}
          >
            <Eye className="w-4.5 h-4.5" />
            <span>AI Vision</span>
          </button>
        </div>

        {/* Scrollable list of recent chats */}
        <div className="flex-grow overflow-y-auto px-3 pb-4 space-y-1.5 border-t border-slate-900/80 pt-4">
          {sessions.length === 0 ? (
            <div className="text-center text-slate-500 py-8 px-4 text-sm select-none">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 text-slate-600 opacity-60" />
              No recent conversations
            </div>
          ) : (
            sessions.map((session) => (
              <div 
                key={session.id}
                onClick={() => {
                  setActiveSessionId(session.id);
                  setSidebarOpen(false);
                }}
                className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer border transition-all duration-200 ${
                  activeSessionId === session.id 
                    ? "bg-slate-900 border-accent-dim text-slate-100" 
                    : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/40"
                }`}
              >
                <div className="flex items-center space-x-2.5 min-w-0 flex-grow">
                  <MessageSquare className={`w-4 h-4 shrink-0 ${activeSessionId === session.id ? "text-accent" : "text-slate-500"}`} />
                  <span className="text-[13.5px] truncate font-medium">{session.title}</span>
                </div>
                <button 
                  onClick={(e) => deleteSession(session.id, e)}
                  className="p-1 rounded opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 hover:bg-slate-800 transition-all"
                  title="Delete thread"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
