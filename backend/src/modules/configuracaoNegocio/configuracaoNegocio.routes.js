const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');

const router = express.Router();
router.use(autenticar);

function obterConfiguracaoNegocio() {
  let config = db.prepare('SELECT * FROM configuracao_negocio ORDER BY id DESC LIMIT 1').get();
  if (!config) {
    const info = db.prepare('INSERT INTO configuracao_negocio DEFAULT VALUES').run();
    config = db.prepare('SELECT * FROM configuracao_negocio WHERE id = ?').get(info.lastInsertRowid);
  }
  return config;
}

// RF30: dados fixos usados no rotulo tecnico (nome do negocio, contato).
router.get(
  '/',
  requerPermissao('produtos.ler'),
  asyncHandler((req, res) => {
    res.json(obterConfiguracaoNegocio());
  })
);

router.put(
  '/',
  requerPermissao('produtos.escrever'),
  asyncHandler((req, res) => {
    const atual = obterConfiguracaoNegocio();
    const { nome_negocio, whatsapp, instagram } = req.body || {};
    db.prepare(
      `UPDATE configuracao_negocio SET
        nome_negocio = COALESCE(?, nome_negocio),
        whatsapp = COALESCE(?, whatsapp),
        instagram = COALESCE(?, instagram),
        atualizado_em = datetime('now')
      WHERE id = ?`
    ).run(nome_negocio ?? null, whatsapp ?? null, instagram ?? null, atual.id);
    res.json(obterConfiguracaoNegocio());
  })
);

module.exports = router;
