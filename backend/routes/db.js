import express from "express";
import { createClient } from "@supabase/supabase-js";

const router = express.Router();

const getSupabase = () => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) return null;
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
};

// ─── Sessions ─────────────────────────────────────────────

// GET /api/db/sessions
router.get("/sessions", async (req, res) => {
  const supabase = getSupabase();
  if (!supabase) return res.json({ sessions: [] });

  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return res.status(500).json({ error: error.message });
  res.json({ sessions: data });
});

// POST /api/db/sessions
router.post("/sessions", async (req, res) => {
  const supabase = getSupabase();
  if (!supabase) return res.json({ session: { id: `local-${Date.now()}`, ...req.body } });

  const { title, mode = "general", user_id = "default" } = req.body;
  const { data, error } = await supabase
    .from("sessions")
    .insert([{ title, mode, user_id }])
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ session: data });
});

// ─── Messages ─────────────────────────────────────────────

// GET /api/db/sessions/:id/messages
router.get("/sessions/:id/messages", async (req, res) => {
  const supabase = getSupabase();
  if (!supabase) return res.json({ messages: [] });

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("session_id", req.params.id)
    .order("created_at", { ascending: true });

  if (error) return res.status(500).json({ error: error.message });
  res.json({ messages: data });
});

// POST /api/db/messages
router.post("/messages", async (req, res) => {
  const supabase = getSupabase();
  if (!supabase) return res.json({ message: { id: `local-${Date.now()}`, ...req.body } });

  const { session_id, role, content } = req.body;
  const { data, error } = await supabase
    .from("messages")
    .insert([{ session_id, role, content }])
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ message: data });
});

// ─── Tasks ─────────────────────────────────────────────────

// GET /api/db/tasks
router.get("/tasks", async (req, res) => {
  const supabase = getSupabase();
  if (!supabase) return res.json({ tasks: [] });

  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("user_id", "default")
    .order("created_at", { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  res.json({ tasks: data });
});

// POST /api/db/tasks
router.post("/tasks", async (req, res) => {
  const supabase = getSupabase();
  if (!supabase) return res.json({ task: { id: `local-${Date.now()}`, completed: false, ...req.body } });

  const { text, user_id = "default" } = req.body;
  const { data, error } = await supabase
    .from("tasks")
    .insert([{ text, user_id }])
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ task: data });
});

// PATCH /api/db/tasks/:id
router.patch("/tasks/:id", async (req, res) => {
  const supabase = getSupabase();
  if (!supabase) return res.json({ success: true });

  const { completed } = req.body;
  const { data, error } = await supabase
    .from("tasks")
    .update({ completed })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ task: data });
});

// DELETE /api/db/tasks/:id
router.delete("/tasks/:id", async (req, res) => {
  const supabase = getSupabase();
  if (!supabase) return res.json({ success: true });

  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", req.params.id);

  if (error) return res.status(500).json({ error: error.message });
  res.json({ success: true });
});

// ─── Memory ────────────────────────────────────────────────

// GET /api/db/memory
router.get("/memory", async (req, res) => {
  const supabase = getSupabase();
  if (!supabase) return res.json({ memory: null });

  const { data, error } = await supabase
    .from("memory")
    .select("*")
    .eq("user_id", "default")
    .single();

  if (error && error.code !== "PGRST116") return res.status(500).json({ error: error.message });
  res.json({ memory: data || null });
});

// PUT /api/db/memory
router.put("/memory", async (req, res) => {
  const supabase = getSupabase();
  if (!supabase) return res.json({ memory: req.body });

  const { user_name, skills, goals, preferences } = req.body;

  const { data, error } = await supabase
    .from("memory")
    .upsert([{ user_id: "default", user_name, skills, goals, preferences, updated_at: new Date().toISOString() }], {
      onConflict: "user_id"
    })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ memory: data });
});

export default router;
