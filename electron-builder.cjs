'use strict';
// Configuração do electron-builder (antes ficava em "build" no package.json). O electron-builder acha este arquivo
// sozinho pelo nome. Tem que ser .cjs e NÃO .js: com .js, o cmd do Windows acha "electron-builder.js" na pasta
// antes do comando de verdade e o abre no WScript (sai com código 0 sem compilar nada). Nome e IDs vêm de src/marca.js.
const marca = require('./src/marca');

module.exports = {
  appId: marca.appId,
  productName: marca.nome,
  copyright: 'Versão não oficial, baseada no Xerife TeleDisco criado por Xerife Tech',
  files: ['main.js', 'preload.js', 'src/**', 'renderer/**', 'assets/**'],
  extraResources: [
    { from: 'vendor', to: 'vendor', filter: ['rclone.exe', 'winfsp.msi', 'LICENSE*'] },
  ],
  compression: 'maximum',
  npmRebuild: false,
  directories: { output: 'dist' },
  win: {
    icon: 'assets/icon.ico',
    target: ['nsis', 'portable'],
  },
  nsis: {
    include: 'build/installer.nsh',
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: marca.nome,
    artifactName: `${marca.arquivo}-\${version}-setup.\${ext}`,
  },
  portable: {
    artifactName: `${marca.arquivo}-\${version}-portable.\${ext}`,
  },
};
