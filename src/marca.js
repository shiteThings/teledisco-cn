'use strict';
// Nome e identificadores desta versão NÃO OFICIAL (baseada no Xerife TeleDisco, de Xerife Tech).
// Único lugar para trocar o nome: o app (janela, bandeja, textos {app}, Telegram > Dispositivos) e o
// electron-builder.config.js leem daqui. (Não dá para ler o "build" do package.json com o app empacotado:
// o electron-builder tira esse campo.) Se mudar "arquivo", ajuste os nomes em .github/workflows/build.yml.
//
// NÃO mude aqui os formatos de dados (título/marca do canal, "app" do índice): ficam iguais ao original
// para o mesmo canal do Telegram continuar funcionando nas duas versões.
module.exports = {
  nome: 'TeleDisco CN',
  appId: 'unofficial.teledisco.cn',
  arquivo: 'TeleDisco-CN', // começo do nome dos instaladores: TeleDisco-CN-<versão>-setup.exe
  originalUrl: 'https://github.com/XerifeTech-code/xerife-teledisco',
};
