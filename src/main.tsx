import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { unlockAudio } from "./lib/notify";

unlockAudio();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<App />);
