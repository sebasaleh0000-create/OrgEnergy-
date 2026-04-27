const http = require("http");
const fs = require("fs");
const path = require("path");

const ENV = loadEnv(path.join(__dirname, ".env"));
const PORT = process.env.PORT || 3000;
const HOST = "127.0.0.1";
const PUBLIC_DIR = __dirname;
const HF_TOKEN = ENV.HF_TOKEN || process.env.HF_TOKEN;
const HF_MODEL = "Qwen/Qwen2.5-7B-Instruct-1M";

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

const server = http.createServer(async (req, res) => {
  addCorsHeaders(res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "POST" && req.url === "/api/chat") {
    await handleChat(req, res);
    return;
  }

  if (req.method === "GET") {
    serveStatic(req, res);
    return;
  }

  sendJson(res, 405, { error: "Method not allowed" });
});

server.listen(PORT, HOST, () => {
  console.log(`OrgEnergy server is running at http://${HOST}:${PORT}`);
});

function loadEnv(envPath) {
  if (!fs.existsSync(envPath)) {
    return {};
  }

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  const values = {};

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim().replace(/^"|"$/g, "");
    values[key] = value;
  }

  return values;
}

function addCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
}

async function handleChat(req, res) {
  if (!HF_TOKEN) {
    sendJson(res, 500, { error: "HF_TOKEN is missing. Add it to the .env file." });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const message = typeof body?.message === "string" ? body.message.trim() : "";

    if (!message) {
      sendJson(res, 400, { error: "Message is required." });
      return;
    }

    const huggingFaceResponse = await fetch("https://router.huggingface.co/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${HF_TOKEN}`
      },
      body: JSON.stringify({
        model: HF_MODEL,
        messages: [
          {
            role: "system",
            content: "You are OrgEnergy AI. Reply in Arabic when the user writes Arabic. Keep answers concise and practical. Focus on organizational energy, employee performance, workload balance, and wellbeing."
          },
          {
            role: "user",
            content: message
          }
        ],
        max_tokens: 220,
        temperature: 0.4
      })
    });

    const data = await huggingFaceResponse.json();

    if (!huggingFaceResponse.ok) {
      const errorMessage = data?.error?.message || data?.error || "Hugging Face request failed.";
      sendJson(res, huggingFaceResponse.status, { error: errorMessage });
      return;
    }

    const reply = extractReply(data);
    if (!reply) {
      sendJson(res, 502, { error: "Hugging Face returned an empty response." });
      return;
    }

    sendJson(res, 200, { reply });
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Unexpected server error." });
  }
}

function extractReply(data) {
  const choices = Array.isArray(data?.choices) ? data.choices : [];

  for (const choice of choices) {
    const text = choice?.message?.content;
    if (typeof text === "string" && text.trim()) {
      return text.trim();
    }
  }

  return "";
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";

    req.on("data", (chunk) => {
      raw += chunk;
    });

    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        reject(new Error("Invalid JSON body."));
      }
    });

    req.on("error", () => {
      reject(new Error("Failed to read request body."));
    });
  });
}

function serveStatic(req, res) {
  const requestPath = req.url === "/" ? "/index.html" : req.url;
  const safePath = path.normalize(decodeURIComponent(requestPath)).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === "ENOENT") {
        sendJson(res, 404, { error: "File not found" });
        return;
      }

      sendJson(res, 500, { error: "Failed to read file" });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(content);
  });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}
