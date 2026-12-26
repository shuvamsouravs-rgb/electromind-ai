declare module 'plotly.js-dist-min' {
  export interface PlotlyHTMLElement extends HTMLElement {
    data: unknown[];
    layout: Record<string, unknown>;
  }
  export function newPlot(
    root: HTMLElement | string,
    data: Record<string, unknown>[],
    layout?: Record<string, unknown>,
    config?: Record<string, unknown>
  ): Promise<PlotlyHTMLElement>;
  export function react(
    root: HTMLElement | string,
    data: Record<string, unknown>[],
    layout?: Record<string, unknown>,
    config?: Record<string, unknown>
  ): Promise<PlotlyHTMLElement>;
  export function purge(root: HTMLElement | string): void;
  export function relayout(root: HTMLElement | string, update: Record<string, unknown>): Promise<PlotlyHTMLElement>;
}

declare module 'node:sqlite' {
  export interface StatementSync {
    run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
    get(...params: unknown[]): Record<string, unknown> | undefined;
    all(...params: unknown[]): Record<string, unknown>[];
  }
  export class DatabaseSync {
    constructor(location: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
