import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import MensagemErro from '../../components/MensagemErro';

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [perfis, setPerfis] = useState([]);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState({ nome: '', login: '', senha: '', perfil_id: '' });
  const [editandoId, setEditandoId] = useState(null);
  const [formEdicao, setFormEdicao] = useState({ nome: '', perfil_id: '', senha: '' });
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState(null);

  async function carregar() {
    try {
      const [u, p] = await Promise.all([api.get('/usuarios'), api.get('/perfis')]);
      setUsuarios(u);
      setPerfis(p);
    } catch (err) {
      setErro(err);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function aoCriar(e) {
    e.preventDefault();
    setErro(null);
    try {
      await api.post('/usuarios', { ...form, perfil_id: Number(form.perfil_id) });
      setForm({ nome: '', login: '', senha: '', perfil_id: '' });
      setMostrarForm(false);
      carregar();
    } catch (err) {
      setErro(err);
    }
  }

  async function alternarAtivo(usuario) {
    setErro(null);
    try {
      await api.patch(`/usuarios/${usuario.id}`, { ativo: !usuario.ativo });
      carregar();
    } catch (err) {
      setErro(err);
    }
  }

  function abrirEdicao(usuario) {
    setEditandoId(usuario.id);
    setFormEdicao({ nome: usuario.nome, perfil_id: String(usuario.perfil_id), senha: '' });
    setErro(null);
    setSucesso(null);
  }

  async function salvarEdicao(e, usuarioId) {
    e.preventDefault();
    setErro(null);
    setSucesso(null);
    try {
      const payload = { nome: formEdicao.nome, perfil_id: Number(formEdicao.perfil_id) };
      if (formEdicao.senha) {
        if (formEdicao.senha.length < 8) {
          throw { message: 'A nova senha deve ter no mínimo 8 caracteres.' };
        }
        payload.senha = formEdicao.senha;
      }
      await api.patch(`/usuarios/${usuarioId}`, payload);
      setSucesso('Cadastro atualizado com sucesso.');
      setEditandoId(null);
      carregar();
    } catch (err) {
      setErro(err);
    }
  }

  return (
    <div>
      <div className="linha" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Perfis</h2>
        <button className="botao" onClick={() => setMostrarForm((v) => !v)}>{mostrarForm ? 'Cancelar' : '+ Novo perfil'}</button>
      </div>

      <MensagemErro erro={erro} />
      {sucesso && <div className="mensagem-sucesso">{sucesso}</div>}

      {mostrarForm && (
        <form className="cartao" onSubmit={aoCriar}>
          <div className="linha">
            <div className="campo">
              <label>Nome</label>
              <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
            </div>
            <div className="campo">
              <label>Login</label>
              <input value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} required />
            </div>
            <div className="campo">
              <label>Senha (mín. 8 caracteres)</label>
              <input type="password" value={form.senha} onChange={(e) => setForm({ ...form, senha: e.target.value })} required minLength={8} />
            </div>
            <div className="campo">
              <label>Perfil</label>
              <select value={form.perfil_id} onChange={(e) => setForm({ ...form, perfil_id: e.target.value })} required>
                <option value="">Selecione...</option>
                {perfis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
            </div>
          </div>
          <button className="botao" type="submit">Salvar</button>
        </form>
      )}

      <div className="cartao tabela-scroll">
        <table>
          <thead><tr><th>Nome</th><th>Login</th><th>Perfil</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id}>
                <td>{u.nome}</td>
                <td className="texto-suave">{u.login}</td>
                <td className="texto-suave">{u.perfil_nome}</td>
                <td><span className={`selo ${u.ativo ? 'selo-sucesso' : 'selo-erro'}`}>{u.ativo ? 'ativa' : 'inativa'}</span></td>
                <td>
                  <div className="lista-acoes" style={{ marginTop: 0 }}>
                    <button className="botao-secundario" onClick={() => abrirEdicao(u)}>Editar</button>
                    <button className="botao-secundario" onClick={() => alternarAtivo(u)}>{u.ativo ? 'Desativar' : 'Ativar'}</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editandoId !== null && (
        <form className="cartao" onSubmit={(e) => salvarEdicao(e, editandoId)}>
          <h3>Editar cadastro</h3>
          <div className="linha">
            <div className="campo">
              <label>Nome</label>
              <input value={formEdicao.nome} onChange={(e) => setFormEdicao({ ...formEdicao, nome: e.target.value })} required />
            </div>
            <div className="campo">
              <label>Perfil</label>
              <select value={formEdicao.perfil_id} onChange={(e) => setFormEdicao({ ...formEdicao, perfil_id: e.target.value })} required>
                {perfis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
            </div>
            <div className="campo">
              <label>Nova senha</label>
              <input type="password" value={formEdicao.senha} onChange={(e) => setFormEdicao({ ...formEdicao, senha: e.target.value })} minLength={8} placeholder="••••••••" />
              <span className="dica-campo">Deixe em branco para não alterar</span>
            </div>
          </div>
          <div className="lista-acoes">
            <button className="botao" type="submit">Salvar alterações</button>
            <button className="botao-secundario" type="button" onClick={() => setEditandoId(null)}>Cancelar</button>
          </div>
        </form>
      )}
    </div>
  );
}
