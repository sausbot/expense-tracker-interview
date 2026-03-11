/**
 * @fileoverview Integration tests for expenses routes
 *
 * Tests the actual HTTP endpoints with real database integration.
 *
 * Routes tested:
 * - POST /api/expenses
 * - GET /api/expenses
 * - PUT /api/expenses/:id
 * - DELETE /api/expenses/:id
 * - GET /api/expenses/monthly-total
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import app from "../../src/index";
import db from "../../src/db/knex";

// Integration tests for /api/expenses — endpoint level only.
describe("Expenses Routes Integration Tests", () => {
  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    await db.migrate.latest();
    await db.seed.run();
  });

  beforeEach(async () => {
    // clear mutable tables only
    await db("expenses").del();
    await db("import_history").del();
    await db("import_sessions").del();
  });

  afterAll(async () => {
    await db.destroy();
  });

  async function loginDemo() {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo@example.com", password: "password123" });
    return res.body.token as string;
  }

  async function getCategoryId() {
    const res = await request(app).get("/api/categories");
    return res.body[0].id as number;
  }

  describe("POST /api/expenses", () => {
    it("creates expense", async () => {
      // Arrange
      const token = await loginDemo();
      const categoryId = await getCategoryId();

      const payload = {
        amount: 42.5,
        description: "Test lunch",
        date: "2026-03-01",
        categoryId,
      };

      // Act
      const res = await request(app)
        .post("/api/expenses")
        .set("Authorization", `Bearer ${token}`)
        .send(payload);

      // Assert
      expect(res.status).toBe(201);
      expect(res.headers["content-type"]).toMatch(/application\/json/);
      expect(res.body).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          amount: expect.anything(),
        }),
      );

      // Verify persistence via API
      const list = await request(app)
        .get("/api/expenses")
        .set("Authorization", `Bearer ${token}`);
      expect(list.status).toBe(200);
      expect(Array.isArray(list.body)).toBe(true);
      expect(list.body.some((e: any) => e.id === res.body.id)).toBe(true);
    });

    it("returns 401", async () => {
      // Act
      const res = await request(app).post("/api/expenses").send({
        amount: 10,
        description: "x",
        date: "2026-03-01",
        categoryId: 1,
      });

      // Assert
      expect(res.status).toBe(401);
    });

    it("returns 400 for validation", async () => {
      // Arrange
      const token = await loginDemo();
      const categoryId = await getCategoryId();

      // Act
      const bad = await request(app)
        .post("/api/expenses")
        .set("Authorization", `Bearer ${token}`)
        .send({ amount: -10, description: "", date: "bad-date", categoryId });

      // Assert
      expect(bad.status).toBe(400);
    });
  });

  describe("GET /api/expenses", () => {
    it("isolates users", async () => {
      // Arrange: create user2 and an expense for them
      const reg = await request(app)
        .post("/api/auth/register")
        .send({ email: "u2@test.com", password: "SecurePass123!" });
      const token2 = reg.body.token as string;
      const cat = await getCategoryId();

      // Act: create expense for user2
      const e2 = await request(app)
        .post("/api/expenses")
        .set("Authorization", `Bearer ${token2}`)
        .send({
          amount: 15,
          description: "User2 expense",
          date: "2026-03-01",
          categoryId: cat,
        });
      expect(e2.status).toBe(201);

      // Assert: user1 shouldn't see user2's expense
      const token1 = await loginDemo();
      const list1 = await request(app)
        .get("/api/expenses")
        .set("Authorization", `Bearer ${token1}`);
      expect(list1.status).toBe(200);
      expect(list1.body.some((r: any) => r.id === e2.body.id)).toBe(false);
    });
  });

  describe("PUT /api/expenses/:id", () => {
    it("updates when owned and denies others", async () => {
      // Arrange
      const token = await loginDemo();
      const cat = await getCategoryId();
      const created = await request(app)
        .post("/api/expenses")
        .set("Authorization", `Bearer ${token}`)
        .send({
          amount: 20,
          description: "To edit",
          date: "2026-03-05",
          categoryId: cat,
        });
      expect(created.status).toBe(201);
      const id = created.body.id;

      // Act: update as owner
      const updated = await request(app)
        .put(`/api/expenses/${id}`)
        .set("Authorization", `Bearer ${token}`)
        .send({ description: "Edited", amount: 30 });

      // Assert
      expect(updated.status).toBe(200);
      expect(updated.body.description).toBe("Edited");

      // Act: another user attempts update
      const reg = await request(app)
        .post("/api/auth/register")
        .send({ email: "u3@test.com", password: "SecurePass123!" });
      const token3 = reg.body.token as string;
      const forbidden = await request(app)
        .put(`/api/expenses/${id}`)
        .set("Authorization", `Bearer ${token3}`)
        .send({ description: "Hacked" });

      // Assert
      expect(forbidden.status).toBe(404);
    });
  });

  describe("DELETE /api/expenses/:id", () => {
    it("deletes when owned and denies others", async () => {
      // Arrange
      const token = await loginDemo();
      const cat = await getCategoryId();
      const created = await request(app)
        .post("/api/expenses")
        .set("Authorization", `Bearer ${token}`)
        .send({
          amount: 25,
          description: "To delete",
          date: "2026-03-06",
          categoryId: cat,
        });
      expect(created.status).toBe(201);
      const id = created.body.id;

      // Act
      const del = await request(app)
        .delete(`/api/expenses/${id}`)
        .set("Authorization", `Bearer ${token}`);

      // Assert
      expect(del.status).toBe(204);

      // Act: another user attempts delete
      const reg = await request(app)
        .post("/api/auth/register")
        .send({ email: "u4@test.com", password: "SecurePass123!" });
      const token4 = reg.body.token as string;
      const del2 = await request(app)
        .delete(`/api/expenses/${id}`)
        .set("Authorization", `Bearer ${token4}`);

      // Assert
      expect(del2.status).toBe(404);
    });
  });

  describe("GET /api/expenses/monthly-total", () => {
    it("calculates totals", async () => {
      // Arrange
      const token = await loginDemo();
      const cat = await getCategoryId();
      await request(app)
        .post("/api/expenses")
        .set("Authorization", `Bearer ${token}`)
        .send({
          amount: 50,
          description: "M1",
          date: "2026-03-05",
          categoryId: cat,
        });
      await request(app)
        .post("/api/expenses")
        .set("Authorization", `Bearer ${token}`)
        .send({
          amount: 30,
          description: "M2",
          date: "2026-03-10",
          categoryId: cat,
        });

      // Act
      const res = await request(app)
        .get("/api/expenses/monthly-total?year=2026&month=3")
        .set("Authorization", `Bearer ${token}`);

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("total");
      expect(res.body.total).toBeGreaterThanOrEqual(80);
    });
  });
});
