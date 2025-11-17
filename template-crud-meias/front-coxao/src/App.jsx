// App.jsx - Sistema de Gestão de Empréstimos - Coxão do Santinho
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import "./App.css";

const API = axios.create({
  baseURL: "http://localhost:3000",
  timeout: 8000,
});

// util
const notEmpty = (v) => String(v ?? "").trim().length > 0;
const toInt = (v, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

export default function App() {
  // -------------------------------
  // estado global simples
  // -------------------------------
  const [view, setView] = useState("login"); // 'login' | 'home' | 'materiais' | 'emprestimos'
  const [user, setUser] = useState(null); // {id, nome, email, tipo}

  // -------------------------------
  // login (4)
  // -------------------------------
  const [loginEmail, setLoginEmail] = useState("");
  const [loginSenha, setLoginSenha] = useState("");
  const doLogin = async (e) => {
    e?.preventDefault();
    if (!notEmpty(loginEmail) || !notEmpty(loginSenha)) {
      alert("Informe email e senha.");
      return;
    }
    try {
      const { data } = await API.post("/auth/login", {
        email: loginEmail,
        senha: loginSenha,
      });
      setUser(data);
      setView("home");
      setLoginEmail("");
      setLoginSenha("");
    } catch (err) {
      alert(err?.response?.data?.error || "Falha no login");
    }
  };

  const logout = () => {
    setUser(null);
    setView("login");
  };

  // -------------------------------
  // materiais esportivos (6) + uso em empréstimos (7)
  // -------------------------------
  const [materiais, setMateriais] = useState([]);
  const [loadingMateriais, setLoadingMateriais] = useState(false);
  const [q, setQ] = useState(""); // busca

  // form material
  const emptyMaterial = { 
    id: null, 
    nome: "", 
    categoria: "", 
    quantidade: 0, 
    estoque_minimo: 0,
    descricao: ""
  };
  const [materialForm, setMaterialForm] = useState(emptyMaterial);
  const [editandoId, setEditandoId] = useState(null);

  const carregarMateriais = async (term = q) => {
    setLoadingMateriais(true);
    try {
      const url = notEmpty(term) ? `/materiais?q=${encodeURIComponent(term)}` : "/materiais";
      const { data } = await API.get(url);
      setMateriais(Array.isArray(data) ? data : []);
    } catch (e) {
      alert("Erro ao carregar materiais");
    } finally {
      setLoadingMateriais(false);
    }
  };

  useEffect(() => {
    if (view === "materiais" || view === "emprestimos") carregarMateriais();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const materiaisOrdenados = useMemo(() => {
    return [...materiais].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
  }, [materiais]);

  const limparMaterialForm = () => {
    setMaterialForm(emptyMaterial);
    setEditandoId(null);
  };

  const validarMaterialForm = () => {
    const { nome, categoria, quantidade, estoque_minimo } = materialForm;
    if (!notEmpty(nome)) return "Informe o nome do material.";
    if (!notEmpty(categoria)) return "Informe a categoria do material.";
    if (toInt(quantidade) < 0) return "Quantidade não pode ser negativa.";
    if (toInt(estoque_minimo) < 0) return "Estoque mínimo não pode ser negativo.";
    return null;
  };

  const criarMaterial = async () => {
    const msg = validarMaterialForm();
    if (msg) return alert(msg);
    try {
      await API.post("/materiais", {
        nome: materialForm.nome.trim(),
        categoria: materialForm.categoria.trim(),
        quantidade: toInt(materialForm.quantidade),
        estoque_minimo: toInt(materialForm.estoque_minimo),
        descricao: materialForm.descricao.trim()
      });
      await carregarMateriais();
      limparMaterialForm();
    } catch (e) {
      alert(e?.response?.data?.error || "Erro ao criar material");
    }
  };

  const iniciarEdicao = (m) => {
    setEditandoId(m.id);
    setMaterialForm({
      id: m.id,
      nome: m.nome,
      categoria: m.categoria,
      quantidade: m.quantidade,
      estoque_minimo: m.estoque_minimo,
      descricao: m.descricao
    });
  };

  const salvarMaterial = async () => {
    if (!editandoId) return;
    const msg = validarMaterialForm();
    if (msg) return alert(msg);
    try {
      await API.put(`/materiais/${editandoId}`, {
        nome: materialForm.nome.trim(),
        categoria: materialForm.categoria.trim(),
        quantidade: toInt(materialForm.quantidade),
        estoque_minimo: toInt(materialForm.estoque_minimo),
        descricao: materialForm.descricao.trim()
      });
      await carregarMateriais();
      limparMaterialForm();
    } catch (e) {
      alert(e?.response?.data?.error || "Erro ao salvar material");
    }
  };

  const excluirMaterial = async (id) => {
    if (!window.confirm("Excluir este material?")) return;
    try {
      await API.delete(`/materiais/${id}`);
      await carregarMateriais();
    } catch (e) {
      alert(e?.response?.data?.error || "Erro ao excluir material");
    }
  };

  const buscar = async (e) => {
    e?.preventDefault();
    await carregarMateriais(q);
  };

  // -------------------------------
  // gestão de empréstimos (7)
  // -------------------------------
  const [usuarios, setUsuarios] = useState([]);
  const [movMaterialId, setMovMaterialId] = useState("");
  const [movUsuarioId, setMovUsuarioId] = useState("");
  const [movTipo, setMovTipo] = useState("emprestimo"); // emprestimo|devolucao
  const [movQuantidade, setMovQuantidade] = useState("");
  const [movData, setMovData] = useState("");
  const [movObs, setMovObs] = useState("");

  // Carregar usuários (alunos e instrutores)
  const carregarUsuarios = async () => {
    try {
      const { data } = await API.get("/usuarios");
      setUsuarios(Array.isArray(data) ? data : []);
    } catch (e) {
      alert("Erro ao carregar usuários");
    }
  };

  useEffect(() => {
    if (view === "emprestimos") {
      carregarUsuarios();
    }
  }, [view]);

  const enviarMovimentacao = async () => {
    if (!user) return alert("Faça login.");
    if (!movMaterialId) return alert("Selecione um material.");
    if (!movUsuarioId) return alert("Selecione um usuário.");
    if (!["emprestimo", "devolucao"].includes(movTipo)) return alert("Tipo inválido.");
    const qtd = toInt(movQuantidade);
    if (!(qtd > 0)) return alert("Informe uma quantidade > 0.");

    try {
      const payload = {
        material_id: Number(movMaterialId),
        usuario_id: Number(movUsuarioId),
        tipo: movTipo,
        quantidade: qtd,
        data_movimentacao: notEmpty(movData) ? new Date(movData).toISOString() : null,
        observacao: notEmpty(movObs) ? movObs.trim() : null,
      };
      const { data } = await API.post("/movimentacoes", payload);
      alert("Movimentação registrada com sucesso.");
      if (data?.material?.abaixo_do_minimo) {
        alert("⚠️ Estoque abaixo do mínimo para este material!");
      }
      await carregarMateriais();
      setMovQuantidade("");
      setMovObs("");
    } catch (e) {
      alert(e?.response?.data?.error || "Erro ao registrar movimentação");
    }
  };

  // -------------------------------
  // Render
  // -------------------------------
  return (
    <div className="app-container">
      <h1>Coxão do Santinho - Gestão de Materiais Esportivos</h1>

      {/* LOGIN (4) */}
      {view === "login" && (
        <section className="form" aria-label="login">
          <h2>Login</h2>
          <div className="input-container">
            <label>Email</label>
            <input
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="instrutor@santinho.com"
              required
            />
          </div>
          <div className="input-container">
            <label>Senha</label>
            <input
              type="password"
              value={loginSenha}
              onChange={(e) => setLoginSenha(e.target.value)}
              placeholder="•••••••"
              required
            />
          </div>
          <button onClick={doLogin}>Entrar</button>
        </section>
      )}

      {/* HOME (5) */}
      {view === "home" && (
        <section className="form" aria-label="home">
          <h2>Bem-vindo, {user?.nome}</h2>
          <p>Controle de materiais esportivos - Coxão do Santinho</p>
          <div style={{ display: "flex", gap: 10, flexDirection: "column" }}>
            <button onClick={() => setView("materiais")}>Cadastro de Materiais</button>
            <button onClick={() => setView("emprestimos")}>Gestão de Empréstimos</button>
            <button onClick={logout}>Sair</button>
          </div>
        </section>
      )}

      {/* CADASTRO DE MATERIAIS (6) */}
      {view === "materiais" && (
        <section className="form" aria-label="materiais">
          <h2>Cadastro de Materiais Esportivos</h2>

          {/* busca */}
          <form onSubmit={buscar} style={{ width: "100%", display: "flex", gap: 8 }}>
            <input
              type="text"
              placeholder="Buscar por nome (ex.: bola, colete, chuteira)"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button type="submit">Buscar</button>
            <button type="button" onClick={() => { setQ(""); carregarMateriais(""); }}>
              Limpar
            </button>
          </form>

          {/* form criar/editar */}
          <div style={{ width: "100%", display: "grid", gap: 8 }}>
            <div className="input-container">
              <label>Nome do Material</label>
              <input
                type="text"
                value={materialForm.nome}
                onChange={(e) => setMaterialForm((s) => ({ ...s, nome: e.target.value }))}
                placeholder='ex.: "Bola de Futebol", "Colete de Peso"'
                required
              />
            </div>
            <div className="input-container">
              <label>Categoria</label>
              <select
                value={materialForm.categoria}
                onChange={(e) => setMaterialForm((s) => ({ ...s, categoria: e.target.value }))}
                required
              >
                <option value="">Selecione...</option>
                <option value="Bolas">Bolas</option>
                <option value="Vestuário">Vestuário</option>
                <option value="Calçados">Calçados</option>
                <option value="Pesos">Pesos</option>
                <option value="Equipamentos">Equipamentos</option>
                <option value="Acessórios">Acessórios</option>
              </select>
            </div>
            <div className="input-container">
              <label>Quantidade em Estoque</label>
              <input
                type="number"
                value={materialForm.quantidade}
                onChange={(e) => setMaterialForm((s) => ({ ...s, quantidade: e.target.value }))}
                min={0}
              />
            </div>
            <div className="input-container">
              <label>Estoque Mínimo</label>
              <input
                type="number"
                value={materialForm.estoque_minimo}
                onChange={(e) => setMaterialForm((s) => ({ ...s, estoque_minimo: e.target.value }))}
                min={0}
              />
            </div>
            <div className="input-container">
              <label>Descrição (opcional)</label>
              <input
                type="text"
                value={materialForm.descricao}
                onChange={(e) => setMaterialForm((s) => ({ ...s, descricao: e.target.value }))}
                placeholder="Detalhes sobre o material"
              />
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              {editandoId ? (
                <>
                  <button type="button" onClick={salvarMaterial}>Salvar alterações</button>
                  <button type="button" onClick={limparMaterialForm}>Cancelar</button>
                </>
              ) : (
                <button type="button" onClick={criarMaterial}>Cadastrar material</button>
              )}
              <button type="button" onClick={() => setView("home")}>Voltar</button>
            </div>
          </div>

          {/* listagem */}
          <div style={{ width: "100%", marginTop: 10 }}>
            {loadingMateriais && <p>Carregando...</p>}
            {!loadingMateriais && (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left" }}>Nome</th>
                    <th>Categoria</th>
                    <th>Qtd</th>
                    <th>Mín</th>
                    <th>Alerta</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {materiaisOrdenados.map((m) => (
                    <tr key={m.id}>
                      <td>{m.nome}</td>
                      <td>{m.categoria}</td>
                      <td style={{ textAlign: "center" }}>{m.quantidade}</td>
                      <td style={{ textAlign: "center" }}>{m.estoque_minimo}</td>
                      <td style={{ textAlign: "center" }}>
                        {m.quantidade < m.estoque_minimo ? "⚠️" : "—"}
                      </td>
                      <td style={{ display: "flex", gap: 6, justifyContent: "center" }}>
                        <button type="button" onClick={() => iniciarEdicao(m)}>Editar</button>
                        <button type="button" onClick={() => excluirMaterial(m.id)}>Excluir</button>
                      </td>
                    </tr>
                  ))}
                  {materiaisOrdenados.length === 0 && (
                    <tr><td colSpan={6}>Nenhum material cadastrado.</td></tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* GESTÃO DE EMPRÉSTIMOS (7) */}
      {view === "emprestimos" && (
        <section className="form" aria-label="emprestimos">
          <h2>Gestão de Empréstimos e Devoluções</h2>

          {/* listagem alfabética */}
          <div style={{ width: "100%" }}>
            <h3>Materiais Disponíveis (ordem alfabética)</h3>
            <ul style={{ listStyle: "none", paddingLeft: 0 }}>
              {materiaisOrdenados.map((m) => (
                <li key={m.id} style={{ 
                  display: "flex", 
                  gap: 8, 
                  alignItems: "center",
                  padding: "8px",
                  borderBottom: "1px solid #ddd"
                }}>
                  <span style={{ width: "40%" }}><strong>{m.nome}</strong> ({m.categoria})</span>
                  <span>Qtd: <b>{m.quantidade}</b></span>
                  <span>Mín: <b>{m.estoque_minimo}</b></span>
                  <span>{m.quantidade < m.estoque_minimo ? "⚠️ Baixo" : ""}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* formulário de movimentação */}
          <div style={{ width: "100%", marginTop: 20 }}>
            <h3>Registrar Movimentação</h3>
            <div className="input-container">
              <label>Material</label>
              <select
                value={movMaterialId}
                onChange={(e) => setMovMaterialId(e.target.value)}
                style={{ width: "100%", padding: 10, borderRadius: 5, border: "1px solid #ccc" }}
              >
                <option value="">Selecione o material...</option>
                {materiaisOrdenados.map((m) => (
                  <option key={m.id} value={m.id}>{m.nome} - {m.categoria}</option>
                ))}
              </select>
            </div>

            <div className="input-container">
              <label>Usuário (Aluno/Instrutor)</label>
              <select
                value={movUsuarioId}
                onChange={(e) => setMovUsuarioId(e.target.value)}
                style={{ width: "100%", padding: 10, borderRadius: 5, border: "1px solid #ccc" }}
              >
                <option value="">Selecione o usuário...</option>
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>{u.nome} ({u.email})</option>
                ))}
              </select>
            </div>

            <div className="input-container">
              <label>Tipo de Movimentação</label>
              <div style={{ display: "flex", gap: 10 }}>
                <label>
                  <input 
                    type="radio" 
                    name="tipo" 
                    value="emprestimo" 
                    checked={movTipo === "emprestimo"} 
                    onChange={(e) => setMovTipo(e.target.value)} 
                  /> Empréstimo
                </label>
                <label>
                  <input 
                    type="radio" 
                    name="tipo" 
                    value="devolucao" 
                    checked={movTipo === "devolucao"} 
                    onChange={(e) => setMovTipo(e.target.value)} 
                  /> Devolução
                </label>
              </div>
            </div>

            <div className="input-container">
              <label>Quantidade</label>
              <input
                type="number"
                min={1}
                value={movQuantidade}
                onChange={(e) => setMovQuantidade(e.target.value)}
                placeholder="Ex.: 2"
              />
            </div>

            <div className="input-container">
              <label>Data da movimentação</label>
              <input
                type="date"
                value={movData}
                onChange={(e) => setMovData(e.target.value)}
              />
            </div>

            <div className="input-container">
              <label>Observação (opcional)</label>
              <input
                type="text"
                value={movObs}
                onChange={(e) => setMovObs(e.target.value)}
                placeholder="Ex.: para aula de crossfit, devolução com atraso"
              />
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={enviarMovimentacao}>Registrar Movimentação</button>
              <button type="button" onClick={() => setView("home")}>Voltar</button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}