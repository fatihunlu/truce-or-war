declare module '*.css';
declare module '*.svg' {
  const url: string;
  export default url;
}

/** The bundler's file lists (Vite), as far as the UI uses them. */
interface ImportMeta {
  glob<T>(pattern: string, options: { eager: true; query: string; import: string }): Record<string, T>;
}
