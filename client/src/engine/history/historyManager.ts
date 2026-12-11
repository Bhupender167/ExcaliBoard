import { ExcaliElement } from '@/types/drawing';

export interface HistoryEntry {
  elements: ExcaliElement[];
}

export class HistoryManager {
  private undoStack: ExcaliElement[][] = [];
  private redoStack: ExcaliElement[][] = [];
  private readonly maxHistory = 100;

  push(snapshot: ExcaliElement[]): void {
    const cloned = structuredClone(snapshot);
    this.undoStack.push(cloned);
    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undo(current: ExcaliElement[]): ExcaliElement[] | null {
    const prev = this.undoStack.pop();
    if (!prev) return null;
    this.redoStack.push(structuredClone(current));
    return structuredClone(prev);
  }

  redo(current: ExcaliElement[]): ExcaliElement[] | null {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.undoStack.push(structuredClone(current));
    return structuredClone(next);
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}
