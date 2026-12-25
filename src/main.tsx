import { createRoot } from "react-dom/client";
import "@fontsource/anton/latin-400.css";
import "@fontsource/teko/latin-500.css";
import "@fontsource/teko/latin-700.css";
import "@fontsource/cinzel/latin-700.css";
import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(<App />);
