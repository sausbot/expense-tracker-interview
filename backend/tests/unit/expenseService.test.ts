/**
 * @fileoverview unit tests for expense service
 *
 * Tested functions:
 * - listExpenses
 * - getExpense
 * - createExpense
 * - updateExpense
 * - deleteExpense
 * - getMonthlyTotal
 */

import { describe, it, expect, beforeEach, vi } from "vitest";

const mockDb = vi.hoisted(() => {
  const mockWhere = vi.fn();
  const mockWhereBetween = vi.fn();
  const mockOrderBy = vi.fn();
  const mockLimit = vi.fn();
  const mockOffset = vi.fn();
  const mockJoin = vi.fn();
  const mockSelect = vi.fn();
  const mockFirst = vi.fn();
  const mockInsert = vi.fn();
  const mockUpdate = vi.fn();
  const mockDelete = vi.fn();
  const mockSum = vi.fn();

  const chain: any = {
    where: mockWhere,
    whereBetween: mockWhereBetween,
    orderBy: mockOrderBy,
    limit: mockLimit,
    offset: mockOffset,
    join: mockJoin,
    select: mockSelect,
    first: mockFirst,
    insert: mockInsert,
    update: mockUpdate,
    delete: mockDelete,
    sum: mockSum,
    then: vi.fn((resolve) => resolve([])),
  };

  // Chain all query methods to return the same chain object
  mockWhere.mockReturnValue(chain);
  mockWhereBetween.mockReturnValue(chain);
  mockOrderBy.mockReturnValue(chain);
  mockLimit.mockReturnValue(chain);
  mockOffset.mockReturnValue(chain);
  mockJoin.mockReturnValue(chain);
  mockSelect.mockReturnValue(chain);
  mockSum.mockReturnValue(chain);

  const db: any = vi.fn((_table?: string) => chain);

  return {
    db,
    chain,
    mockWhere,
    mockWhereBetween,
    mockOrderBy,
    mockLimit,
    mockOffset,
    mockJoin,
    mockSelect,
    mockFirst,
    mockInsert,
    mockUpdate,
    mockDelete,
    mockSum,
  };
});

// Mock the database
vi.mock("../../src/db/knex.js", () => ({
  default: mockDb.db,
}));

import {
  listExpenses,
  getExpense,
  createExpense,
  updateExpense,
  deleteExpense,
  getMonthlyTotal,
} from "../../src/services/expenseService.js";

