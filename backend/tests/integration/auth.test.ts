/**
 * @fileoverview Integration tests for auth routes
 *
 * Tests the actual HTTP endpoints with real database integration.
 *
 * Routes tested:
 * - POST /auth/register
 * - POST /auth/login
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import app from "../../src/index";
import db from "../../src/db/knex";

describe("Auth Routes Integration Tests", () => {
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

  describe("POST /api/auth/register", () => {
    const validUserData = {
      email: "test@example.com",
      password: "password123",
    };

    it("registers new user successfully", async () => {
      // Act
      const response = await request(app)
        .post("/api/auth/register")
        .send(validUserData);

      // Assert
      expect(response.status).toBe(201);
      expect(response.body.user).toEqual({
        id: expect.any(Number),
        email: validUserData.email,
      });
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.token.length).toBeGreaterThan(0);
    });

    it("returns 400 for invalid email format", async () => {
      // Arrange
      const invalidData = {
        email: "invalid-email",
        password: "password123",
      };

      // Act
      const response = await request(app)
        .post("/api/auth/register")
        .send(invalidData);

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Invalid input");
      expect(response.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ["email"],
            message: "Invalid email",
          }),
        ]),
      );
    });

    it("returns 400 for password too short", async () => {
      // Arrange
      const invalidData = {
        email: "test@example.com",
        password: "123",
      };

      // Act
      const response = await request(app)
        .post("/api/auth/register")
        .send(invalidData);

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Invalid input");
      expect(response.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ["password"],
            message: "String must contain at least 6 character(s)",
          }),
        ]),
      );
    });

    it("returns 400 for missing required fields", async () => {
      // Arrange - missing password
      const invalidData = {
        email: "test@example.com",
      };

      // Act
      const response = await request(app)
        .post("/api/auth/register")
        .send(invalidData);

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Invalid input");
      expect(response.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ["password"],
            code: "invalid_type",
          }),
        ]),
      );
    });

    it("returns 409 for duplicate email", async () => {
      // Arrange - create user first
      await request(app).post("/api/auth/register").send(validUserData);

      // Act - try to register same email again
      const response = await request(app)
        .post("/api/auth/register")
        .send(validUserData);

      // Assert
      expect(response.status).toBe(409);
      expect(response.body.error).toBe("Email already registered");
    });

    it("returns 400 for empty request body", async () => {
      // Act
      const response = await request(app).post("/api/auth/register").send({});

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Invalid input");
      expect(response.body.details).toHaveLength(2); // email and password missing
    });
  });

  describe("POST /api/auth/login", () => {
    // Use seeded user: demo@example.com with password "password123"
    const seededUser = {
      email: "demo@example.com",
      password: "password123",
    };

    it("logs in successfully with valid credentials", async () => {
      // Act - use seeded user directly
      const response = await request(app)
        .post("/api/auth/login")
        .send(seededUser);

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.user).toEqual({
        id: 1, // seeded user has ID 1
        email: seededUser.email,
      });
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.token.length).toBeGreaterThan(0);
    });

    it("returns 401 for invalid password", async () => {
      // Arrange - use seeded user with wrong password
      const invalidCredentials = {
        email: seededUser.email,
        password: "wrongpassword",
      };

      // Act
      const response = await request(app)
        .post("/api/auth/login")
        .send(invalidCredentials);

      // Assert
      expect(response.status).toBe(401);
      expect(response.body.error).toBe("Invalid email or password");
    });

    it("returns 401 for non-existent user", async () => {
      // Arrange
      const nonExistentUser = {
        email: "nonexistent@example.com",
        password: "password123",
      };

      // Act
      const response = await request(app)
        .post("/api/auth/login")
        .send(nonExistentUser);

      // Assert
      expect(response.status).toBe(401);
      expect(response.body.error).toBe("Invalid email or password");
    });

    it("returns 400 for invalid email format", async () => {
      // Arrange
      const invalidData = {
        email: "invalid-email",
        password: "password123",
      };

      // Act
      const response = await request(app)
        .post("/api/auth/login")
        .send(invalidData);

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Invalid input");
      expect(response.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ["email"],
            message: "Invalid email",
          }),
        ]),
      );
    });

    it("returns 400 for missing required fields", async () => {
      // Arrange - missing password
      const invalidData = {
        email: "test@example.com",
      };

      // Act
      const response = await request(app)
        .post("/api/auth/login")
        .send(invalidData);

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Invalid input");
      expect(response.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ["password"],
            code: "invalid_type",
          }),
        ]),
      );
    });

    it("handles empty request body", async () => {
      // Act
      const response = await request(app).post("/api/auth/login").send({});

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Invalid input");
      expect(response.body.details).toHaveLength(2); // email and password missing
    });

    it("handles case sensitivity in email", async () => {
      // Arrange - try login with different case of seeded user email
      const caseVariant = {
        email: "DEMO@EXAMPLE.COM", // seeded user is demo@example.com
        password: seededUser.password,
      };

      // Act
      const response = await request(app)
        .post("/api/auth/login")
        .send(caseVariant);

      // Assert - Should fail since emails are case-sensitive in our implementation
      expect(response.status).toBe(401);
      expect(response.body.error).toBe("Invalid email or password");
    });
  });
});
