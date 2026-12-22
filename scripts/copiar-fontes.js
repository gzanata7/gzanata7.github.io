// Copia as fontes da ZV (Inter e Cormorant Garamond) para dentro do app, para funcionar sem internet.
const fs = require('fs');
const path = require('path');
const destino = path.join(__dirname, '..', 'www', 'fonts');
fs.mkdirSync(destino, { recursive: true });
const arquivos = [
  ['@fontsource/inter/files/inter-latin-400-normal.woff2', 'inter-400.woff2'],
  ['@fontsource/inter/files/inter-latin-600-normal.woff2', 'inter-600.woff2'],
  ['@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2', 'cormorant-600.woff2']
];
for (const [origem, nome] of arquivos) {
  fs.copyFileSync(require.resolve(origem), path.join(destino, nome));
}
console.log('Fontes copiadas para www/fonts');
