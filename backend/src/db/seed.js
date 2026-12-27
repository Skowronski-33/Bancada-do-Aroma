require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./connection');
const { MATRIZ_PADRAO } = require('../utils/permissoesConfig');

const ADMIN_LOGIN = process.env.SEED_ADMIN_LOGIN || 'admin';
const ADMIN_SENHA = process.env.SEED_ADMIN_SENHA || 'troque-esta-senha';
const ADMIN_NOME = process.env.SEED_ADMIN_NOME || 'Proprietaria';

const seed = db.transaction(() => {
  const inserirPerfil = db.prepare('INSERT OR IGNORE INTO perfis (nome, descricao) VALUES (?, ?)');
  inserirPerfil.run('Proprietaria', 'Acesso total ao sistema.');
  inserirPerfil.run('Colaboradora', 'Registra producao e venda, consulta estoque; nao altera custos, receitas ou usuarios.');

  const perfis = db.prepare('SELECT id, nome FROM perfis').all();
  const inserirPermissao = db.prepare(
    'INSERT OR IGNORE INTO permissoes (perfil_id, chave_permissao, permitido) VALUES (?, ?, 1)'
  );
  for (const perfil of perfis) {
    const chaves = MATRIZ_PADRAO[perfil.nome] || [];
    for (const chave of chaves) {
      inserirPermissao.run(perfil.id, chave);
    }
  }

  db.prepare('INSERT OR IGNORE INTO linhas_produto (nome, descricao) VALUES (?, ?)').run(
    'Bem-me-quer',
    'Linha principal de sabonetes e velas artesanais.'
  );

  const jaExisteAdmin = db.prepare('SELECT id FROM usuarios WHERE login = ?').get(ADMIN_LOGIN);
  if (!jaExisteAdmin) {
    const proprietaria = db.prepare("SELECT id FROM perfis WHERE nome = 'Proprietaria'").get();
    const hash = bcrypt.hashSync(ADMIN_SENHA, 10);
    db.prepare('INSERT INTO usuarios (nome, login, senha_hash, perfil_id) VALUES (?, ?, ?, ?)').run(
      ADMIN_NOME,
      ADMIN_LOGIN,
      hash,
      proprietaria.id
    );
    console.log(`Usuaria inicial criada: login="${ADMIN_LOGIN}" senha="${ADMIN_SENHA}" (troque a senha apos o primeiro login).`);
  } else {
    console.log(`Usuaria "${ADMIN_LOGIN}" ja existe, nada a fazer.`);
  }
});

seed();
console.log('Seed concluido.');
