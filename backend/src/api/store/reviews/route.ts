import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { createProductReview, listProductReviews } from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const productId = String(req.query.product_id || "");
  const reviews = await listProductReviews(
    req.scope,
    productId || undefined,
    true
  );
  const avgRating = reviews.length
    ? Number(
        (
          reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
        ).toFixed(1)
      )
    : 5;
  return res.json({ ok: true, avg_rating: avgRating, count: reviews.length, reviews });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    product_id?: string;
    product_title?: string;
    author_name?: string;
    author_email?: string;
    rating?: number;
    comment?: string;
  };
  if (!body.author_name?.trim() || !body.comment?.trim()) {
    return res.status(400).json({
      ok: false,
      message: "Escribe tu nombre y tu opinión antes de publicar la reseña.",
    });
  }
  const review = await createProductReview(req.scope, {
    product_id: body.product_id || "ALL",
    product_title: body.product_title,
    author_name: body.author_name,
    author_email: body.author_email,
    rating: Number(body.rating || 5),
    comment: body.comment,
  });
  return res.json({ ok: true, review });
}
