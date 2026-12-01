export const BUDGET_BYTES: number;
export function entryScripts(html: string): string[];
export function staticImports(code: string): string[];
export interface InitialJs { files: Array<{ path: string; gzip: number }>; totalGzip: number }
export function initialJs(entries: string[], read: (path: string) => Buffer): InitialJs;
export function checkBudget(totalGzip: number, limit?: number): { ok: boolean; message: string };
export function formatReport(result: InitialJs): string;
