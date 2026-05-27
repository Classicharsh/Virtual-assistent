Try this  https://virtual-assistent-bjw0.onrender.com

# Harsh AI Assistant - Complete Virtual Assistant

Harsh AI Assistant is a premium, futuristic AI Voice and Text Assistant. It is built as a highly responsive Single Page Application (SPA) utilizing React, Tailwind, and Express, integrated directly with the Google Gemini API.

---

## 🌟 Key Features

*   **🗣️ Voice UI Integration**: Fully integrated with SpeechRecognition and SpeechSynthesis APIs for interactive conversation, complete with equalizer audio bars.
*   **🤖 Mode Switching**:
    *   **General Assistant**: Answers concepts, drafts emails, tell jokes, and provides code helpers.
    *   **Job Helper**: Tailors HR outreach, cold emails, LinkedIn connection requests, STAR behavioral interview practice, and resume action-verb reviews.
*   **📋 Task Manager Page**: A dedicated page for listing, filtering, adding, completing, and deleting tasks. It is fully integrated with voice controls (e.g. *“remind me to apply for jobs”* automatically logs it and alerts the user).
*   **👁️ AI Vision Analyzer**: Dedicated drag-and-drop screen to upload screenshots/images and analyze them with Gemini Vision (`gemini-2.5-flash`).
*   **💾 Local Storage Persistence**: Chat history, memory vault, tasks, and settings are saved automatically in `localStorage`.
*   **🍞 Glassmorphic Toast Notifications**: Temporary slide-in alerts giving visual confirmation for voice actions, setting modifications, and backend responses.
*   **📱 Responsive Mobile Drawer**: Complete slide-over drawer layout with dimmed backdrop overlays for mobile viewports.

---

## 📁 Clean Folder Structure

```
virtual Assistent/
├── backend/
│   ├── routes/
│   │   └── api.js          # API route definitions (/chat, /vision, /health)
│   ├── .env.example        # Example API key configuration
│   ├── package.json        # Backend script definitions
│   └── server.js           # Express app setup and router mount
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/     # Reusable child subcomponents
│   │   │   ├── Header.jsx         # App header, dropdowns, controls
│   │   │   ├── Sidebar.jsx        # Sidebar history drawer
│   │   │   ├── ChatView.jsx       # Chat window & input footer
│   │   │   ├── TaskView.jsx       # Tasks page grid & actions
│   │   │   ├── MemoryView.jsx     # Memory Vault profiles
│   │   │   ├── VisionView.jsx     # Multimodal Image analyzer
│   │   │   ├── SettingsModal.jsx  # Sliders and accent configuration
│   │   │   └── Toast.jsx          # Glassmorphic toast notification triggers
│   │   ├── App.css
│   │   ├── App.jsx         # Main application component & state machine
│   │   ├── index.css       # Core styles & custom slide/fade animations
│   │   └── main.jsx
│   ├── .env.example        # Example frontend configuration
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json        # Frontend dev dependencies
├── docs/
│   └── screenshots/        # Documentation screenshots
└── README.md               # Setup and usage guide
```

---

## 🛠️ Step-by-Step Setup Guide

### Prerequisites
- Node.js (version 18 or above recommended)
- Web browser with SpeechRecognition support (Google Chrome or Microsoft Edge recommended)

---

### Step 1: Start the Backend Server

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables:
   * Copy `.env.example` into a new file `.env`:
     ```bash
     cp .env.example .env
     ```
   * Open `.env` and fill in your **Google Gemini API Key**:
     ```env
     GEMINI_API_KEY=your_actual_key_here
     ```
     *(Get your API key from [Google AI Studio](https://aistudio.google.com/))*

   > [!TIP]
   > **No API Key? No Problem!**
   > If no `GEMINI_API_KEY` is provided, the backend will automatically enter **Local Fallback Mode**. This activates local regex parsers for all Task Manager and Job Helper voice commands, and returns mock structural details for uploaded vision images so that the complete app remains testable out-of-the-box.

4. Start the server in development mode:
   ```bash
   npm run dev
   ```
   The backend should start on `http://localhost:5000`.

---

### Step 2: Start the Frontend Application

1. Open a new terminal tab/window and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables:
   * Copy `.env.example` into a new file `.env.local`:
     ```bash
     cp .env.example .env.local
     ```
4. Run the development build:
   ```bash
   npm run dev
   ```
5. Open the local address in your web browser:
   ```
   http://localhost:5173/
   ```

---

## 🗣️ Supported Voice / Chat Commands

Here are sample prompt patterns that Harsh AI Assistant will intercept and process dynamically:

*   **Task Management**:
    *   *“remind me to apply for jobs”* -> Adds task `"apply for jobs"` and triggers a success toast.
    *   *“add task learn React hooks”* -> Adds task `"learn React hooks"` and triggers a success toast.
    *   *“show my pending tasks”* -> Slides open the **Task Manager** panel and prints list in chat.
*   **Job Assistant (Job Helper Mode)**:
    *   *“generate HR message for me”* -> Drafts customized cold outreach email.
    *   *“draft an email cover letter”* -> Drafts tailored Cover Letter.
    *   *“generate LinkedIn connection request note”* -> Drafts under 300-character request.
    *   *“interview question practice”* -> Displays STAR practice behavioral sample.
    *   *“resume improvement tips please”* -> Shows bullet points optimization tips.
