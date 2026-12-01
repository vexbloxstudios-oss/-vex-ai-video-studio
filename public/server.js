
const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

const API_KEY = process.env.AGNES_API_KEY;
const MODEL = "agnes-video-2.5-flash";
const BASE_URL = "https://apihub.agnes-ai.com";

app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

// Check that the API key exists
app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    apiKeyConfigured: Boolean(API_KEY)
  });
});

// Generate a video
app.post("/api/generate", async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(500).json({
        error: "Agnes API key is missing. Add AGNES_API_KEY in Replit Secrets."
      });
    }

    const { prompt, aspect_ratio, seconds } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        error: "Please enter a video prompt."
      });
    }

    if (prompt.length > 2000) {
      return res.status(400).json({
        error: "Your prompt is too long. Maximum 2000 characters."
      });
    }

    const ratio = ["9:16", "16:9"].includes(aspect_ratio)
      ? aspect_ratio
      : "9:16";

    const duration = ["5", "10"].includes(String(seconds))
      ? String(seconds)
      : "5";

    const response = await fetch(`${BASE_URL}/v1/videos`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        prompt: prompt.trim(),
        mode: "text",
        seconds: duration,
        size: "720P",
        aspect_ratio: ratio
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Agnes API error:", data);
      return res.status(response.status).json({
        error: data.message || data.error || "Video generation request failed."
      });
    }

    const videoId = data.video_id || data.id;

    if (!videoId) {
      console.error("Missing video ID:", data);
      return res.status(502).json({
        error: "The AI service did not return a video ID."
      });
    }

    res.json({
      video_id: videoId,
      status: data.status || "processing"
    });

  } catch (error) {
    console.error("Generate error:", error);
    res.status(500).json({
      error: "Server error while starting video generation."
    });
  }
});

// Check video generation status
app.get("/api/status/:videoId", async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(500).json({
        error: "Agnes API key is not configured."
      });
    }

    const videoId = req.params.videoId;

    const url = new URL(`${BASE_URL}/agnesapi`);
    url.searchParams.set("video_id", videoId);
    url.searchParams.set("model_name", MODEL);

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${API_KEY}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Status API error:", data);
      return res.status(response.status).json({
        error: data.message || data.error || "Could not check video status."
      });
    }

    res.json({
      status: data.status,
      video_url: data.url || data.video_url || data.video?.url || null,
      error: data.error || data.message || null
    });

  } catch (error) {
    console.error("Status error:", error);
    res.status(500).json({
      error: "Server error while checking video status."
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`VEX AI VIDEO STUDIO running on port ${PORT}`);
});
