import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import MensagemErro from '../components/MensagemErro';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [dados, setDados] = useState({ login: '', senha: '' });
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function aoEnviar(e) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await login(dados.login, dados.senha);
      navigate('/');
    } catch (err) {
      setErro(err);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="pagina-login">
      <div className="cartao cartao-login">
        <img src="/icons/icon-192.png" alt="" className="logo-login" />
        <h1>Bancada do Aroma</h1>
        <p className="texto-suave">Controle de estoque, receitas e produção artesanal.</p>
        <form onSubmit={aoEnviar}>
          <MensagemErro erro={erro} />
          <div className="campo">
            <label>Usuário</label>
            <input value={dados.login} onChange={(e) => setDados({ ...dados, login: e.target.value })} required autoFocus />
          </div>
          <div className="campo">
            <label>Senha</label>
            <input
              type="password"
              value={dados.senha}
              onChange={(e) => setDados({ ...dados, senha: e.target.value })}
              required
            />
          </div>
          <button className="botao" type="submit" disabled={enviando} style={{ width: '100%' }}>
            {enviando ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  );
}
