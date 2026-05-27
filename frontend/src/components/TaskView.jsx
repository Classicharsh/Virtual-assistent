import React from "react";
import { ListTodo, Plus, Trash2 } from "lucide-react";

export default function TaskView({
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  taskFilter,
  setTaskFilter,
  filteredTasks,
  setActiveSessionId,
}) {
  return (
    <div className="flex-grow flex flex-col justify-center items-center max-w-2xl mx-auto w-full py-6 animate-fade-in">
      <div className="w-full glass-panel rounded-2xl border border-slate-800/60 p-6 space-y-5 shadow-2xl flex flex-col h-[75vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-900 pb-3 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-accent-dim text-accent shadow-accent-glow">
              <ListTodo className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-[16px] text-slate-100 select-none">AI Task Manager</h3>
              <p className="text-[11.5px] text-slate-400 select-none">Keep track of your reminders and work lists.</p>
            </div>
          </div>
          
          {/* Task counts */}
          <span className="text-[11px] bg-slate-900 border border-slate-850 px-3 py-1 rounded-full font-semibold text-slate-400 select-none">
            {tasks.filter(t => !t.completed).length} Pending
          </span>
        </div>

        {/* Add new task manually */}
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            const inputField = e.target.elements.newTaskText;
            const val = inputField.value.trim();
            if (val) {
              onAddTask(val);
              inputField.value = "";
            }
          }}
          className="flex space-x-2 shrink-0"
        >
          <input 
            name="newTaskText"
            type="text" 
            placeholder="Add a new task manually..."
            className="flex-grow px-4 py-2.5 bg-slate-900 border border-slate-850 rounded-xl text-slate-200 text-sm outline-none focus:border-accent-dim/60 transition-all"
          />
          <button 
            type="submit"
            className="px-4 py-2 bg-accent-gradient text-white text-sm font-semibold rounded-xl hover:opacity-95 shadow-accent-glow transition-all cursor-pointer flex items-center space-x-1"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </form>

        {/* Filter buttons */}
        <div className="flex space-x-2 shrink-0 border-b border-slate-900/60 pb-3 select-none">
          {["all", "pending", "completed"].map((f) => (
            <button
              key={f}
              onClick={() => setTaskFilter(f)}
              className={`px-3.5 py-1.5 rounded-lg border text-xs font-bold capitalize transition-all cursor-pointer ${
                taskFilter === f
                  ? "bg-slate-900 border-accent-dim text-accent"
                  : "border-transparent text-slate-500 hover:text-slate-300"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Task list container */}
        <div className="flex-grow overflow-y-auto space-y-2.5 pr-1">
          {filteredTasks.length === 0 ? (
            <div className="text-center text-slate-500 py-12 text-sm italic select-none">
              No tasks found in this view.
            </div>
          ) : (
            filteredTasks.map((task) => (
              <div 
                key={task.id}
                className={`flex items-center justify-between p-3.5 rounded-xl border glass-card transition-all ${
                  task.completed 
                    ? "border-slate-900/40 opacity-55" 
                    : "border-slate-850/60"
                }`}
              >
                <div className="flex items-center space-x-3.5 min-w-0 flex-grow">
                  <input 
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => {
                      onToggleTask(task.id, !task.completed);
                    }}
                    className="w-4.5 h-4.5 rounded border-slate-800 text-cyan-500 bg-slate-900 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-cyan-500"
                  />
                  <span className={`text-[13.5px] font-medium truncate ${task.completed ? "line-through text-slate-500" : "text-slate-200"}`}>
                    {task.text}
                  </span>
                </div>
                
                <div className="flex items-center space-x-3.5 shrink-0 ml-3">
                  <span className="text-[10px] text-slate-500 font-medium select-none">{task.createdAt}</span>
                  <button 
                    onClick={() => {
                      onDeleteTask(task.id);
                    }}
                    className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-slate-900 transition-all cursor-pointer"
                    title="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer close button */}
        <div className="flex justify-end pt-3 border-t border-slate-900 shrink-0">
          <button 
            onClick={() => setActiveSessionId(null)}
            className="px-5 py-2.5 text-xs font-bold text-white bg-accent-gradient rounded-xl hover:opacity-95 transition-all cursor-pointer shadow-accent-glow"
          >
            Close & Return
          </button>
        </div>

      </div>
    </div>
  );
}
