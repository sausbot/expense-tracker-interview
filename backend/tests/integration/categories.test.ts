/**
 * @fileoverview Integration tests for categories routes
 *
 * Tests the actual HTTP endpoints with real database integration.
 *
 * Routes tested:
 * - GET /api/categories
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import app from "../../src/index";
import db from "../../src/db/knex";

describe("Categories Routes Integration Tests", () => {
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

  describe("GET /api/categories", () => {
    it("returns categories and conforms to contract", async () => {
      // Act
      const response = await request(app).get("/api/categories");

      // Assert — endpoint-level checks only
      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toMatch(/application\/json/);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);

      // Known seeded categories
      const expectedSeeded = [
        { name: "Food", icon: "utensils" },
        { name: "Transport", icon: "car" },
        { name: "Entertainment", icon: "film" },
        { name: "Bills", icon: "file-text" },
        { name: "Shopping", icon: "shopping-bag" },
        { name: "Other", icon: "more-horizontal" },
      ];

      // Ensure expected seeded categories exist by name and icon
      expect(response.body).toEqual(
        expect.arrayContaining(
          expectedSeeded.map((c) => expect.objectContaining(c)),
        ),
      );
    });

    it("returns categories in consistent format", async () => {
      // Act
      const response = await request(app).get("/api/categories");

      // Assert — minimal contract checks
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body[0]).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          name: expect.any(String),
          icon: expect.any(String),
        }),
      );
      const category = response.body[0];
      expect(typeof category.name).toBe("string");
      expect(category.name.length).toBeGreaterThan(0);
      expect(typeof category.icon).toBe("string");
      expect(category.icon.length).toBeGreaterThan(0);
    });

    it("returns categories with proper content types", async () => {
      const response = await request(app).get("/api/categories");
      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toMatch(/application\/json/);
      expect(Array.isArray(response.body)).toBe(true);
    });

    it("should not require authentication", async () => {
      const response = await request(app).get("/api/categories");
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });
});
