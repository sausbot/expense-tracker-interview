/**
 * @fileoverview unit tests for auth service
 *
 * Tested functions:
 * - register
 * - login
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import bcrypt from "bcryptjs";

const mockDb = vi.hoisted(() => {
  const mockWhere = vi.fn();
  const mockFirst = vi.fn();
  const mockInsert = vi.fn();
  const mockTransaction = vi.fn();
  const mockFnNow = vi.fn();

  const chain: any = {
    where: mockWhere,
    first: mockFirst,
    insert: mockInsert,
    then: vi.fn((resolve) => resolve([])),
  };

  mockWhere.mockReturnValue(chain);

  const db: any = vi.fn((_table?: string) => chain);
  mockTransaction.mockImplementation(async (fn: any) => fn(db));
  mockFnNow.mockImplementation(() => new Date().toISOString());
  db.transaction = mockTransaction;
  db.fn = { now: mockFnNow };

  return {
    db,
    chain,
    mockWhere,
    mockFirst,
    mockInsert,
    mockTransaction,
    mockFnNow,
  };
});

// Mock the database
vi.mock("../../src/db/knex.js", () => ({
  default: mockDb.db,
}));

import { register, login } from "../../src/services/authService.js";

describe("authService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("register", () => {
    it("should register a new user successfully", async () => {
      // Arrange
      const email = "test@example.com";
      const password = "password123";
      const userId = 1;

      mockDb.mockFirst.mockResolvedValue(undefined); // No existing user
      mockDb.mockInsert.mockResolvedValue([userId]);

      // Act
      const result = await register({ email, password });

      // Assert
      expect(mockDb.db).toHaveBeenCalledWith("users");
      expect(mockDb.mockWhere).toHaveBeenCalledWith({ email });
      expect(mockDb.mockFirst).toHaveBeenCalled();

      // Verify a user was inserted with hashed password
      expect(mockDb.mockInsert).toHaveBeenCalled();
      const insertCall = mockDb.mockInsert.mock.calls[0][0];
      expect(insertCall.email).toBe(email);
      expect(insertCall.passwordHash).toBeDefined();
      expect(insertCall.passwordHash).not.toBe(password); // Should be hashed

      // Verify result structure
      expect(result.user).toEqual({ id: userId, email });
      expect(result.token).toBeDefined();
      expect(typeof result.token).toBe("string");
    });

    it("should throw error when email is already registered", async () => {
      // Arrange
      const email = "existing@example.com";
      const password = "password123";
      const existingUser = { id: 1, email, passwordHash: "hash" };

      mockDb.mockFirst.mockResolvedValue(existingUser);

      // Act & Assert
      await expect(register({ email, password })).rejects.toThrow(
        "Email already registered",
      );

      expect(mockDb.db).toHaveBeenCalledWith("users");
      expect(mockDb.mockWhere).toHaveBeenCalledWith({ email });
      expect(mockDb.mockFirst).toHaveBeenCalled();
      expect(mockDb.mockInsert).not.toHaveBeenCalled();
    });

    it("should propagate database errors when checking existing user", async () => {
      // Arrange
      const email = "test@example.com";
      const password = "password123";
      const dbError = new Error("Database connection failed");

      mockDb.mockFirst.mockRejectedValue(dbError);

      // Act & Assert
      await expect(register({ email, password })).rejects.toThrow(
        "Database connection failed",
      );

      expect(mockDb.mockInsert).not.toHaveBeenCalled();
    });

    it("should propagate database errors when inserting user", async () => {
      // Arrange
      const email = "test@example.com";
      const password = "password123";
      const dbError = new Error("Insert failed");

      mockDb.mockFirst.mockResolvedValue(undefined);
      mockDb.mockInsert.mockRejectedValue(dbError);

      // Act & Assert
      await expect(register({ email, password })).rejects.toThrow(
        "Insert failed",
      );

      expect(mockDb.mockInsert).toHaveBeenCalled();
    });
  });

  describe("login", () => {
    it("should login user with valid credentials", async () => {
      // Arrange
      const email = "test@example.com";
      const password = "password123";
      const passwordHash = await bcrypt.hash(password, 10); // Create real hash
      const user = {
        id: 1,
        email,
        passwordHash,
      };

      mockDb.mockFirst.mockResolvedValue(user);

      // Act
      const result = await login({ email, password });

      // Assert
      expect(mockDb.db).toHaveBeenCalledWith("users");
      expect(mockDb.mockWhere).toHaveBeenCalledWith({ email });
      expect(mockDb.mockFirst).toHaveBeenCalled();

      expect(result.user).toEqual({ id: user.id, email: user.email });
      expect(result.token).toBeDefined();
      expect(typeof result.token).toBe("string");
    });

    it("should throw error when user does not exist", async () => {
      // Arrange
      const email = "nonexistent@example.com";
      const password = "password123";

      mockDb.mockFirst.mockResolvedValue(undefined);

      // Act & Assert
      await expect(login({ email, password })).rejects.toThrow(
        "Invalid email or password",
      );

      expect(mockDb.db).toHaveBeenCalledWith("users");
      expect(mockDb.mockWhere).toHaveBeenCalledWith({ email });
      expect(mockDb.mockFirst).toHaveBeenCalled();
      // No bcrypt compare should happen when user doesn't exist
    });

    it("should throw error when password is invalid", async () => {
      // Arrange
      const email = "test@example.com";
      const correctPassword = "password123";
      const wrongPassword = "wrongpassword";
      const passwordHash = await bcrypt.hash(correctPassword, 10); // Hash the correct password
      const user = {
        id: 1,
        email,
        passwordHash,
      };

      mockDb.mockFirst.mockResolvedValue(user);

      // Act & Assert
      await expect(login({ email, password: wrongPassword })).rejects.toThrow(
        "Invalid email or password",
      );

      expect(mockDb.db).toHaveBeenCalledWith("users");
      expect(mockDb.mockWhere).toHaveBeenCalledWith({ email });
      expect(mockDb.mockFirst).toHaveBeenCalled();
    });

    it("should propagate database errors when querying user", async () => {
      // Arrange
      const email = "test@example.com";
      const password = "password123";
      const dbError = new Error("Database query failed");

      mockDb.mockFirst.mockRejectedValue(dbError);

      // Act & Assert
      await expect(login({ email, password })).rejects.toThrow(
        "Database query failed",
      );

      expect(mockDb.db).toHaveBeenCalledWith("users");
      expect(mockDb.mockWhere).toHaveBeenCalledWith({ email });
    });
  });
});
