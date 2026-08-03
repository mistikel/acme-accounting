import { Injectable } from '@nestjs/common';
import fs from 'fs';
import path from 'path';
import { ParsedCSVData } from './csv.model';

@Injectable()
export class CsvService {
  private cache = new Map<string, ParsedCSVData>();

  async getCSVData(filePath: string): Promise<string[]> {
    const fileName = path.basename(filePath);
    const stats = await fs.promises.stat(filePath);

    // Check if file is cached and hasn't been modified
    const cached = this.cache.get(fileName);
    if (cached && cached.lastModified.getTime() === stats.mtime.getTime()) {
      return cached.lines;
    }

    // Read and cache the file
    const content = await fs.promises.readFile(filePath, 'utf-8');
    const lines = content.trim().split('\n');

    this.cache.set(fileName, {
      fileName,
      lastModified: stats.mtime,
      lines,
    });

    return lines;
  }

  getCSVDataSync(filePath: string): string[] {
    const fileName = path.basename(filePath);
    const stats = fs.statSync(filePath);

    // Check if file is cached and hasn't been modified
    const cached = this.cache.get(fileName);
    if (cached && cached.lastModified.getTime() === stats.mtime.getTime()) {
      return cached.lines;
    }

    // Read and cache the file
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.trim().split('\n');

    this.cache.set(fileName, {
      fileName,
      lastModified: stats.mtime,
      lines,
    });

    return lines;
  }

  clearCache(): void {
    this.cache.clear();
  }

  getCacheStats(): { size: number; files: string[] } {
    return {
      size: this.cache.size,
      files: Array.from(this.cache.keys()),
    };
  }
}
