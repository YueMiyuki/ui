import { defineConfig, defineDocs } from "fumadocs-mdx/config";
import { codeTheme } from "./src/site/code-theme";

export const docs = defineDocs({ dir: "content/docs" });

export default defineConfig({
  mdxOptions: {
    rehypeCodeOptions: {
      themes: { light: codeTheme, dark: codeTheme },
    },
  },
});