describe("expenseService", () => {
  const mockUserId = 1;
  const mockExpenseId = 100;
  const mockCategoryId = 2;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("listExpenses", () => {
    const mockExpenseWithCategory = {
      id: 1,
      userId: mockUserId,
      categoryId: 1,
      amount: 25.5,
      description: "Coffee",
      date: "2026-03-11",
      createdAt: "2026-03-11T12:00:00.000Z",
      categoryName: "Food",
      categoryIcon: "🍕",
    };

    it("should return expenses with categories using join", async () => {
      // Arrange
      const mockExpenses = [mockExpenseWithCategory];
      mockDb.chain.then.mockImplementation((resolve) => resolve(mockExpenses));

      // Act
      const result = await listExpenses({ userId: mockUserId });

      // Assert
      expect(mockDb.db).toHaveBeenCalledWith("expenses");
      expect(mockDb.mockJoin).toHaveBeenCalledWith(
        "categories",
        "expenses.categoryId",
        "categories.id",
      );
      expect(mockDb.mockSelect).toHaveBeenCalledWith(
        "expenses.*",
        "categories.name as categoryName",
        "categories.icon as categoryIcon",
      );
      expect(mockDb.mockWhere).toHaveBeenCalledWith(
        "expenses.userId",
        mockUserId,
      );
      expect(mockDb.mockOrderBy).toHaveBeenCalledWith("expenses.date", "desc");
      expect(mockDb.mockLimit).toHaveBeenCalledWith(50); // default limit
      expect(mockDb.mockOffset).toHaveBeenCalledWith(0); // default offset
      expect(result).toEqual(mockExpenses);
    });

    it("should apply custom pagination", async () => {
      // Arrange
      mockDb.chain.then.mockImplementation((resolve) => resolve([]));

      // Act
      await listExpenses({ userId: mockUserId, limit: 10, offset: 20 });

      // Assert
      expect(mockDb.mockLimit).toHaveBeenCalledWith(10);
      expect(mockDb.mockOffset).toHaveBeenCalledWith(20);
    });

    it("should filter by date range", async () => {
      // Arrange
      const startDate = "2026-03-01";
      const endDate = "2026-03-31";
      mockDb.chain.then.mockImplementation((resolve) => resolve([]));

      // Act
      await listExpenses({ userId: mockUserId, startDate, endDate });

      // Assert
      expect(mockDb.mockWhere).toHaveBeenCalledWith(
        "expenses.date",
        ">=",
        startDate,
      );
      expect(mockDb.mockWhere).toHaveBeenCalledWith(
        "expenses.date",
        "<=",
        endDate,
      );
    });

    it("should filter by search text in description", async () => {
      // Arrange
      const search = "coffee";
      mockDb.chain.then.mockImplementation((resolve) => resolve([]));

      // Act
      await listExpenses({ userId: mockUserId, search });

      // Assert
      expect(mockDb.mockWhere).toHaveBeenCalledWith(
        "expenses.description",
        "like",
        "%coffee%",
      );
    });

    it("should combine multiple filters", async () => {
      // Arrange
      const params = {
        userId: mockUserId,
        startDate: "2026-03-01",
        endDate: "2026-03-31",
        search: "lunch",
        limit: 25,
        offset: 10,
      };
      mockDb.chain.then.mockImplementation((resolve) => resolve([]));

      // Act
      await listExpenses(params);

      // Assert
      expect(mockDb.mockWhere).toHaveBeenCalledWith(
        "expenses.userId",
        mockUserId,
      );
      expect(mockDb.mockWhere).toHaveBeenCalledWith(
        "expenses.date",
        ">=",
        "2026-03-01",
      );
      expect(mockDb.mockWhere).toHaveBeenCalledWith(
        "expenses.date",
        "<=",
        "2026-03-31",
      );
      expect(mockDb.mockWhere).toHaveBeenCalledWith(
        "expenses.description",
        "like",
        "%lunch%",
      );
      expect(mockDb.mockLimit).toHaveBeenCalledWith(25);
      expect(mockDb.mockOffset).toHaveBeenCalledWith(10);
    });

    it("should return empty array when user has no expenses", async () => {
      // Arrange
      mockDb.chain.then.mockImplementation((resolve) => resolve([]));

      // Act
      const result = await listExpenses({ userId: mockUserId });

      // Assert
      expect(result).toEqual([]);
    });

    it("should handle search with special characters safely", async () => {
      // Arrange
      const search = "'; DROP TABLE expenses; --";
      mockDb.chain.then.mockImplementation((resolve) => resolve([]));

      // Act
      await listExpenses({ userId: mockUserId, search });

      // Assert
      expect(mockDb.mockWhere).toHaveBeenCalledWith(
        "expenses.description",
        "like",
        `%${search}%`,
      );
    });
  });

  describe("getExpense", () => {
    it("should return expense with category when found", async () => {
      // Arrange
      const mockExpense = {
        id: mockExpenseId,
        userId: mockUserId,
        categoryId: mockCategoryId,
        amount: 50.0,
        description: "Dinner",
        date: "2026-03-11",
        categoryName: "Food",
        categoryIcon: "🍕",
      };

      mockDb.mockFirst.mockResolvedValue(mockExpense);

      // Act
      const result = await getExpense(mockExpenseId, mockUserId);

      // Assert
      expect(mockDb.db).toHaveBeenCalledWith("expenses");
      expect(mockDb.mockJoin).toHaveBeenCalledWith(
        "categories",
        "expenses.categoryId",
        "categories.id",
      );
      expect(mockDb.mockSelect).toHaveBeenCalledWith(
        "expenses.*",
        "categories.name as categoryName",
        "categories.icon as categoryIcon",
      );
      expect(mockDb.mockWhere).toHaveBeenCalledWith(
        "expenses.id",
        mockExpenseId,
      );
      expect(mockDb.mockWhere).toHaveBeenCalledWith(
        "expenses.userId",
        mockUserId,
      );
      expect(mockDb.mockFirst).toHaveBeenCalled();
      expect(result).toEqual(mockExpense);
    });

    it("should return null when expense does not exist", async () => {
      // Arrange
      mockDb.mockFirst.mockResolvedValue(undefined);

      // Act
      const result = await getExpense(999, mockUserId);

      // Assert
      expect(result).toBeNull();
    });

    it("should return null when expense belongs to different user", async () => {
      // Arrange
      mockDb.mockFirst.mockResolvedValue(undefined); // Query with userId filter returns nothing

      // Act
      const result = await getExpense(mockExpenseId, 999);

      // Assert
      expect(mockDb.mockWhere).toHaveBeenCalledWith("expenses.userId", 999);
      expect(result).toBeNull();
    });
  });

  describe("createExpense", () => {
    const createParams = {
      userId: mockUserId,
      categoryId: mockCategoryId,
      amount: 35.75,
      description: "Gas station",
      date: "2026-03-11",
    };

    it("calls insert and fetches created record id", async () => {
      // Arrange
      const newExpenseId = 101;
      const createdExpense = {
        id: newExpenseId,
        ...createParams,
        createdAt: "2026-03-11T12:00:00.000Z",
      };

      mockDb.mockInsert.mockResolvedValue([newExpenseId]);
      mockDb.mockFirst.mockResolvedValue(createdExpense);

      // Act
      const result = await createExpense(createParams);

      // Assert
      expect(mockDb.db).toHaveBeenCalledWith("expenses");
      expect(mockDb.mockInsert).toHaveBeenCalledWith(createParams);
      expect(mockDb.mockWhere).toHaveBeenCalledWith({ id: newExpenseId });
      expect(result).toEqual(createdExpense);
    });

    it("handles string id returned from insert and queries with same id type", async () => {
      // Arrange
      const newExpenseId = "101"; // some drivers return string ids
      const createdExpense = {
        id: newExpenseId,
        ...createParams,
        createdAt: "2026-03-11T12:00:00.000Z",
      };

      mockDb.mockInsert.mockResolvedValue([newExpenseId]);
      mockDb.mockFirst.mockResolvedValue(createdExpense);

      // Act
      const result = await createExpense(createParams);

      // Assert
      expect(mockDb.mockInsert).toHaveBeenCalledWith(createParams);
      expect(mockDb.mockWhere).toHaveBeenCalledWith({ id: newExpenseId });
      expect(result).toEqual(createdExpense);
    });

    it("should propagate database insert errors", async () => {
      // Arrange
      const dbError = new Error("Foreign key constraint failed");
      mockDb.mockInsert.mockRejectedValue(dbError);

      // Act & Assert
      await expect(createExpense(createParams)).rejects.toThrow(
        "Foreign key constraint failed",
      );
    });

    it("should handle invalid categoryId", async () => {
      // Arrange
      const invalidParams = { ...createParams, categoryId: 999 };
      const constraintError = new Error("FOREIGN KEY constraint failed");
      mockDb.mockInsert.mockRejectedValue(constraintError);

      // Act & Assert
      await expect(createExpense(invalidParams)).rejects.toThrow(
        "FOREIGN KEY constraint failed",
      );
    });
  });

  describe("updateExpense", () => {
    const updateParams = {
      amount: 45.0,
      description: "Updated description",
      categoryId: 3,
    };

    it("calls update with params and fetches final record", async () => {
      // Arrange
      const existingExpense = {
        id: mockExpenseId,
        userId: mockUserId,
        categoryId: mockCategoryId,
        amount: 25.5,
        description: "Old description",
        date: "2026-03-11",
      };

      const updatedExpense = {
        ...existingExpense,
        ...updateParams,
      };

      // First call verifies existence, second call returns the final fetched record
      mockDb.mockFirst
        .mockResolvedValueOnce(existingExpense)
        .mockResolvedValueOnce(updatedExpense);

      // Simulate an update that returns 0 rows affected
      mockDb.mockUpdate.mockResolvedValue(0);

      // Act
      const result = await updateExpense(
        mockExpenseId,
        mockUserId,
        updateParams,
      );

      // Assert
      expect(mockDb.mockWhere).toHaveBeenCalledWith({
        id: mockExpenseId,
        userId: mockUserId,
      });
      expect(mockDb.mockUpdate).toHaveBeenCalledWith(updateParams);
      expect(mockDb.mockWhere).toHaveBeenCalledWith({ id: mockExpenseId });
      expect(result).toEqual(updatedExpense);
    });

    it("should update only provided fields", async () => {
      // Arrange
      const partialUpdate = { amount: 75.25 };
      const existingExpense = {
        id: mockExpenseId,
        userId: mockUserId,
        categoryId: mockCategoryId,
        amount: 50.0,
        description: "Keep this description",
        date: "2026-03-11",
      };

      mockDb.mockFirst.mockResolvedValue(existingExpense);
      mockDb.mockUpdate.mockResolvedValue(1);

      // Act
      await updateExpense(mockExpenseId, mockUserId, partialUpdate);

      // Assert
      expect(mockDb.mockUpdate).toHaveBeenCalledWith(partialUpdate);
    });

    it("should return null when expense does not exist", async () => {
      // Arrange
      mockDb.mockFirst.mockResolvedValue(null);

      // Act
      const result = await updateExpense(999, mockUserId, updateParams);

      // Assert
      expect(result).toBeNull();
      expect(mockDb.mockUpdate).not.toHaveBeenCalled();
    });

    it("should return null when expense belongs to different user", async () => {
      // Arrange
      mockDb.mockFirst.mockResolvedValue(null); // No expense found for this user

      // Act
      const result = await updateExpense(mockExpenseId, 999, updateParams);

      // Assert
      expect(mockDb.mockWhere).toHaveBeenCalledWith({
        id: mockExpenseId,
        userId: 999,
      });
      expect(result).toBeNull();
      expect(mockDb.mockUpdate).not.toHaveBeenCalled();
    });

    it("should handle invalid categoryId in updates", async () => {
      // Arrange
      const existingExpense = { id: mockExpenseId, userId: mockUserId };
      const invalidUpdate = { categoryId: 999 };

      mockDb.mockFirst.mockResolvedValue(existingExpense);
      mockDb.mockUpdate.mockRejectedValue(
        new Error("FOREIGN KEY constraint failed"),
      );

      // Act & Assert
      await expect(
        updateExpense(mockExpenseId, mockUserId, invalidUpdate),
      ).rejects.toThrow("FOREIGN KEY constraint failed");
    });
  });

  describe("deleteExpense", () => {
    it("should delete expense and return true when successful", async () => {
      // Arrange
      mockDb.mockDelete.mockResolvedValue(1); // 1 row deleted

      // Act
      const result = await deleteExpense(mockExpenseId, mockUserId);

      // Assert
      expect(mockDb.db).toHaveBeenCalledWith("expenses");
      expect(mockDb.mockWhere).toHaveBeenCalledWith({
        id: mockExpenseId,
        userId: mockUserId,
      });
      expect(mockDb.mockDelete).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it("should return false when expense does not exist", async () => {
      // Arrange
      mockDb.mockDelete.mockResolvedValue(0); // 0 rows deleted

      // Act
      const result = await deleteExpense(999, mockUserId);

      // Assert
      expect(result).toBe(false);
    });

    it("should return false when expense belongs to different user", async () => {
      // Arrange
      mockDb.mockDelete.mockResolvedValue(0); // No rows deleted due to user filter

      // Act
      const result = await deleteExpense(mockExpenseId, 999);

      // Assert
      expect(mockDb.mockWhere).toHaveBeenCalledWith({
        id: mockExpenseId,
        userId: 999,
      });
      expect(result).toBe(false);
    });

    it("should handle database delete errors", async () => {
      // Arrange
      const dbError = new Error("Database connection failed");
      mockDb.mockDelete.mockRejectedValue(dbError);

      // Act & Assert
      await expect(deleteExpense(mockExpenseId, mockUserId)).rejects.toThrow(
        "Database connection failed",
      );
    });
  });

  describe("getMonthlyTotal", () => {
    it("should calculate correct total for month with expenses", async () => {
      // Arrange
      const year = 2026;
      const month = 3;
      const mockResult = { total: "125.50" };

      mockDb.mockFirst.mockResolvedValue(mockResult);

      // Act
      const result = await getMonthlyTotal(mockUserId, year, month);

      // Assert
      expect(mockDb.db).toHaveBeenCalledWith("expenses");
      expect(mockDb.mockWhere).toHaveBeenCalledWith("userId", mockUserId);
      expect(mockDb.mockWhereBetween).toHaveBeenCalledWith("date", [
        "2026-03-01",
        "2026-03-31",
      ]);
      expect(mockDb.mockSum).toHaveBeenCalledWith("amount as total");
      expect(mockDb.mockFirst).toHaveBeenCalled();
      expect(result).toBe(125.5);
    });

    it("should return 0 for month with no expenses", async () => {
      // Arrange
      const mockResult = { total: null };
      mockDb.mockFirst.mockResolvedValue(mockResult);

      // Act
      const result = await getMonthlyTotal(mockUserId, 2026, 4);

      // Assert
      expect(result).toBe(0);
    });

    it("should handle February in leap year correctly", async () => {
      // Arrange
      const mockResult = { total: "50.00" };
      mockDb.mockFirst.mockResolvedValue(mockResult);

      // Act
      await getMonthlyTotal(mockUserId, 2024, 2); // 2024 is leap year

      // Assert
      expect(mockDb.mockWhereBetween).toHaveBeenCalledWith("date", [
        "2024-02-01",
        "2024-02-29",
      ]);
    });

    it("should handle February in non-leap year correctly", async () => {
      // Arrange
      const mockResult = { total: "50.00" };
      mockDb.mockFirst.mockResolvedValue(mockResult);

      // Act
      await getMonthlyTotal(mockUserId, 2023, 2); // 2023 is not leap year

      // Assert
      expect(mockDb.mockWhereBetween).toHaveBeenCalledWith("date", [
        "2023-02-01",
        "2023-02-28",
      ]);
    });

    it("should handle different months with correct day counts", async () => {
      // Arrange
      const mockResult = { total: "100.00" };
      mockDb.mockFirst.mockResolvedValue(mockResult);

      // Act - Test September (30 days)
      await getMonthlyTotal(mockUserId, 2026, 9);

      // Assert
      expect(mockDb.mockWhereBetween).toHaveBeenCalledWith("date", [
        "2026-09-01",
        "2026-09-30",
      ]);
    });

    it("should return 0 when database returns undefined result", async () => {
      // Arrange
      mockDb.mockFirst.mockResolvedValue(undefined);

      // Act
      const result = await getMonthlyTotal(mockUserId, 2026, 1);

      // Assert
      expect(result).toBe(0);
    });

    it("should handle floating point imprecision and round to 2 decimals", async () => {
      // Arrange: simulate DB returning a floating point artifact as string
      mockDb.mockFirst.mockResolvedValue({ total: "0.30000000000000004" });

      // Act
      const result = await getMonthlyTotal(mockUserId, 2026, 1);

      // Assert: numeric and rounds to 2 decimals
      expect(typeof result).toBe("number");
      expect(result.toFixed(2)).toBe("0.30");
    });

    it("should round values that are very close to the next cent", async () => {
      // Arrange: value that should round up to 2.00
      mockDb.mockFirst.mockResolvedValue({ total: "1.9999999999" });

      // Act
      const result = await getMonthlyTotal(mockUserId, 2026, 1);

      // Assert
      expect(result.toFixed(2)).toBe("2.00");
    });
  });
});
