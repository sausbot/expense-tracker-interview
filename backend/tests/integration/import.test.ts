/**
 * @fileoverview Integration tests for import routes
 *
 * Tests the actual HTTP endpoints with real database integration.
 *
 * Routes tested:
 * - POST /api/import/upload
 * - POST /api/import/session
 * - GET /api/import/session
 * - POST /api/import/session/:id/mapping
 * - POST /api/import/session/:id/confirm
 * - DELETE /api/import/session/:id
 * - GET /api/import/history
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import app from "../../src/index";
import db from "../../src/db/knex";

describe("Import Routes Integration Tests", () => {
  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    await db.migrate.latest();
    await db.seed.run();
  });

  beforeEach(async () => {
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

  describe("POST /api/import/upload", () => {
    it("returns session", async () => {
      // Arrange
      const token = await loginDemo();
      const csv = `date,amount,description,category\n2026-03-01,12.34,Coffee,Food`;

      // Act
      const res = await request(app)
        .post("/api/import/upload")
        .set("Authorization", `Bearer ${token}`)
        .send({ fileName: "upload.csv", csvContent: csv });

      // Assert
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty("session");
      expect(res.body.session).toHaveProperty("id");
      expect(res.body).toHaveProperty("structure");
    });

    it("returns 401", async () => {
      // Arrange
      const csv = `date,amount,description,category\n2026-03-02,5.00,Snack,Other`;

      // Act
      const res = await request(app)
        .post("/api/import/upload")
        .send({ fileName: "f.csv", csvContent: csv });

      // Assert
      expect(res.status).toBe(401);
    });

    it("returns 400 for invalid body", async () => {
      // Arrange
      const token = await loginDemo();

      // Act
      const res = await request(app)
        .post("/api/import/upload")
        .set("Authorization", `Bearer ${token}`)
        .send({ fileName: "bad.csv" });

      // Assert
      expect([400, 422]).toContain(res.status);
    });
  });

  describe("POST /api/import/session", () => {
    it("creates session", async () => {
      // Arrange
      const token = await loginDemo();

      // Act
      const res = await request(app)
        .post("/api/import/session")
        .set("Authorization", `Bearer ${token}`)
        .send();

      // Assert
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty("session");
      expect(res.body.session).toHaveProperty("id");
    });
  });

  describe("GET /api/import/session", () => {
    it("returns active session", async () => {
      // Arrange
      const token = await loginDemo();
      const csv = `date,amount,description,category\n2026-03-04,3.50,Candy,Other`;
      const upload = await request(app)
        .post("/api/import/upload")
        .set("Authorization", `Bearer ${token}`)
        .send({ fileName: "a.csv", csvContent: csv });
      expect(upload.status).toBe(201);

      // Act
      const res = await request(app)
        .get("/api/import/session")
        .set("Authorization", `Bearer ${token}`);

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("session");
    });

    it("returns 404 when none", async () => {
      // Arrange
      const token = await loginDemo();

      // Arrange continued: ensure no active session exists
      const created = await request(app)
        .post("/api/import/session")
        .set("Authorization", `Bearer ${token}`)
        .send();
      if (created.status === 201) {
        await request(app)
          .delete(`/api/import/session/${created.body.session.id}`)
          .set("Authorization", `Bearer ${token}`);
      }

      // Act
      const res = await request(app)
        .get("/api/import/session")
        .set("Authorization", `Bearer ${token}`);

      // Assert
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/import/session/:id", () => {
    it("cancels session", async () => {
      // Arrange
      const token = await loginDemo();
      const csv = `date,amount,description,category\n2026-03-07,2.00,Del,Food`;
      const upload = await request(app)
        .post("/api/import/upload")
        .set("Authorization", `Bearer ${token}`)
        .send({ fileName: "d.csv", csvContent: csv });
      expect(upload.status).toBe(201);
      const sessionId = upload.body.session.id as number;

      // Act
      const del = await request(app)
        .delete(`/api/import/session/${sessionId}`)
        .set("Authorization", `Bearer ${token}`);

      // Assert
      expect([200, 204]).toContain(del.status);
    });
  });

  describe("POST /api/import/session/:id/mapping", () => {
    it("returns parsedRows", async () => {
      // Arrange
      const token = await loginDemo();
      const csv = `date,amount,description,category\n2026-03-01,12.34,Coffee,Food`;
      const upload = await request(app)
        .post("/api/import/upload")
        .set("Authorization", `Bearer ${token}`)
        .send({ fileName: "m.csv", csvContent: csv });
      expect(upload.status).toBe(201);
      const sessionId = upload.body.session.id as number;

      // Act
      const res = await request(app)
        .post(`/api/import/session/${sessionId}/mapping`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          columnMapping: {
            date: "date",
            amount: "amount",
            description: "description",
            category: "category",
          },
        });

      // Assert
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.parsedRows)).toBe(true);
    });

    it("invalid mapping returns error", async () => {
      // Arrange
      const token = await loginDemo();

      // Act
      const bad = await request(app)
        .post("/api/import/session/999999/mapping")
        .set("Authorization", `Bearer ${token}`)
        .send({ columnMapping: { date: "date" } });

      // Assert
      expect([400, 404]).toContain(bad.status);
    });
  });

  describe("POST /api/import/session/:id/confirm", () => {
    it("imports rows", async () => {
      // Arrange
      const token = await loginDemo();
      const csv = `date,amount,description,category\n2026-03-01,12.34,Coffee,Food`;
      const upload = await request(app)
        .post("/api/import/upload")
        .set("Authorization", `Bearer ${token}`)
        .send({ fileName: "c.csv", csvContent: csv });
      expect(upload.status).toBe(201);
      const sessionId = upload.body.session.id as number;
      const mapping = await request(app)
        .post(`/api/import/session/${sessionId}/mapping`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          columnMapping: {
            date: "date",
            amount: "amount",
            description: "description",
            category: "category",
          },
        });
      expect(mapping.status).toBe(200);

      // Act
      const res = await request(app)
        .post(`/api/import/session/${sessionId}/confirm`)
        .set("Authorization", `Bearer ${token}`)
        .send();

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("importedCount");
    });

    it("skips invalid rows", async () => {
      // Arrange
      const token = await loginDemo();
      const csv = `date,amount,description,category\n2026-03-06,10.00,Good,Food\ninvalid,5.00,Bad,Food`;
      const upload = await request(app)
        .post("/api/import/upload")
        .set("Authorization", `Bearer ${token}`)
        .send({ fileName: "p.csv", csvContent: csv });
      expect(upload.status).toBe(201);
      const sessionId = upload.body.session.id as number;
      const mapping = await request(app)
        .post(`/api/import/session/${sessionId}/mapping`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          columnMapping: {
            date: "date",
            amount: "amount",
            description: "description",
            category: "category",
          },
        });
      expect(mapping.status).toBe(200);

      // Act
      const res = await request(app)
        .post(`/api/import/session/${sessionId}/confirm`)
        .set("Authorization", `Bearer ${token}`)
        .send();

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("skippedCount");
      expect(res.body.skippedCount).toBeGreaterThanOrEqual(1);
    });
  });

  describe("GET /api/import/history", () => {
    it("returns history", async () => {
      // Arrange
      const token = await loginDemo();
      const csv = `date,amount,description,category\n2026-03-01,12.34,Coffee,Food`;
      const upload = await request(app)
        .post("/api/import/upload")
        .set("Authorization", `Bearer ${token}`)
        .send({ fileName: "h.csv", csvContent: csv });
      expect(upload.status).toBe(201);
      const sessionId = upload.body.session.id as number;
      const mapping = await request(app)
        .post(`/api/import/session/${sessionId}/mapping`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          columnMapping: {
            date: "date",
            amount: "amount",
            description: "description",
            category: "category",
          },
        });
      expect(mapping.status).toBe(200);
      const confirm = await request(app)
        .post(`/api/import/session/${sessionId}/confirm`)
        .set("Authorization", `Bearer ${token}`)
        .send();
      expect(confirm.status).toBe(200);

      // Act
      const res = await request(app)
        .get("/api/import/history")
        .set("Authorization", `Bearer ${token}`);

      // Assert
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
    });
  });
});
