import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import { GoogleGenAI, Type } from '@google/genai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 11 },
  fileFilter: (_req, file, cb) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return cb(new Error('Please use JPG, PNG or WebP images.'));
    }
    cb(null, true);
  }
});

app.use(express.static(path.join(__dirname, 'public')));
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY) });
});

app.post('/api/inspect', upload.fields([
  { name: 'photos', maxCount: 10 },
  { name: 'reference', maxCount: 1 }
]), async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: 'The Gemini API key is not configured. Add it to the .env file and restart the app.' });
    }
    const photos = req.files?.photos || [];
    const reference = req.files?.reference?.[0];
    if (!photos.length) return res.status(400).json({ error: 'Choose at least one product photo.' });

    const notes = String(req.body.notes || '').trim().slice(0, 3000);
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const parts = [];
    let prompt = `You are a careful visual quality-control assistant. Inspect the product photos and classify each target photo as exactly one of: normal, defective, unsure.\n`;
    if (reference) prompt += 'The first image is a known-good reference photo. Compare target photos against it where useful. Do not return a result for the reference image.\n';
    prompt += `There are ${photos.length} target product photos, in the exact order they are attached. Return exactly one result for each target image, numbered 1 through ${photos.length}.\n`;
    if (notes) prompt += `Product and defect criteria supplied by the user: ${notes}\n`;
    prompt += 'Look for visible cracks, chips, dents, scratches, tears, stains, deformation, missing components, broken seals, or other issues relevant to the product. Do not invent defects. If image quality, angle, lighting, or occlusion prevents a reliable judgment, use unsure. A normal result means no clear defect is visible, not a guarantee of quality. Keep each reason under 20 words and mention the visible evidence or uncertainty. Return only the requested structured data.';
    parts.push({ text: prompt });
    if (reference) parts.push({ inlineData: { mimeType: reference.mimetype, data: reference.buffer.toString('base64') } });
    for (const photo of photos) parts.push({ inlineData: { mimeType: photo.mimetype, data: photo.buffer.toString('base64') } });

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              image: { type: Type.INTEGER },
              verdict: { type: Type.STRING, enum: ['normal', 'defective', 'unsure'] },
              reason: { type: Type.STRING }
            },
            required: ['image', 'verdict', 'reason']
          }
        }
      }
    });

    let results;
    try { results = JSON.parse(response.text || '[]'); }
    catch { throw new Error('The AI returned an unreadable response. Please try again.'); }
    const normalized = photos.map((_photo, index) => {
      const item = Array.isArray(results) ? results.find(x => Number(x.image) === index + 1) : null;
      const verdict = ['normal', 'defective', 'unsure'].includes(item?.verdict) ? item.verdict : 'unsure';
      return { image: index + 1, verdict, reason: String(item?.reason || 'The image could not be judged reliably.').slice(0, 300) };
    });
    res.json({ results: normalized, model: process.env.GEMINI_MODEL || 'gemini-2.5-flash' });
  } catch (error) {
    console.error('Inspection error:', error);
    const status = error instanceof multer.MulterError ? 400 : 500;
    res.status(status).json({ error: error.message || 'Inspection failed. Please try again.' });
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(400).json({ error: err.message || 'Upload failed.' });
});

app.listen(port, () => {
  console.log(`Defect Inspector is running at http://localhost:${port}`);
  if (!process.env.GEMINI_API_KEY) console.log('Add GEMINI_API_KEY to .env before running an inspection.');
});
