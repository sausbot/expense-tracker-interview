/**
 * @fileoverview unit tests for import service
 *
 * Tested functions:
 * - getActiveSession
 * - getSession
 * - createSession
 * - cancelSession
 * - uploadCsv
 * - saveMapping
 * - updateRow
 * - skipRow
 * - confirmImport
 * - listImportHistory
 * - getParsedRows
 */

import { describe, it, expect, beforeEach, vi } from "vitest";

const mockDb = vi.hoisted(() => {
  const mockWhere = vi.fn();
  const mockWhereNotIn = vi.fn();
  const mockOrderBy = vi.fn();
  const mockFirst = vi.fn();
  const mockInsert = vi.fn();
  const mockUpdate = vi.fn();
  const mockSelect = vi.fn();
  const mockTransaction = vi.fn();
  const mockFnNow = vi.fn();

  const chain: any = {
    where: mockWhere,
    whereNotIn: mockWhereNotIn,
    orderBy: mockOrderBy,
    first: mockFirst,
    insert: mockInsert,
    update: mockUpdate,
    select: mockSelect,
    then: vi.fn((resolve) => resolve([])),
  };

  // Chain all query methods to return the same chain object
  mockWhere.mockReturnValue(chain);
  mockWhereNotIn.mockReturnValue(chain);
  mockOrderBy.mockReturnValue(chain);
  mockSelect.mockReturnValue(chain);

  const db: any = vi.fn((_table?: string) => chain);
  mockTransaction.mockImplementation(async (fn: any) => fn(db));
  mockFnNow.mockImplementation(() => new Date().toISOString());
  db.transaction = mockTransaction;
  db.fn = { now: mockFnNow };

  // Mock logger in the same hoisted block
  const mockLogger = {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  };

  return {
    db,
    chain,
    mockWhere,
    mockWhereNotIn,
    mockOrderBy,
    mockFirst,
    mockInsert,
    mockUpdate,
    mockSelect,
    mockTransaction,
    mockFnNow,
    mockLogger,
  };
});

// Mock the database
vi.mock("../../src/db/knex.js", () => ({
  default: mockDb.db,
}));

// Mock logger
vi.mock("../../src/logger.js", () => ({
  default: mockDb.mockLogger,
}));

import {
  getActiveSession,
  uploadCsv,
  saveMapping,
  updateRow,
  skipRow,
  confirmImport,
  getParsedRows,
  getSession,
  createSession,
  cancelSession,
  listImportHistory,
} from "../../src/services/importService.js";

