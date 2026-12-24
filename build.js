// Makes main.js from src: node build.js [server address]
const fs = require('fs')
const read = f => fs.readFileSync(__dirname + '/src/' + f, 'utf8')
const base = process.argv[2] || 'https://baro.baro-focus.workers.dev'
const parts = {__NET__: read('net.js'), __BASE__: JSON.stringify(base), __PAGE__: JSON.stringify(read('page.html'))}
fs.writeFileSync(__dirname + '/main.js', read('plugin.js').replace(/__(NET|BASE|PAGE)__/g, m => parts[m]))
