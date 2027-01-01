const MODEL = "minimax/h3-max/text-to-video";
const API_BASE = "https://queue.fal.run";
const ALLOWED_HOSTS = new Set(["aofza-ai-studio.vercel.app", "aofza-ai-studio-acme-08d2.vercel.app"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin) {
    try {
      const host = new URL(origin).hostname;
      if (!ALLOWED_HOSTS.has(host)) return send(res, 403, { error: "Origin ไม่ได้รับอนุญาต" });
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    } catch (_) {
      return send(res, 403, { error: "Origin ไม่ถูกต้อง" });
    }
  }
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return send(res, 200, { ok: true });
  }
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });

  const key = process.env.FAL_KEY;
  if (!key) return send(res, 503, { error: "ยังไม่ได้ตั้งค่า FAL_KEY ใน Vercel Project Settings → Environment Variables กรุณาเพิ่มคีย์แบบ Sensitive แล้ว Redeploy" });

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const headers = { Authorization: "Key " + key, "Content-Type": "application/json" };

    if (body.action === "submit") {
      const prompt = String(body.prompt || "").trim();
      const duration = Number(body.duration || 8);
      const resolution = ["480P", "768P", "1080P"].includes(body.resolution) ? body.resolution : "768P";
      if (!prompt || prompt.length > 8000) return send(res, 400, { error: "Prompt ต้องมีความยาว 1–8,000 ตัวอักษร" });
      if (!Number.isFinite(duration) || duration < 2 || duration > 15) return send(res, 400, { error: "ความยาววิดีโอต้องอยู่ระหว่าง 2–15 วินาที" });
      const upstream = await fetch(API_BASE + "/" + MODEL, {
        method: "POST",
        headers,
        body: JSON.stringify({
          prompt,
          duration,
          resolution,
          aspect_ratio: "16:9",
          generate_audio: false,
          prompt_expansion_mode: "balanced",
          enable_safety_checker: true
        })
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) return send(res, upstream.status, { error: data.detail || data.error || "Fal.ai ปฏิเสธคำขอสร้างวิดีโอ" });
      if (!data.request_id) return send(res, 502, { error: "Fal.ai ไม่ส่งรหัสงานกลับมา" });
      return send(res, 200, { request_id: data.request_id, status: data.status || "IN_QUEUE", queue_position: data.queue_position || 0 });
    }

    if (body.action === "status") {
      const requestId = String(body.request_id || "");
      if (!UUID_RE.test(requestId)) return send(res, 400, { error: "รหัสคำขอไม่ถูกต้อง" });
      const base = API_BASE + "/minimax/h3-max/requests/" + requestId;
      const statusResponse = await fetch(base + "/status", { headers: { Authorization: "Key " + key } });
      const statusData = await statusResponse.json().catch(() => ({}));
      if (!statusResponse.ok) return send(res, statusResponse.status, { error: statusData.detail || "ตรวจสอบสถานะ Fal.ai ไม่สำเร็จ" });
      if (statusData.status !== "COMPLETED") return send(res, 200, { status: statusData.status, queue_position: statusData.queue_position || 0 });
      const resultResponse = await fetch(base, { headers: { Authorization: "Key " + key } });
      const resultData = await resultResponse.json().catch(() => ({}));
      if (!resultResponse.ok) return send(res, resultResponse.status, { status: "COMPLETED", error: resultData.detail || "ดึงไฟล์วิดีโอไม่สำเร็จ" });
      const videoUrl = resultData.video && resultData.video.url ? resultData.video.url : (resultData.video_url || (resultData.output && resultData.output.video && resultData.output.video.url));
      if (!videoUrl) return send(res, 200, { status: "COMPLETED", error: resultData.error || "ไม่พบ URL ของไฟล์วิดีโอจากผลลัพธ์" });
      let parsed;
      try { parsed = new URL(videoUrl); } catch (_) { return send(res, 502, { status: "COMPLETED", error: "URL วิดีโอจากผู้ให้บริการไม่ถูกต้อง" }); }
      if (parsed.protocol !== "https:") return send(res, 502, { status: "COMPLETED", error: "URL วิดีโอไม่ปลอดภัย" });
      return send(res, 200, { status: "COMPLETED", video_url: parsed.href });
    }

    return send(res, 400, { error: "action ต้องเป็น submit หรือ status" });
  } catch (error) {
    return send(res, 500, { error: error && error.message ? error.message : "เกิดข้อผิดพลาดภายในระบบ" });
  }
};
