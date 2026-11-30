// Web-only stylesheets (global.css, *.module.css) are bundled by Metro; tell TypeScript they exist.
declare module '*.module.css' {
  const classes: Record<string, string>;
  export default classes;
}
declare module '*.css';
