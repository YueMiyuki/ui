import { createCssVariablesTheme } from "shiki/core";

export const codeTheme = createCssVariablesTheme({
  name: "miyuki",
  variablePrefix: "--shiki-",
  variableDefaults: {},
  fontStyle: true,
});
