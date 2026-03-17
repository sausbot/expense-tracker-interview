import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env from the backend directory (where GEMINI_API_KEY lives)
dotenv.config({ path: path.resolve(__dirname, "../../backend/.env") });
