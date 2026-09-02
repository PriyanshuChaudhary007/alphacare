# Alpha-Care – AI Consultant Chatbot

Alpha-Care is a cutting-edge AI-powered healthcare platform designed to provide real-time **voice consultations** and intelligent health guidance. It leverages modern web technologies and AI APIs to deliver a seamless and accessible virtual care experience.

---

## 🚀 Tech Stack

- **Frontend:** Next.js, TypeScript, Tailwind CSS, Shadcn UI  
- **Backend:** Node.js, Next.js server actions and route handlers  
- **Data & Auth:** Firebase Authentication, Cloud Firestore (via Firebase Admin SDK)  
- **AI Integration:** Google Gemini (`@ai-sdk/google`)  
- **Voice:** Web Speech API — browser-native speech recognition and synthesis  
- **Other:** Responsive design, state-handling optimization

---

## ✨ Key Features

- 🎙️ Real-time **voice consultations** with no paid voice service — speech
  recognition and synthesis run in the browser via the **Web Speech API**  
- 🧠 Context-aware, intelligent responses powered by **Google Gemini**  
- 📱 Fully responsive and accessible UI with **Shadcn components** and **Tailwind CSS**  
- ⚡ High-performance backend with optimized state-handling and reduced latency  
- 📊 Improved user engagement and usability metrics (40%+ uplift)

---

## 🎙️ How the voice assistant works

There is no hosted voice provider. A call is a loop between three free pieces:

1. **Listen** — `SpeechRecognition` transcribes the patient's speech in the browser.
2. **Think** — the transcript is POSTed to `/api/voice/chat`, which asks Gemini
   for the next reply. Prompts are looked up server side by id in
   [`lib/voice/assistants.ts`](lib/voice/assistants.ts), so the endpoint can
   never be handed an arbitrary prompt to run.
3. **Speak** — `speechSynthesis` reads the reply aloud. The microphone is closed
   for the whole time it plays, otherwise the assistant hears itself.

[`lib/voice/voice-agent.ts`](lib/voice/voice-agent.ts) drives that loop and
exposes `on` / `off` / `start` / `stop`.

**Browser support:** speech recognition needs Chrome, Edge, or Safari. Firefox
does not implement it and the app says so instead of failing silently. Chrome
sends microphone audio to Google for transcription.

---

## 🛠️ Getting Started

### 1. Clone the repository:

```bash
git clone https://github.com/PriyanshuChaudhary007/alphacare.git
cd alphacare
```

### 2. Install dependencies:

```bash
npm install
```

### 3. Set up environment variables:

Copy `.env.example` to `.env.local` and fill in your own values (see
[Environment Variables](#-environment-variables) below). The app will not
start without the Firebase Admin credentials.

```bash
cp .env.example .env.local
```

### 4. Run the development server:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser to see the app.

---

## 🔑 Environment Variables

To run this project you need a Firebase project and a Google Gemini key. Copy
`.env.example` to `.env.local` and fill in:

| Variable | Where to get it |
| --- | --- |
| `FIREBASE_PROJECT_ID` | Firebase console → Project settings → Service accounts → Generate new private key |
| `FIREBASE_CLIENT_EMAIL` | same service account JSON |
| `FIREBASE_PRIVATE_KEY` | same service account JSON — keep the quotes and the literal `\n` escapes |
| `GOOGLE_GENERATIVE_AI_API_KEY` | [Google AI Studio](https://aistudio.google.com/app/apikey) |

That is the whole list — the voice side needs no key at all, because it runs on
the browser's own speech APIs.

`.env.local` is gitignored — keep it that way.

The Firebase **client** config (API key, auth domain, etc.) is checked in at
[`firebase/Client.ts`](firebase/Client.ts). That is intentional: Firebase web
config values are public identifiers, and access is controlled by Firestore
security rules rather than by hiding them.

---

## 📸 Screenshots

> *(Add screenshots or a demo video/GIF here to showcase your UI and chatbot in action.)*

---

## 📄 License

MIT License

---

## 🤝 Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you'd like to change.

---
