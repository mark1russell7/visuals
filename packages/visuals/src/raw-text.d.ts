// The type of a file that a bundler gives as text: Vite with the query `?raw`, and the build of this package with its plugin `rawText`.
declare module "*.css?raw" {
  const text: string;
  export default text;
}
