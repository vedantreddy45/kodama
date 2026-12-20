import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
const read = (name) => readFileSync('dist/' + name, 'utf8')
const files = {}
for (const name of readdirSync('public/assets')) {
  const mime = name.endsWith('.mp3')
    ? 'audio/mpeg'
    : name.endsWith('gltf')
      ? 'model/gltf+json'
      : 'image/webp'
  files['./assets/' + name] =
    'data:' + mime + ';base64,' + readFileSync('dist/assets/' + name).toString('base64')
}
const html = read('index.html')
  .replace(
    /<script type="module" crossorigin src="\/?([^"]+)"><\/script>/,
    (_, src) =>
      '<script type="module">window.kodamaAssets=' +
      JSON.stringify(files) +
      ';\n' +
      read(src).replaceAll('</script', '<\\/script') +
      '</script>',
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="\/?([^"]+)">/,
    (_, src) => '<style>' + read(src) + '</style>',
  )
  .replace(
    '</head>',
    '<!--\n' + read('THREE-LICENSE.txt') + '\n' + read('CREDITS.txt') + '-->\n</head>',
  )
if (!html.includes('window.kodamaAssets=')) throw Error('Missing script in production build')
writeFileSync('Kodama.html', html)
