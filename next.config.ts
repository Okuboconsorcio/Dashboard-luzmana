import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O pdfkit lê os arquivos de fonte (Helvetica.afm) em tempo de execução.
  // Empacotado, o caminho quebra; como pacote externo ele é lido do node_modules.
  serverExternalPackages: ["pdfkit"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Sistema interno: não aparece em buscador nem abre dentro de outro site.
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
