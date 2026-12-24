import tseslint from "typescript-eslint";
export default [
  {
    ignores: [
      "**/dist/**",
      "**/.next/**",
      "**/next-env.d.ts",
      "**/playwright-report/**",
    ],
  },
  ...tseslint.configs.recommended,
];
