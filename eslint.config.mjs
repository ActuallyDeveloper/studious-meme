import nextConfig from "eslint-config-next";

const eslintConfig = [
  ...nextConfig,
  {
    ignores: ["node_modules/**"],
  },
  {
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs-during-render": "off",
      "react-hooks/immutability": "off",
      "@next/next/no-img-element": "off",
    },
  },
];

export default eslintConfig;
