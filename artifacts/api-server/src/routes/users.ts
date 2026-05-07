import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";

const router: IRouter = Router();

router.put("/users/profile", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;
  const { name, specialty } = req.body;

  const updates: Partial<typeof usersTable.$inferInsert> = {};
  if (name) updates.name = name;
  if (specialty !== undefined) updates.specialty = specialty;

  const [updated] = await db
    .update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, userId))
    .returning();

  res.json({
    id: updated.id,
    email: updated.email,
    name: updated.name,
    specialty: updated.specialty,
    createdAt: updated.createdAt,
  });
});

export default router;