describe("importService", () => {
  const mockUserId = 1;
  const mockSessionId = 100;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.mockFnNow.mockReturnValue("2026-03-11T12:00:00.000Z");
  });

  describe("getActiveSession", () => {
    it("should propagate database errors", async () => {
      // Arrange
      const dbError = new Error("Database connection failed");
      mockDb.mockFirst.mockRejectedValue(dbError);

      // Act & Assert
      await expect(getActiveSession(mockUserId)).rejects.toThrow(
        "Database connection failed",
      );
    });

    it("returns active session when present", async () => {
      // Arrange
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        status: "upload",
      };
      mockDb.mockFirst.mockResolvedValueOnce(session);

      // Act
      const res = await getActiveSession(mockUserId);

      // Assert
      expect(res).toEqual(session);
    });
  });

  describe("uploadCsv", () => {
    it("should throw error for insufficient CSV data", async () => {
      // Arrange
      const fileName = "empty.csv";
      const csvContent = "Date,Amount,Description"; // Only header, no data
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        status: "upload",
      };

      mockDb.mockFirst.mockResolvedValue(session);

      // Act & Assert
      await expect(uploadCsv(mockUserId, fileName, csvContent)).rejects.toThrow(
        "CSV must have at least a header row and one data row",
      );
    });

    it("should upload CSV and detect structure successfully", async () => {
      // Arrange
      const fileName = "expenses.csv";
      const csvContent = "Date,Amount,Description\n2026-03-11,25.50,Coffee";
      const existingSession = {
        id: mockSessionId,
        userId: mockUserId,
        status: "upload",
      };

      mockDb.mockFirst
        .mockResolvedValueOnce(existingSession) // getActiveSession
        .mockResolvedValueOnce(existingSession); // getSession after update

      mockDb.mockUpdate.mockResolvedValue(1);

      // Act & Assert
      const result = await uploadCsv(mockUserId, fileName, csvContent);

      // Assert
      expect(mockDb.mockUpdate).toHaveBeenCalledWith({
        fileName,
        fileSize: csvContent.length,
        rawCsvData: csvContent,
        status: "upload",
        updatedAt: expect.any(String),
      });

      expect(result.structure).toMatchObject({
        headers: ["Date", "Amount", "Description"],
        delimiter: ",",
        rowCount: 1,
        sampleRows: [["2026-03-11", "25.50", "Coffee"]],
      });
    });
  });

  describe("saveMapping", () => {
    it("should save mapping and parse rows successfully", async () => {
      // Arrange
      const mapping = {
        date: "Date",
        amount: "Amount",
        description: "Description",
        category: "Category",
      };
      const csvContent =
        "Date,Amount,Description,Category\n2026-03-11,25.50,Coffee,Food\n2026-03-10,100.00,Gas,Transport";
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        status: "upload",
        rawCsvData: csvContent,
      };

      const categories = [
        { id: 1, name: "Food" },
        { id: 2, name: "Transport" },
        { id: 3, name: "Other" },
      ];

      mockDb.mockFirst.mockResolvedValueOnce(session); // getSession
      mockDb.mockSelect.mockResolvedValue(categories); // categories
      mockDb.mockUpdate.mockResolvedValue(1);
      mockDb.mockFirst.mockResolvedValueOnce(session); // getSession after update

      // Act & Assert
      const result = await saveMapping(mockSessionId, mockUserId, mapping);

      // Assert
      expect(result.validCount).toBe(2);
      expect(result.invalidCount).toBe(0);
      expect(result.parsedRows).toHaveLength(2);
      expect(mockDb.mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          columnMapping: JSON.stringify(mapping),
          parsedRows: expect.any(String),
          validRowCount: 2,
          invalidRowCount: 0,
          status: "preview",
          updatedAt: expect.any(String),
        }),
      );
    });

    it("should handle invalid data and calculate counts correctly", async () => {
      // Arrange
      const mapping = {
        date: "Date",
        amount: "Amount",
        description: "Description",
      };
      const csvContent = "Date,Amount,Description\n2026-03-11,,\n,25.50,Coffee";
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        rawCsvData: csvContent,
      };
      const categories = [{ id: 1, name: "Other" }];

      mockDb.mockFirst.mockResolvedValueOnce(session);
      mockDb.mockSelect.mockResolvedValue(categories);
      mockDb.mockUpdate.mockResolvedValue(1);
      mockDb.mockFirst.mockResolvedValueOnce(session);

      // Act & Assert
      const result = await saveMapping(mockSessionId, mockUserId, mapping);

      // Assert
      expect(result.validCount).toBe(0);
      expect(result.invalidCount).toBe(2);
      expect(result.parsedRows).toHaveLength(2);
      expect(result.parsedRows[0].errors).toContainEqual({
        field: "amount",
        message: "Amount is required and must be a number",
      });
      expect(result.parsedRows[0].errors).toContainEqual({
        field: "description",
        message: "Description is required",
      });
    });

    it("should throw error when session not found", async () => {
      // Arrange
      const mapping = {
        date: "Date",
        amount: "Amount",
        description: "Description",
      };
      mockDb.mockFirst.mockResolvedValue(null);

      // Act & Assert
      await expect(
        saveMapping(mockSessionId, mockUserId, mapping),
      ).rejects.toThrow("Session not found");
    });

    it("should throw error when no CSV data in session", async () => {
      // Arrange
      const mapping = {
        date: "Date",
        amount: "Amount",
        description: "Description",
      };
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        rawCsvData: null,
      };

      mockDb.mockFirst.mockResolvedValue(session);

      // Act & Assert
      await expect(
        saveMapping(mockSessionId, mockUserId, mapping),
      ).rejects.toThrow("No CSV data in session");
    });
  });

  describe("updateRow", () => {
    it("should update row data and re-validate successfully", async () => {
      // Arrange
      const rowIndex = 0;
      const updates = {
        date: "2026-03-12",
        amount: 30.0,
        description: "Updated Coffee",
        category: "Food",
      };

      const existingParsedRows = [
        {
          rowIndex: 0,
          originalData: {
            Date: "2026-03-11",
            Amount: "25.50",
            Description: "Coffee",
          },
          date: "2026-03-11",
          amount: 25.5,
          description: "Coffee",
          category: null,
          categoryId: null,
          errors: [],
          skipped: false,
        },
        {
          rowIndex: 1,
          originalData: { Date: "2026-03-10", Amount: "", Description: "" },
          date: "2026-03-10",
          amount: null,
          description: "",
          category: null,
          categoryId: null,
          errors: [
            {
              field: "amount",
              message: "Amount is required and must be a number",
            },
          ],
          skipped: false,
        },
      ];

      const session = {
        id: mockSessionId,
        userId: mockUserId,
        parsedRows: JSON.stringify(existingParsedRows),
      };
      const categories = [{ id: 1, name: "Food" }];

      mockDb.mockFirst.mockResolvedValueOnce(session);
      mockDb.mockSelect.mockResolvedValue(categories);
      mockDb.mockUpdate.mockResolvedValue(1);

      // Act & Assert
      const result = await updateRow(
        mockSessionId,
        mockUserId,
        rowIndex,
        updates,
      );

      // Assert
      expect(result.date).toBe("2026-03-12");
      expect(result.amount).toBe(30.0);
      expect(result.description).toBe("Updated Coffee");
      expect(result.category).toBe("Food");
      expect(result.categoryId).toBe(1);
      expect(result.errors).toEqual([]);

      expect(mockDb.mockUpdate).toHaveBeenCalledWith({
        parsedRows: expect.any(String),
        validRowCount: 1,
        invalidRowCount: 1,
        updatedAt: expect.any(String),
      });
    });

    it("should throw error when session not found", async () => {
      // Arrange
      mockDb.mockFirst.mockResolvedValue(null);

      // Act & Assert
      await expect(updateRow(mockSessionId, mockUserId, 0, {})).rejects.toThrow(
        "Session not found",
      );
    });

    it("should throw error when no parsed rows in session", async () => {
      // Arrange
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        parsedRows: null,
      };
      mockDb.mockFirst.mockResolvedValue(session);

      // Act & Assert
      await expect(updateRow(mockSessionId, mockUserId, 0, {})).rejects.toThrow(
        "No parsed rows in session",
      );
    });

    it("should throw error when row not found", async () => {
      // Arrange
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        parsedRows: JSON.stringify([]),
      };
      mockDb.mockFirst.mockResolvedValue(session);

      // Act & Assert
      await expect(updateRow(mockSessionId, mockUserId, 0, {})).rejects.toThrow(
        "Row not found",
      );
    });
  });

  describe("skipRow", () => {
    it("should skip row and update counts correctly", async () => {
      // Arrange
      const rowIndex = 1;
      const parsedRows = [
        {
          rowIndex: 0,
          date: "2026-03-11",
          amount: 25.5,
          description: "Coffee",
          errors: [],
          skipped: false,
        },
        {
          rowIndex: 1,
          date: "2026-03-10",
          amount: 100.0,
          description: "Gas",
          errors: [],
          skipped: false,
        },
      ];
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        parsedRows: JSON.stringify(parsedRows),
      };

      mockDb.mockFirst.mockResolvedValue(session);
      mockDb.mockUpdate.mockResolvedValue(1);

      // Act & Assert
      const result = await skipRow(mockSessionId, mockUserId, rowIndex, true);

      // Assert
      expect(result.skipped).toBe(true);
      expect(mockDb.mockUpdate).toHaveBeenCalledWith({
        parsedRows: expect.any(String),
        validRowCount: 1,
        invalidRowCount: 0,
        skippedRowCount: 1,
        updatedAt: expect.any(String),
      });
    });

    it("should unskip row and update counts correctly", async () => {
      // Arrange
      const rowIndex = 0;
      const parsedRows = [
        {
          rowIndex: 0,
          date: "2026-03-11",
          amount: 25.5,
          description: "Coffee",
          errors: [],
          skipped: true,
        },
        {
          rowIndex: 1,
          date: null,
          amount: null,
          description: "",
          errors: [{ field: "date", message: "Date is required" }],
          skipped: false,
        },
      ];
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        parsedRows: JSON.stringify(parsedRows),
      };

      mockDb.mockFirst.mockResolvedValue(session);
      mockDb.mockUpdate.mockResolvedValue(1);

      // Act & Assert
      const result = await skipRow(mockSessionId, mockUserId, rowIndex, false);

      // Assert
      expect(result.skipped).toBe(false);
      expect(mockDb.mockUpdate).toHaveBeenCalledWith({
        parsedRows: expect.any(String),
        validRowCount: 1,
        invalidRowCount: 1,
        skippedRowCount: 0,
        updatedAt: expect.any(String),
      });
    });

    it("should throw error when row not found", async () => {
      // Arrange
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        parsedRows: JSON.stringify([]),
      };
      mockDb.mockFirst.mockResolvedValue(session);

      // Act & Assert
      await expect(skipRow(mockSessionId, mockUserId, 0, true)).rejects.toThrow(
        "Row not found",
      );
    });
  });

  describe("confirmImport", () => {
    it("should throw error when session not found", async () => {
      // Arrange
      vi.clearAllMocks();
      mockDb.mockFirst.mockResolvedValueOnce(null);

      // Act & Assert
      await expect(confirmImport(mockSessionId, mockUserId)).rejects.toThrow(
        "Session not found",
      );
    });

    it("should throw error when session not in preview status", async () => {
      // Arrange
      vi.clearAllMocks();
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        status: "upload",
      };
      mockDb.mockFirst.mockResolvedValueOnce(session);

      // Act & Assert
      await expect(confirmImport(mockSessionId, mockUserId)).rejects.toThrow(
        "Session is not in preview status",
      );
    });

    it("should throw error when no valid rows to import", async () => {
      // Arrange
      const parsedRows = [
        {
          rowIndex: 0,
          date: null,
          amount: null,
          description: "",
          errors: [{ field: "date", message: "Date is required" }],
          skipped: false,
        },
      ];
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        status: "preview",
        parsedRows: JSON.stringify(parsedRows),
      };
      mockDb.mockFirst.mockResolvedValue(session);

      // Act & Assert
      await expect(confirmImport(mockSessionId, mockUserId)).rejects.toThrow(
        "No valid rows to import",
      );
    });

    it("should handle transaction errors", async () => {
      // Arrange
      const parsedRows = [
        {
          rowIndex: 0,
          date: "2026-03-11",
          amount: 25.5,
          description: "Coffee",
          categoryId: 1,
          errors: [],
          skipped: false,
        },
      ];
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        status: "preview",
        fileName: "expenses.csv",
        parsedRows: JSON.stringify(parsedRows),
      };
      mockDb.mockFirst.mockResolvedValue(session);

      const transactionError = new Error("Transaction failed");
      mockDb.mockTransaction.mockRejectedValue(transactionError);

      // Act & Assert
      await expect(confirmImport(mockSessionId, mockUserId)).rejects.toThrow(
        "Transaction failed",
      );
    });

    it("completes import successfully", async () => {
      // Arrange
      const parsedRows = [
        {
          rowIndex: 0,
          date: "2026-03-11",
          amount: 25.5,
          description: "Coffee",
          categoryId: 1,
          errors: [],
          skipped: false,
        },
      ];
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        status: "preview",
        fileName: "expenses.csv",
        parsedRows: JSON.stringify(parsedRows),
      };

      // getSession -> defaultCategory -> history
      mockDb.mockFirst
        .mockResolvedValueOnce(session) // getSession
        .mockResolvedValueOnce({ id: 1 }) // defaultCategory
        .mockResolvedValueOnce({
          id: 1,
          sessionId: mockSessionId,
          importedRows: 1,
          totalRows: 1,
          skippedRows: 0,
        }); // history

      // Make inserts/updates succeed inside transaction
      mockDb.mockInsert.mockResolvedValue(1);
      mockDb.mockUpdate.mockResolvedValue(1);
      mockDb.mockTransaction.mockImplementationOnce(async (fn: any) => {
        // call transaction function with the mock db
        await fn(mockDb.db);
        return;
      });

      // Act
      const result = await confirmImport(mockSessionId, mockUserId);

      // Assert
      expect(result.importedCount).toBe(1);
      expect(result.skippedCount).toBe(0);
      expect(result.history).toEqual(
        expect.objectContaining({ sessionId: mockSessionId }),
      );
    });
  });

  describe("getParsedRows", () => {
    it("should return parsed rows when session has data", async () => {
      // Arrange
      const parsedRows = [
        {
          rowIndex: 0,
          originalData: {
            Date: "2026-03-11",
            Amount: "25.50",
            Description: "Coffee",
          },
          date: "2026-03-11",
          amount: 25.5,
          description: "Coffee",
          category: "Food",
          categoryId: 1,
          errors: [],
          skipped: false,
        },
      ];
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        parsedRows: JSON.stringify(parsedRows),
      };
      mockDb.mockFirst.mockResolvedValue(session);

      // Act & Assert
      const result = await getParsedRows(mockSessionId, mockUserId);

      // Assert
      expect(result).toEqual(parsedRows);
    });

    it("should return empty array when session not found or no parsedRows", async () => {
      // Arrange & Act & Assert (session missing)
      mockDb.mockFirst.mockResolvedValue(null);
      expect(await getParsedRows(mockSessionId, mockUserId)).toEqual([]);

      // Arrange & Act & Assert (no parsedRows)
      mockDb.mockFirst.mockResolvedValue({
        id: mockSessionId,
        userId: mockUserId,
        parsedRows: null,
      });
      expect(await getParsedRows(mockSessionId, mockUserId)).toEqual([]);
    });
  });

  describe("getSession", () => {
    it("returns session when found", async () => {
      // Arrange
      const session = {
        id: mockSessionId,
        userId: mockUserId,
        status: "upload",
      };
      mockDb.mockFirst.mockResolvedValueOnce(session);

      // Act
      const res = await getSession(mockSessionId, mockUserId);

      // Assert
      expect(res).toEqual(session);
    });

    it("returns null when not found", async () => {
      // Arrange
      mockDb.mockFirst.mockResolvedValueOnce(null);

      // Act
      const res = await getSession(mockSessionId, mockUserId);

      // Assert
      expect(res).toBeNull();
    });

    it("propagates database errors", async () => {
      // Arrange
      const err = new Error("DB failure");
      mockDb.mockFirst.mockRejectedValueOnce(err);

      // Act & Assert
      await expect(getSession(mockSessionId, mockUserId)).rejects.toThrow(
        "DB failure",
      );
    });
  });

  describe("createSession", () => {
    it("creates a session and returns it", async () => {
      // Arrange
      mockDb.mockUpdate.mockResolvedValueOnce(1); // cancel existing
      mockDb.mockInsert.mockResolvedValueOnce([mockSessionId]);
      mockDb.mockFirst.mockResolvedValueOnce({
        id: mockSessionId,
        userId: mockUserId,
        status: "upload",
      });

      // Act
      const res = await createSession(mockUserId);

      // Assert
      expect(mockDb.mockUpdate).toHaveBeenCalled();
      expect(mockDb.mockInsert).toHaveBeenCalled();
      expect(res.id).toBe(mockSessionId);
    });

    it("throws when insert fails", async () => {
      // Arrange
      mockDb.mockUpdate.mockResolvedValueOnce(1);
      mockDb.mockInsert.mockRejectedValueOnce(new Error("Insert failed"));

      // Act & Assert
      await expect(createSession(mockUserId)).rejects.toThrow("Insert failed");
    });
  });

  describe("cancelSession", () => {
    it("returns true when a session is cancelled", async () => {
      // Arrange
      mockDb.mockUpdate.mockResolvedValueOnce(1);

      // Act
      const res = await cancelSession(mockSessionId, mockUserId);

      // Assert
      expect(res).toBe(true);
    });

    it("returns false when no rows are updated", async () => {
      // Arrange
      mockDb.mockUpdate.mockResolvedValueOnce(0);

      // Act
      const res = await cancelSession(mockSessionId, mockUserId);

      // Assert
      expect(res).toBe(false);
    });

    it("propagates db errors", async () => {
      // Arrange
      mockDb.mockUpdate.mockRejectedValueOnce(new Error("Update failed"));

      // Act & Assert
      await expect(cancelSession(mockSessionId, mockUserId)).rejects.toThrow(
        "Update failed",
      );
    });
  });

  describe("listImportHistory", () => {
    it("returns history array on success", async () => {
      // Arrange
      const entries = [{ id: 1, sessionId: mockSessionId }];
      mockDb.chain.then.mockImplementationOnce((resolve) => resolve(entries));

      // Act
      const res = await listImportHistory(mockUserId);

      // Assert
      expect(res).toEqual(entries);
    });

    it("propagates errors from db", async () => {
      // Arrange
      mockDb.chain.then.mockImplementationOnce((resolve, reject) =>
        // call the reject callback directly to avoid unhandled promise rejection
        reject(new Error("DB fail")),
      );

      // Act & Assert
      await expect(listImportHistory(mockUserId)).rejects.toThrow("DB fail");
    });
  });
});
