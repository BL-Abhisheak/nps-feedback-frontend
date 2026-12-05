# NPS Studio — Frontend

Clean React + Vite base project structure for **NPS Studio**.

## Project Structure

```text
NPS-FrontEnd-Project/
├── public/                 # Static assets served as-is
├── src/
│   ├── assets/             # Images, icons, and media
│   ├── components/         # Reusable UI components
│   ├── config/             # Environment and app configuration
│   ├── context/            # React Context providers
│   ├── hooks/              # Custom React hooks
│   ├── pages/              # Page-level views
│   ├── routes/             # Application routing
│   ├── services/           # API client and backend service modules
│   ├── styles/             # CSS variables and global base styles
│   ├── utils/              # Shared utility helpers
│   ├── App.css
│   ├── App.jsx
│   └── main.jsx
├── .env.example
├── eslint.config.js
├── index.html
├── package.json
└── vite.config.js
```

## Getting Started

1. Copy `.env.example` to `.env` and configure `VITE_API_BASE_URL` if needed:
   ```bash
   copy .env.example .env
   ```
2. Install dependencies (if not already installed) and start the dev server:
   ```bash
   npm install
   npm run dev
   ```

## Scripts

- `npm run dev` — Start Vite development server
- `npm run build` — Build production bundle in `dist/`
- `npm run lint` — Run ESLint checks
- `npm run preview` — Preview production build locally
