import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const config = [
  // `next lint` skipped these on its own; the ESLint CLI needs them listed.
  { ignores: [".next/**", "out/**", "build/**", "next-env.d.ts", ".claude/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    // Images here are user-uploaded data URLs; next/image adds nothing.
    rules: { "@next/next/no-img-element": "off" },
  },
];

export default config;
