import { handler } from "../netlify/functions/audit.js";

export default async function (req, res) {
    try {
        const body = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
        const out = await handler({ httpMethod: req.method, body });
        Object.entries(out.headers || {}).forEach(([k, v]) => res.setHeader(k, v));
        res.status(out.statusCode).send(out.body);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "The audit failed unexpectedly. Please try again." });
    }
}