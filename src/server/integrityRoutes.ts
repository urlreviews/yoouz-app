import express, { type Request, type Response } from "express";
import crypto from "crypto";
import type { Client } from "@libsql/client";
import {
  getBusinessIntegrityDetails,
  getReviewIntegrityDetails,
  getUserIntegrityTimeline,
} from "./integrityEngine";
import {
  purgeIntegrityDevSeed,
  seedIntegrityDevScenarios,
  type DevSeedSyncCallbacks,
} from "./integrityDevSeed";

export interface IntegrityRouterOptions {
  getDb: () => Client | null;
  getFallbackReviews?: () => any[];
  isDeletedReview?: (id: string) => boolean;
  devSeedCallbacks?: DevSeedSyncCallbacks;
}

function isDevSeedAllowed(): boolean {
  if (process.env.ENABLE_INTEGRITY_DEV_SEED === "true") return true;
  if (process.env.NODE_ENV !== "production") return true;
  return false;
}

export function createIntegrityRouter(options: IntegrityRouterOptions): express.Router {
  const router = express.Router();

  // GET /api/integrity/review/:reviewId — Instant cached Proof Drawer payload
  router.get("/review/:reviewId", async (req: Request, res: Response) => {
    try {
      const reviewId = String(req.params.reviewId || "").trim();
      if (!reviewId || reviewId.length > 160) {
        return res.status(400).json({ error: "Invalid review ID" });
      }
      const db = options.getDb();
      if (!db) {
        return res.status(503).json({ error: "Database unavailable" });
      }
      const details = await getReviewIntegrityDetails(db, reviewId);
      return res.json(details);
    } catch (err: any) {
      console.error("[Integrity] GET /review error:", err?.message || err);
      return res.status(500).json({ error: "Failed to load review integrity details" });
    }
  });

  // GET /api/integrity/business/:businessId — Business notice bar, isolated rating & 12-week SVG activity chart
  router.get("/business/:businessId", async (req: Request, res: Response) => {
    try {
      const businessId = String(req.params.businessId || "").trim();
      if (!businessId || businessId.length > 160) {
        return res.status(400).json({ error: "Invalid business ID" });
      }
      const db = options.getDb();
      if (!db) {
        return res.status(503).json({ error: "Database unavailable" });
      }
      const summary = await getBusinessIntegrityDetails(db, businessId);
      return res.json(summary);
    } catch (err: any) {
      console.error("[Integrity] GET /business error:", err?.message || err);
      return res.status(500).json({ error: "Failed to load business integrity summary" });
    }
  });

  // GET /api/integrity/user/:userId/timeline — Public chronological timeline + footprint + cluster status + handle history
  router.get("/user/:userId/timeline", async (req: Request, res: Response) => {
    try {
      const userId = decodeURIComponent(String(req.params.userId || "").trim());
      if (!userId || userId.length > 160) {
        return res.status(400).json({ error: "Invalid user identifier" });
      }
      const db = options.getDb();
      if (!db) {
        return res.status(503).json({ error: "Database unavailable" });
      }
      const timeline = await getUserIntegrityTimeline(db, userId, {
        fallbackReviews: options.getFallbackReviews ? options.getFallbackReviews() : undefined,
        isDeletedReview: options.isDeletedReview,
      });
      return res.json(timeline);
    } catch (err: any) {
      console.error("[Integrity] GET /user/timeline error:", err?.message || err);
      return res.status(500).json({ error: "Failed to load user activity timeline" });
    }
  });

  // POST /api/integrity/appeals — Reviewer submits factual context note on their own flagged review
  router.post("/appeals", async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const flagId = String(body.flagId || body.flag_id || "").trim();
      const reviewId = String(body.reviewId || body.review_id || "").trim();
      const userId = String(body.userId || body.user_id || "").trim();
      const note = String(body.note || "").trim();

      if (!flagId || !reviewId || !userId) {
        return res.status(400).json({ error: "Missing required appeal fields" });
      }
      if (note.length < 5 || note.length > 500) {
        return res.status(400).json({ error: "Context note must be between 5 and 500 characters" });
      }

      const db = options.getDb();
      if (!db) {
        return res.status(503).json({ error: "Database unavailable" });
      }

      // Verify flag exists and belongs to the submitting reviewer
      const flagRs = await db.execute({
        sql: `SELECT id, review_id, user_id FROM review_integrity_flags WHERE id = ? AND review_id = ? LIMIT 1`,
        args: [flagId, reviewId],
      });
      if (flagRs.rows.length === 0) {
        return res.status(404).json({ error: "Pattern notice not found" });
      }

      const ownerId = String((flagRs.rows[0] as any).user_id || "").trim();
      // Check review author record as well in case client passed handle/id alias
      const revRs = await db.execute({
        sql: `SELECT userId, authorName FROM videoReviews WHERE id = ? LIMIT 1`,
        args: [reviewId],
      });
      const revRow = revRs.rows[0] as any;
      const allowedOwners = new Set(
        [ownerId, revRow?.userId, revRow?.authorName]
          .filter(Boolean)
          .map((v) => String(v).trim().toLowerCase())
      );

      if (!allowedOwners.has(userId.toLowerCase())) {
        return res.status(403).json({ error: "Only the author of this review can add a context note" });
      }

      const appealId = `appeal_${crypto.randomBytes(8).toString("hex")}`;
      const nowIso = new Date().toISOString();

      await db.execute({
        sql: `INSERT INTO integrity_appeals (id, flag_id, review_id, user_id, note, status, created_at)
              VALUES (?, ?, ?, ?, ?, 'open', ?)`,
        args: [appealId, flagId, reviewId, ownerId || userId, note, nowIso],
      });

      return res.status(201).json({
        id: appealId,
        flag_id: flagId,
        review_id: reviewId,
        user_id: ownerId || userId,
        note,
        status: "open",
        created_at: nowIso,
      });
    } catch (err: any) {
      console.error("[Integrity] POST /appeals error:", err?.message || err);
      return res.status(500).json({ error: "Failed to save context note" });
    }
  });

  // POST /api/integrity/dev-seed — Gated local/dev test seed toggle for all 4 scenarios
  router.post("/dev-seed", async (_req: Request, res: Response) => {
    if (!isDevSeedAllowed()) {
      return res.status(403).json({ error: "Dev seed endpoint is disabled in production" });
    }
    try {
      const db = options.getDb();
      if (!db) return res.status(503).json({ error: "Database unavailable" });
      const report = await seedIntegrityDevScenarios(db, options.devSeedCallbacks);
      return res.json(report);
    } catch (err: any) {
      console.error("[Integrity] POST /dev-seed error:", err?.message || err);
      return res.status(500).json({ error: "Failed to seed test scenarios" });
    }
  });

  // DELETE /api/integrity/dev-seed — Cleanly purges all dev_seed_integrity_* records
  router.delete("/dev-seed", async (_req: Request, res: Response) => {
    if (!isDevSeedAllowed()) {
      return res.status(403).json({ error: "Dev seed endpoint is disabled in production" });
    }
    try {
      const db = options.getDb();
      if (!db) return res.status(503).json({ error: "Database unavailable" });
      const result = await purgeIntegrityDevSeed(db, options.devSeedCallbacks);
      return res.json(result);
    } catch (err: any) {
      console.error("[Integrity] DELETE /dev-seed error:", err?.message || err);
      return res.status(500).json({ error: "Failed to purge test scenarios" });
    }
  });

  return router;
}
